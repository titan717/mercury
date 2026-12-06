import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uuid } from "../id";
import { device, useDevice, wsUrl } from "./bridge";
import { useDevicePrefs } from "./prefs";
import { toast } from "../../stores/toast";

/**
 * Coding-agent chats that run on your own device (Claude Code, Codex, Cursor). The device keeps
 * the live event log; Mercury keeps a copy here so a chat still reads the same after the
 * device restarts, and reconnects with `since` so nothing is replayed twice.
 */
export type ChatAgent = "claude" | "codex" | "cursor";
export type ApprovalMode = "ask" | "edits" | "all" | "plan";
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface AgentConfig {
  model?: string;
  mode: ApprovalMode;
  effort?: Effort;
  thinking: boolean;
}

export type AgentEvent =
  | { type: "session"; agentSessionId: string; model?: string; cwd: string; tools?: string[] }
  | { type: "user"; text: string; uuid: string }
  | { type: "text"; text: string }
  | { type: "reasoning"; text: string }
  | { type: "tool"; id: string; name: string; input: unknown; title?: string }
  | { type: "tool_result"; id: string; output: string; error?: boolean }
  | { type: "permission"; id: string; tool: string; input: unknown; title?: string }
  | { type: "permission_resolved"; id: string; allow: boolean }
  | { type: "usage"; inputTokens: number; outputTokens: number; cacheReadTokens: number; costUsd: number; contextTokens?: number }
  | { type: "status"; busy: boolean; label?: string }
  | { type: "turn_end"; ok: boolean; durationMs?: number; message?: string }
  | { type: "error"; message: string; fatal?: boolean }
  /** Local only: a line Mercury adds when you change how the agent works. */
  | { type: "notice"; text: string };

export interface StoredEvent {
  at: number;
  ev: AgentEvent;
}

export interface DeviceChat {
  id: string;
  agent: ChatAgent;
  title: string;
  cwd?: string;
  config: AgentConfig;
  model?: string;
  createdAt: number;
  updatedAt: number;
  events: StoredEvent[];
  /** Last seq seen from the device for this chat (resets when the device restarts). */
  serverSeq: number;
  agentSessionId?: string;
  /** Chat this one was forked from; sent once so the device copies its transcript. */
  forkOf?: string;
  /** Answers you gave to the agent's questions, by request id. */
  answers?: Record<string, Record<string, string>>;
}

export const AGENT_META: Record<ChatAgent, { name: string; short: string; blurb: string; tone: string }> = {
  claude: { name: "Claude Code", short: "Claude", blurb: "Anthropic's CLI with your Claude plan or Console key", tone: "peach" },
  codex: { name: "Codex", short: "Codex", blurb: "OpenAI's CLI with your ChatGPT plan or an API key", tone: "lilac" },
  cursor: { name: "Cursor", short: "Cursor", blurb: "Cursor's agent CLI with your Cursor account", tone: "sky" },
};

export interface AgentModel {
  id: string;
  label: string;
  note?: string;
  efforts?: Effort[];
  isDefault?: boolean;
}

const modelCache = new Map<ChatAgent, AgentModel[]>();

/** Models the CLI on your device knows about (read from the CLI itself, cached per session). */
export async function fetchModels(agent: ChatAgent, fresh = false): Promise<AgentModel[]> {
  if (!fresh && modelCache.has(agent)) return modelCache.get(agent)!;
  const r = await device<{ models: AgentModel[] }>("GET", `/v1/agent/models?agent=${agent}${fresh ? "&fresh=1" : ""}`);
  modelCache.set(agent, r.models);
  return r.models;
}

const MAX_EVENTS = 1500;
const MAX_CHATS = 60;
const DEFAULT_CONFIG: AgentConfig = { mode: "ask", thinking: true, effort: "medium" };

interface ChatsState {
  chats: DeviceChat[];
  defaults: Record<ChatAgent, AgentConfig>;
  create: (agent: ChatAgent, cwd?: string) => string;
  remove: (id: string) => void;
  rename: (id: string, title: string) => void;
  patch: (id: string, p: Partial<DeviceChat>) => void;
  push: (id: string, ev: StoredEvent, seq?: number) => void;
}

/** Merge text and reasoning deltas so the stored log stays small. */
function append(events: StoredEvent[], e: StoredEvent): StoredEvent[] {
  const last = events[events.length - 1];
  if (last && (e.ev.type === "text" || e.ev.type === "reasoning") && last.ev.type === e.ev.type) {
    const merged = { at: last.at, ev: { type: e.ev.type, text: (last.ev as { text: string }).text + e.ev.text } } as StoredEvent;
    return [...events.slice(0, -1), merged];
  }
  if (e.ev.type === "status") return events; // live-only
  const next = [...events, e];
  return next.length > MAX_EVENTS ? next.slice(next.length - MAX_EVENTS) : next;
}

export const useDeviceChats = create<ChatsState>()(
  persist(
    (set, get) => ({
      chats: [],
      defaults: { claude: DEFAULT_CONFIG, codex: DEFAULT_CONFIG, cursor: { ...DEFAULT_CONFIG, mode: "all" } },
      create: (agent, cwd) => {
        const id = uuid();
        const now = Date.now();
        const chat: DeviceChat = { id, agent, title: "New chat", cwd, config: { ...get().defaults[agent] }, createdAt: now, updatedAt: now, events: [], serverSeq: 0 };
        set((s) => ({ chats: [chat, ...s.chats].slice(0, MAX_CHATS) }));
        return id;
      },
      remove: (id) => set((s) => ({ chats: s.chats.filter((c) => c.id !== id) })),
      rename: (id, title) => set((s) => ({ chats: s.chats.map((c) => (c.id === id ? { ...c, title } : c)) })),
      patch: (id, p) =>
        set((s) => {
          const chats = s.chats.map((c) => (c.id === id ? { ...c, ...p } : c));
          const c = chats.find((x) => x.id === id);
          return p.config && c ? { chats, defaults: { ...s.defaults, [c.agent]: c.config } } : { chats };
        }),
      push: (id, e, seq) =>
        set((s) => ({
          chats: s.chats.map((c) => {
            if (c.id !== id) return c;
            const n: DeviceChat = { ...c, events: append(c.events, e), updatedAt: Date.now(), serverSeq: seq ?? c.serverSeq };
            if (e.ev.type === "user" && c.title === "New chat") n.title = e.ev.text.replace(/\s+/g, " ").slice(0, 60);
            if (e.ev.type === "session") {
              n.agentSessionId = e.ev.agentSessionId;
              if (e.ev.model) n.model = e.ev.model;
            }
            return n;
          }),
        })),
    }),
    { name: "mercury.device.chats", version: 1 },
  ),
);

/* ---------------- live connections ---------------- */

export type LinkState = "connecting" | "open" | "retrying" | "closed";

export interface Live {
  link: LinkState;
  busy: boolean;
  label?: string;
  since?: number;
  error?: string;
}

interface RunsState {
  live: Record<string, Live>;
  set: (id: string, p: Partial<Live>) => void;
}

export const useDeviceRuns = create<RunsState>((set) => ({
  live: {},
  set: (id, p) => set((s) => ({ live: { ...s.live, [id]: { ...{ link: "closed" as LinkState, busy: false }, ...s.live[id], ...p } } })),
}));

interface Conn {
  ws?: WebSocket;
  watchers: number;
  retry: number;
  timer?: ReturnType<typeof setTimeout>;
  outbox: string[];
  closedByUs: boolean;
}

const conns = new Map<string, Conn>();

function liveSet(id: string, p: Partial<Live>) {
  useDeviceRuns.getState().set(id, p);
}

function chatOf(id: string) {
  return useDeviceChats.getState().chats.find((c) => c.id === id);
}

function connect(id: string) {
  const c = conns.get(id);
  const chat = chatOf(id);
  const dev = useDevice.getState();
  if (!c || !chat || !dev.url) return;
  liveSet(id, { link: c.retry ? "retrying" : "connecting" });
  const url = wsUrl("/v1/agent/ws", {
    agent: chat.agent,
    session: chat.id,
    cwd: chat.cwd,
    model: chat.config.model,
    mode: chat.config.mode,
    effort: chat.config.effort,
    thinking: chat.config.thinking ? "1" : "0",
    since: String(chat.serverSeq),
    fork: chat.forkOf && !chat.agentSessionId ? chat.forkOf : undefined,
  });
  let ws: WebSocket;
  try {
    ws = new WebSocket(url);
  } catch {
    liveSet(id, { link: "closed", error: "Could not open a connection to your device." });
    return;
  }
  c.ws = ws;
  c.closedByUs = false;
  ws.onopen = () => {
    ws.send(JSON.stringify({ t: "auth", token: dev.token }));
  };
  ws.onmessage = (m) => {
    let f: any;
    try {
      f = JSON.parse(String(m.data));
    } catch {
      return;
    }
    if (f.t === "state") {
      c.retry = 0;
      const cur = chatOf(id);
      // The device restarted and lost its log: start counting from zero again.
      if (cur && f.lastSeq < cur.serverSeq) useDeviceChats.getState().patch(id, { serverSeq: 0 });
      liveSet(id, { link: "open", busy: !!f.busy, error: undefined });
      for (const o of c.outbox.splice(0)) ws.send(o);
      return;
    }
    if (f.t === "ev") {
      const cur = chatOf(id);
      if (cur && f.seq <= cur.serverSeq) return;
      const ev = f.ev as AgentEvent;
      if (ev.type === "status") liveSet(id, { busy: ev.busy, label: ev.label, ...(ev.busy && !useDeviceRuns.getState().live[id]?.busy ? { since: f.at } : {}) });
      if (ev.type === "turn_end") {
        liveSet(id, { busy: false, label: undefined });
        maybeNotify(id, ev);
      }
      if (ev.type === "permission") maybeNotify(id, ev);
      if (ev.type === "session") useDeviceChats.getState().patch(id, { agentSessionId: ev.agentSessionId, model: ev.model ?? cur?.model });
      useDeviceChats.getState().push(id, { at: f.at, ev }, f.seq);
      return;
    }
    if (f.t === "error") {
      useDeviceChats.getState().push(id, { at: Date.now(), ev: { type: "error", message: String(f.message) } });
    }
  };
  ws.onclose = (e) => {
    if (c.ws !== ws) return;
    c.ws = undefined;
    if (e.code === 4401) {
      liveSet(id, { link: "closed", busy: false, error: "Your device didn't accept the token. Pair it again." });
      useDevice.setState({ phase: "unauthorized" });
      return;
    }
    if (c.closedByUs || c.watchers <= 0) {
      liveSet(id, { link: "closed" });
      return;
    }
    c.retry += 1;
    const wait = Math.min(15000, 800 * 2 ** Math.min(c.retry - 1, 5));
    liveSet(id, { link: "retrying", error: e.code === 4400 ? e.reason : undefined });
    c.timer = setTimeout(() => connect(id), wait);
  };
}

/** Keep a chat connected while a view is showing it. Returns the release function. */
export function watchChat(id: string): () => void {
  let c = conns.get(id);
  if (!c) {
    c = { watchers: 0, retry: 0, outbox: [], closedByUs: false };
    conns.set(id, c);
  }
  c.watchers += 1;
  if (!c.ws && !c.timer) connect(id);
  return () => {
    const cc = conns.get(id);
    if (!cc) return;
    cc.watchers -= 1;
    if (cc.watchers > 0) return;
    // Keep the socket while the agent is still working so the run finishes in view of the
    // notifications; close it a little after it goes idle.
    const settle = () => {
      if (cc.watchers > 0) return;
      if (useDeviceRuns.getState().live[id]?.busy) {
        cc.timer = setTimeout(settle, 5000);
        return;
      }
      clearTimeout(cc.timer);
      cc.timer = undefined;
      cc.closedByUs = true;
      cc.ws?.close();
      conns.delete(id);
    };
    clearTimeout(cc.timer);
    cc.timer = setTimeout(settle, 1500);
  };
}

function send(id: string, frame: unknown) {
  const c = conns.get(id);
  const s = JSON.stringify(frame);
  if (c?.ws && c.ws.readyState === WebSocket.OPEN && useDeviceRuns.getState().live[id]?.link === "open") c.ws.send(s);
  else if (c) c.outbox.push(s);
  else {
    const release = watchChat(id);
    conns.get(id)!.outbox.push(s);
    setTimeout(release, 0);
  }
}

export function sendPrompt(id: string, text: string) {
  liveSet(id, { busy: true, label: "Starting", since: Date.now() });
  send(id, { t: "prompt", text, uuid: uuid() });
}

export function answerPermission(id: string, permId: string, allow: boolean, answers?: Record<string, string>, message?: string) {
  send(id, { t: "permission", id: permId, allow, answers, message });
}

export function interrupt(id: string) {
  send(id, { t: "interrupt" });
}

export function setChatConfig(id: string, p: Partial<AgentConfig>) {
  const chat = chatOf(id);
  if (!chat) return;
  const config = { ...chat.config, ...p };
  useDeviceChats.getState().patch(id, { config });
  const said = describeChange(chat.config, config);
  if (said) useDeviceChats.getState().push(id, { at: Date.now(), ev: { type: "notice", text: said } });
  send(id, { t: "config", config: p });
}

export const MODE_WORD: Record<ApprovalMode, string> = { plan: "plan", ask: "ask first", edits: "allow edits", all: "allow all" };

function describeChange(a: AgentConfig, b: AgentConfig): string | null {
  if (a.mode !== b.mode) {
    const build = (m: ApprovalMode) => (m === "plan" ? "plan" : "build");
    if (build(a.mode) !== build(b.mode)) return `Agent: ${build(a.mode)} → ${build(b.mode)}`;
    return `Approvals: ${MODE_WORD[a.mode]} → ${MODE_WORD[b.mode]}`;
  }
  if (a.model !== b.model) return `Model: ${a.model || "default"} → ${b.model || "default"}`;
  if (a.effort !== b.effort) return `Effort: ${a.effort ?? "default"} → ${b.effort ?? "default"}`;
  if (a.thinking !== b.thinking) return `Thinking ${b.thinking ? "on" : "off"}`;
  return null;
}

/** Start a new chat that continues from this one's transcript on the device. */
export function forkChat(id: string): string | null {
  const src = chatOf(id);
  if (!src || src.agent === "cursor") return null;
  const st = useDeviceChats.getState();
  const nid = st.create(src.agent, src.cwd);
  st.patch(nid, {
    title: `${src.title} (fork)`,
    config: { ...src.config },
    forkOf: src.id,
    events: [...src.events, { at: Date.now(), ev: { type: "notice", text: `Forked from ${src.title}` } }],
    serverSeq: 0,
  });
  return nid;
}

/* ---------------- notifications ---------------- */

function maybeNotify(id: string, ev: AgentEvent) {
  if (typeof document === "undefined") return;
  const prefs = useDevicePrefs.getState();
  const chat = chatOf(id);
  if (!chat) return;
  const needs = ev.type === "permission";
  const viewing = document.visibilityState === "visible" && location.pathname.endsWith(`/ai/d/${id}`);
  if (ev.type === "turn_end" && prefs.vibrate && !viewing) navigator.vibrate?.(needs ? [40, 60, 40] : 30);
  if (viewing) return;
  const body = needs ? `${AGENT_META[chat.agent].short} needs your OK to continue.` : ev.type === "turn_end" ? (ev.ok ? "Finished." : `Stopped: ${ev.message ?? "error"}`) : "";
  if (document.visibilityState === "visible") {
    if (prefs.banner && (needs || ev.type === "turn_end")) toast.info(`${chat.title}: ${body}`);
    return;
  }
  if ((needs && !prefs.notifyNeeds) || (ev.type === "turn_end" && !prefs.notifyDone)) return;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const n = new Notification(chat.title, { body, tag: `mx-${id}`, silent: !needs });
    n.onclick = () => {
      window.focus();
      location.assign(`${location.origin}/ai/d/${id}`);
      n.close();
    };
  } catch {
    /* some mobile browsers only allow notifications from a service worker */
  }
}

/* ---------------- derived view ---------------- */

export type TurnPart =
  | { type: "text"; text: string }
  | { type: "reasoning"; text: string; at: number; end: number }
  | { type: "tool"; id: string; name: string; title?: string; input: unknown; output?: string; error?: boolean; at: number; doneAt?: number }
  | { type: "permission"; id: string; tool: string; title?: string; input: unknown; resolved?: boolean; allow?: boolean }
  | { type: "notice"; text: string; tone: "error" | "info" };

export type Turn =
  | { kind: "user"; key: string; text: string; at: number }
  | { kind: "notice"; key: string; text: string; at: number }
  | {
      kind: "agent";
      key: string;
      at: number;
      parts: TurnPart[];
      done: boolean;
      ok?: boolean;
      message?: string;
      durationMs?: number;
      usage?: { input: number; output: number; cache: number; cost: number; context?: number };
    };

export function deriveTurns(events: StoredEvent[]): Turn[] {
  const out: Turn[] = [];
  type AgentTurn = Extract<Turn, { kind: "agent" }>;
  let cur = null as AgentTurn | null;
  const tools = new Map<string, Extract<TurnPart, { type: "tool" }>>();
  const perms = new Map<string, Extract<TurnPart, { type: "permission" }>>();
  const agent = (at: number): AgentTurn => {
    if (!cur || cur.done) {
      const fresh: AgentTurn = { kind: "agent", key: `a${at}-${out.length}`, at, parts: [], done: false };
      cur = fresh;
      out.push(fresh);
      return fresh;
    }
    return cur;
  };
  for (const { at, ev } of events) {
    switch (ev.type) {
      case "user":
        if (cur) (cur as AgentTurn).done = true;
        cur = null;
        out.push({ kind: "user", key: ev.uuid || `u${at}`, text: ev.text, at });
        break;
      case "text": {
        const a = agent(at);
        const last = a.parts[a.parts.length - 1];
        if (last?.type === "text") last.text += ev.text;
        else a.parts.push({ type: "text", text: ev.text });
        break;
      }
      case "reasoning": {
        const a = agent(at);
        const last = a.parts[a.parts.length - 1];
        if (last?.type === "reasoning") {
          last.text += ev.text;
          last.end = at;
        } else a.parts.push({ type: "reasoning", text: ev.text, at, end: at });
        break;
      }
      case "tool": {
        const a = agent(at);
        const t = { type: "tool" as const, id: ev.id, name: ev.name, title: ev.title, input: ev.input, at };
        tools.set(ev.id, t);
        a.parts.push(t);
        break;
      }
      case "tool_result": {
        const t = tools.get(ev.id);
        if (t) {
          t.output = ev.output;
          t.error = ev.error;
          t.doneAt = at;
        }
        break;
      }
      case "permission": {
        const a = agent(at);
        const p = { type: "permission" as const, id: ev.id, tool: ev.tool, title: ev.title, input: ev.input };
        perms.set(ev.id, p);
        a.parts.push(p);
        break;
      }
      case "permission_resolved": {
        const p = perms.get(ev.id);
        if (p) {
          p.resolved = true;
          p.allow = ev.allow;
        }
        break;
      }
      case "usage": {
        const a = agent(at);
        a.usage = { input: ev.inputTokens, output: ev.outputTokens, cache: ev.cacheReadTokens, cost: ev.costUsd, context: ev.contextTokens };
        break;
      }
      case "turn_end": {
        const a = agent(at);
        a.done = true;
        a.ok = ev.ok;
        a.message = ev.message;
        a.durationMs = ev.durationMs;
        // Anything still waiting can no longer be answered.
        for (const p of a.parts) if (p.type === "permission" && !p.resolved) p.resolved = true;
        break;
      }
      case "error":
        agent(at).parts.push({ type: "notice", text: ev.message, tone: "error" });
        break;
      case "notice":
        if (cur && !cur.done) cur.parts.push({ type: "notice", text: ev.text, tone: "info" });
        else out.push({ kind: "notice", key: `n${at}-${out.length}`, text: ev.text, at });
        break;
      default:
        break;
    }
  }
  return out;
}

export function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}
