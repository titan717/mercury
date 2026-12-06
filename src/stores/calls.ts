/**
 * Calls: ringing, answering and hanging up, on top of the peer-to-peer engine in lib/voice/p2p.
 *
 * Happy path: invite → ringing → accept → offer/answer → connected.
 * Unhappy paths, each with a human sentence: no answer (40s), declined, busy, the caller gave up,
 * answered on another device, mic blocked, offline, network drop (auto ICE restart, then "dropped").
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ServerFrame } from "@shared";
import { USE_MOCKS } from "../config";
import { apiRaw } from "../lib/api";
import { uuid } from "../lib/id";
import { realtime } from "../lib/realtime";
import { CallEngine, friendlyMediaError, PEER_ID, toFrame, type CallMedia, type SignalOut } from "../lib/voice/p2p";
import { conversationTitle, onFrame, useChat } from "./chat";
import { useSession } from "./session";
import { toast } from "./toast";

export type CallKind = CallMedia;

export interface CallRecord {
  id: string;
  conversation_id: string;
  title: string;
  kind: CallKind;
  started_at: string;
  ended_at?: string;
  /** Seconds actually connected. */
  duration?: number;
  outcome: "completed" | "failed" | "missed";
  direction?: "in" | "out";
  reason?: string;
  avatar_seed?: string;
}

export type CallPhase = "calling" | "ringing" | "connecting" | "connected" | "reconnecting" | "ended" | "failed";

export interface ActiveCall {
  id: string;
  conversation_id: string;
  title: string;
  kind: CallKind;
  direction: "in" | "out";
  started_at: string;
  phase: CallPhase;
  connectedAt: number | null;
  /** Why the call ended or failed, in one sentence. */
  reason?: string;
  /** Non-fatal media trouble (camera blocked, etc). */
  notice?: string | null;
  demo?: boolean;
  peer_user_id?: string;
}

export interface StartCallOpts {
  conversation_id: string;
  kind: CallKind;
  title: string;
}

/** A call ringing in; not yet joined. */
export interface IncomingCall {
  id: string;
  conversation_id: string;
  kind: CallKind;
  title: string;
  from_id?: string;
  from_peer?: string;
  avatar_url?: string | null;
  at: string;
}

interface CallState {
  active: ActiveCall | null;
  incoming: IncomingCall | null;
  /** Bumped on every engine change so the stage re-renders. */
  version: number;
  ring: (c: Omit<IncomingCall, "id" | "at"> & { id?: string }) => void;
  accept: () => Promise<void>;
  decline: () => void;
  starting: boolean;
  minimized: boolean;
  history: CallRecord[];
  start: (opts: StartCallOpts) => Promise<void>;
  /** Leave the current call now. */
  end: (opts?: { connectedSeconds?: number; failed?: string }) => void;
  setMinimized: (v: boolean) => void;
  removeRecord: (id: string) => void;
  clearHistory: () => void;
}

export const NO_ANSWER_MS = 40_000;
const RING_MS = 45_000;
const ENDED_LINGER_MS = 2400;

let engine: CallEngine | null = null;
let noAnswerTimer: number | undefined;
let ringTimer: number | undefined;
let lingerTimer: number | undefined;
let iceCache: { at: number; servers: RTCIceServer[] } | null = null;

export const getEngine = () => engine;

function sendSignal(s: SignalOut): boolean {
  return realtime.send(toFrame(s));
}

async function iceServers(): Promise<RTCIceServer[] | null> {
  if (iceCache && Date.now() - iceCache.at < 10 * 60_000) return iceCache.servers;
  try {
    const r = await apiRaw<{ ice_servers: RTCIceServer[] }>("GET /v1/calls/ice");
    iceCache = { at: Date.now(), servers: r.ice_servers };
    return r.ice_servers;
  } catch {
    return null;
  }
}

function titleFor(conversation_id: string, from?: string): string {
  const chat = useChat.getState();
  const me = useSession.getState().user?.id ?? "";
  const c = chat.conversations[conversation_id];
  if (c) return conversationTitle(c, chat.users, me);
  return (from && chat.users[from]?.display_name) || "Someone";
}

function isDm(conversation_id: string) {
  return useChat.getState().conversations[conversation_id]?.kind !== "group";
}

export const useCalls = create<CallState>()(
  persist(
    (set, get) => {
      const record = (r: CallRecord) => set({ history: [r, ...get().history.filter((h) => h.id !== r.id)].slice(0, 100) });
      const patch = (p: Partial<ActiveCall>) => {
        const a = get().active;
        if (a) set({ active: { ...a, ...p } });
      };

      /** Tear everything down and write the history row. */
      const finish = (outcome: CallRecord["outcome"], reason?: string, notify = true) => {
        const a = get().active;
        clearTimeout(noAnswerTimer);
        clearTimeout(lingerTimer);
        engine?.close(notify);
        engine = null;
        if (!a) return;
        set({ active: null, minimized: false });
        record({
          id: a.id,
          conversation_id: a.conversation_id,
          title: a.title,
          kind: a.kind,
          direction: a.direction,
          started_at: a.started_at,
          ended_at: new Date().toISOString(),
          duration: a.connectedAt ? Math.round((Date.now() - a.connectedAt) / 1000) : undefined,
          outcome,
          reason,
        });
      };

      /** Show "Declined", "No answer"... for a moment, then close by itself. */
      const endSoftly = (phase: "ended" | "failed", reason: string, outcome: CallRecord["outcome"]) => {
        engine?.close(phase === "failed");
        engine = null;
        clearTimeout(noAnswerTimer);
        patch({ phase, reason });
        clearTimeout(lingerTimer);
        lingerTimer = window.setTimeout(() => finish(outcome, reason, false), ENDED_LINGER_MS);
      };

      const wire = (e: CallEngine) => {
        e.on((ev) => {
          const a = get().active;
          if (!a || a.id !== e.callId) return;
          if (ev.type === "connected") {
            clearTimeout(noAnswerTimer);
            patch({ phase: "connected", connectedAt: a.connectedAt ?? Date.now() });
          } else if (ev.type === "reconnecting") patch({ phase: "reconnecting" });
          else if (ev.type === "recovered") patch({ phase: "connected" });
          else if (ev.type === "failed") endSoftly("failed", ev.reason, "failed");
          else if (ev.type === "peer-left" && ev.remaining === 0 && a.connectedAt) {
            endSoftly("ended", isDm(a.conversation_id) ? `${a.title} hung up` : "Everyone else left", "completed");
          }
          set({ version: get().version + 1 });
        });
      };

      return {
        active: null,
        incoming: null,
        version: 0,
        starting: false,
        minimized: false,
        history: [],

        ring: (c) => {
          if (get().active) return;
          clearTimeout(ringTimer);
          const inc: IncomingCall = { ...c, id: c.id ?? uuid(), at: new Date().toISOString() };
          set({ incoming: inc });
          ringTimer = window.setTimeout(() => {
            if (get().incoming?.id !== inc.id) return;
            set({ incoming: null });
            record({ id: inc.id, conversation_id: inc.conversation_id, title: inc.title, kind: inc.kind, direction: "in", started_at: inc.at, outcome: "missed", avatar_seed: inc.from_id });
          }, RING_MS);
        },

        accept: async () => {
          const i = get().incoming;
          if (!i) return;
          clearTimeout(ringTimer);
          set({ incoming: null });
          if (USE_MOCKS || !i.from_peer) {
            await get().start({ conversation_id: i.conversation_id, kind: i.kind, title: i.title });
            return;
          }
          const e = new CallEngine(i.id, i.conversation_id, i.kind, sendSignal);
          engine = e;
          wire(e);
          set({
            active: { id: i.id, conversation_id: i.conversation_id, title: i.title, kind: i.kind, direction: "in", started_at: new Date().toISOString(), phase: "connecting", connectedAt: null, peer_user_id: i.from_id },
            minimized: false,
          });
          e.setIce(await iceServers());
          try {
            const notice = await e.openMedia();
            if (notice) patch({ notice });
          } catch (err) {
            sendSignal({ conversation_id: i.conversation_id, call_id: i.id, kind: "decline", media: i.kind, to: i.from_id, data: { peer: PEER_ID, reason: "media" } });
            endSoftly("failed", friendlyMediaError(err), "failed");
            return;
          }
          // Everyone already in the call offers to us; we only answer.
          sendSignal({ conversation_id: i.conversation_id, call_id: i.id, kind: "accept", media: i.kind, data: { peer: PEER_ID } });
          noAnswerTimer = window.setTimeout(() => {
            if (get().active?.id === i.id && get().active?.phase === "connecting") endSoftly("failed", "Couldn't connect. The caller may have left.", "failed");
          }, 20_000);
        },

        decline: () => {
          const i = get().incoming;
          if (!i) return;
          clearTimeout(ringTimer);
          set({ incoming: null });
          if (i.from_peer) sendSignal({ conversation_id: i.conversation_id, call_id: i.id, kind: "decline", media: i.kind, to: i.from_id, data: { peer: PEER_ID } });
          record({ id: i.id, conversation_id: i.conversation_id, title: i.title, kind: i.kind, direction: "in", started_at: i.at, ended_at: new Date().toISOString(), outcome: "missed", reason: "Declined", avatar_seed: i.from_id });
        },

        start: async ({ conversation_id, kind, title }) => {
          const cur = get().active;
          if (cur) {
            if (cur.conversation_id === conversation_id) set({ minimized: false });
            else toast.info("You're already in a call. Leave it first.");
            return;
          }
          if (get().starting) return;
          const id = uuid();
          const started_at = new Date().toISOString();

          if (USE_MOCKS) {
            // Demo: a friendly pretend call so the whole flow can be felt without a second device.
            set({ active: { id, conversation_id, title, kind, direction: "out", started_at, phase: "calling", connectedAt: null, demo: true }, minimized: false });
            window.setTimeout(() => get().active?.id === id && patch({ phase: "ringing" }), 700);
            window.setTimeout(() => get().active?.id === id && patch({ phase: "connected", connectedAt: Date.now() }), 2600);
            return;
          }
          if (!realtime.isOpen) {
            toast.error("You're offline. Calls need a connection.");
            record({ id, conversation_id, title, kind, direction: "out", started_at, ended_at: started_at, outcome: "failed", reason: "Offline" });
            return;
          }
          if (typeof RTCPeerConnection === "undefined" || !navigator.mediaDevices?.getUserMedia) {
            toast.error("This browser can't make calls. Try a recent Chrome, Edge, Firefox or Safari.");
            return;
          }

          set({ starting: true });
          const e = new CallEngine(id, conversation_id, kind, sendSignal);
          engine = e;
          wire(e);
          set({ active: { id, conversation_id, title, kind, direction: "out", started_at, phase: "calling", connectedAt: null }, minimized: false });
          try {
            const [servers, notice] = await Promise.all([iceServers(), e.openMedia()]);
            e.setIce(servers);
            if (notice) patch({ notice });
          } catch (err) {
            set({ starting: false });
            endSoftly("failed", friendlyMediaError(err), "failed");
            return;
          }
          set({ starting: false });
          if (get().active?.id !== id) return; // cancelled while the permission prompt was up
          sendSignal({ conversation_id, call_id: id, kind: "invite", media: kind, data: { peer: PEER_ID } });
          noAnswerTimer = window.setTimeout(() => {
            const a = get().active;
            if (a?.id === id && !a.connectedAt && (engine?.peers.size ?? 0) === 0) endSoftly("ended", "No answer", "missed");
          }, NO_ANSWER_MS);
        },

        end: (opts = {}) => {
          if (!get().active) return;
          finish(opts.failed ? "failed" : "completed", opts.failed);
        },

        setMinimized: (minimized) => set({ minimized }),
        removeRecord: (id) => set({ history: get().history.filter((h) => h.id !== id) }),
        clearHistory: () => set({ history: [] }),
      };
    },
    { name: "secrets.calls", version: 2, partialize: (s) => ({ history: s.history }) as Partial<CallState>, migrate: (p) => p as CallState },
  ),
);

/** Route a `call.signal` frame. Exported for tests. */
export async function handleCallFrame(f: ServerFrame) {
  if (f.t !== "call.signal") return;
  const st = useCalls.getState();
  const me = useSession.getState().user?.id;
  const data = (f.data ?? {}) as Record<string, unknown>;
  const fromMe = f.from === me;
  const a = st.active;
  const inc = st.incoming;

  switch (f.kind) {
    case "invite": {
      if (fromMe) return;
      if (a && a.id !== f.call_id) {
        sendSignal({ conversation_id: f.conversation_id, call_id: f.call_id, kind: "busy", to: f.from, data: { peer: PEER_ID } });
        return;
      }
      if (a?.id === f.call_id || inc?.id === f.call_id) return;
      const user = useChat.getState().users[f.from];
      st.ring({
        id: f.call_id,
        conversation_id: f.conversation_id,
        kind: f.media === "video" ? "video" : "voice",
        title: titleFor(f.conversation_id, f.from),
        from_id: f.from,
        from_peer: String(data.peer ?? ""),
        avatar_url: user?.avatar_url ?? null,
      });
      sendSignal({ conversation_id: f.conversation_id, call_id: f.call_id, kind: "ringing", to: f.from, data: { peer: PEER_ID } });
      return;
    }
    case "ringing":
      if (a?.id === f.call_id && a.phase === "calling") useCalls.setState({ active: { ...a, phase: "ringing" } });
      return;
    case "accept": {
      if (fromMe) {
        if (inc?.id === f.call_id) {
          clearTimeout(ringTimer);
          useCalls.setState({ incoming: null });
          toast.info("Answered on another device");
        }
        return;
      }
      if (a?.id === f.call_id && engine) {
        clearTimeout(noAnswerTimer);
        if (a.phase === "calling" || a.phase === "ringing") useCalls.setState({ active: { ...a, phase: "connecting" } });
        await engine.connectTo(f.from, String(data.peer ?? ""));
      }
      return;
    }
    case "decline":
    case "busy": {
      if (fromMe) {
        if (inc?.id === f.call_id) {
          clearTimeout(ringTimer);
          useCalls.setState({ incoming: null });
        }
        return;
      }
      if (a?.id !== f.call_id || a.direction !== "out" || a.connectedAt) return;
      if (!isDm(a.conversation_id)) return; // in a group, someone else may still pick up
      const reason = f.kind === "busy" ? `${a.title} is on another call` : data.reason === "media" ? `${a.title} couldn't turn on their microphone` : `${a.title} declined`;
      clearTimeout(noAnswerTimer);
      engine?.close(false);
      engine = null;
      useCalls.setState({ active: { ...a, phase: "ended", reason } });
      lingerTimer = window.setTimeout(() => useCalls.getState().active?.id === a.id && useCalls.getState().end({ failed: reason }), ENDED_LINGER_MS);
      return;
    }
    case "hangup": {
      if (inc?.id === f.call_id && inc.from_id === f.from) {
        // The caller gave up before we answered.
        clearTimeout(ringTimer);
        useCalls.setState({ incoming: null });
        const h = useCalls.getState().history;
        useCalls.setState({
          history: [{ id: inc.id, conversation_id: inc.conversation_id, title: inc.title, kind: inc.kind, direction: "in" as const, started_at: inc.at, ended_at: new Date().toISOString(), outcome: "missed" as const, avatar_seed: inc.from_id }, ...h.filter((x) => x.id !== inc.id)].slice(0, 100),
        });
        return;
      }
      if (a?.id === f.call_id && engine) await engine.handle(f.from, f.kind, data);
      return;
    }
    default:
      if (a?.id === f.call_id && engine) await engine.handle(f.from, f.kind, data).catch(() => {});
  }
}

onFrame((f) => void handleCallFrame(f));

/** Non-hook helper, e.g. for quick re-call from history. */
export const startCall = (opts: StartCallOpts) => useCalls.getState().start(opts);
