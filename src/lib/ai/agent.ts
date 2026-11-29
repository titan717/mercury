/**
 * Grace agent sessions (AI blueprint p5, p14–18) and the plugin/skill library (p10–13).
 * Everything is simulated in the browser: a session "runs" through scripted steps on timers.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uuid } from "../id";
import { DEFAULT_INSTALLED, PROVIDER_CONNECT, findItem } from "./catalog";

export type SessionKind = "ask" | "do";

export interface AgentStep {
  id: string;
  label: string;
  detail?: string;
  done: boolean;
}

export interface AgentTurn {
  id: string;
  prompt: string;
  steps: AgentStep[];
  answer?: string;
  startedAt: number;
  endedAt?: number;
  stopped?: boolean;
}

export interface AgentSession {
  id: string;
  title: string;
  kind: SessionKind;
  turns: AgentTurn[];
  createdAt: number;
  incognito?: boolean;
  /** Catalog model id or null for Best (ask sessions only). */
  model?: string | null;
  /** Visible to anyone with the link (Privacy in the session menu). */
  shared?: boolean;
}

export interface Teammate {
  id: string;
  name: string;
  role: string;
  instructions: string;
  createdAt: number;
}

export interface Artifact {
  id: string;
  sessionId: string;
  name: string;
  body: string;
  createdAt: number;
}

interface AgentState {
  sessions: AgentSession[];
  /** Plugin/skill id → enabled. Present = installed. */
  installed: Record<string, boolean>;
  teammates: Teammate[];
  artifacts: Artifact[];
  setup: { tool: boolean; plugin: boolean; session: boolean };
  /** Custom providers (p19): id → number of accounts connected. */
  providers: Record<string, number>;
  /** Manually added OpenAI/Anthropic-compatible endpoints. */
  manual: { id: string; name: string; url: string; kind: "openai" | "anthropic" }[];
  connectProvider: (id: string) => void;
  disconnectProvider: (id: string) => void;
  addManual: (m: { name: string; url: string; kind: "openai" | "anthropic" }) => void;
  removeManual: (id: string) => void;
  setupOpen: boolean;
  incognito: boolean;
  suggestionPage: number;
  create: (prompt: string, kind: SessionKind, opts?: { model?: string | null }) => string;
  followUp: (id: string, prompt: string) => void;
  stop: (id: string) => void;
  rename: (id: string, title: string) => void;
  remove: (id: string) => void;
  setShared: (id: string, shared: boolean) => void;
  install: (itemId: string) => void;
  uninstall: (itemId: string) => void;
  toggle: (itemId: string, on: boolean) => void;
  addTeammate: (t: Omit<Teammate, "id" | "createdAt">) => void;
  removeTeammate: (id: string) => void;
  set: (p: Partial<Pick<AgentState, "setupOpen" | "incognito" | "suggestionPage">>) => void;
  /** Internal: patch the last turn of a session. */
  patchTurn: (id: string, fn: (t: AgentTurn) => AgentTurn) => void;
}

export function titleFrom(prompt: string): string {
  const first = prompt.trim().split(/\n/)[0].replace(/\s+/g, " ");
  return first.length > 48 ? `${first.slice(0, 46).trimEnd()}…` : first || "New session";
}

export const lastTurn = (s: AgentSession) => s.turns[s.turns.length - 1];
export const isRunning = (s: AgentSession) => !!lastTurn(s) && !lastTurn(s).endedAt;
export function workedMs(s: AgentSession, now = Date.now()): number {
  return s.turns.reduce((n, t) => n + ((t.endedAt ?? now) - t.startedAt), 0);
}
export function fmtWorked(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  return m < 60 ? `${m}m ${sec % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export const useAgent = create<AgentState>()(
  persist(
    (set, get) => ({
      sessions: [],
      installed: { ...DEFAULT_INSTALLED },
      teammates: [],
      artifacts: [],
      setup: { tool: false, plugin: false, session: false },
      providers: Object.fromEntries(PROVIDER_CONNECT.filter((p) => "connected" in p && p.connected).map((p) => [p.id, 1])),
      manual: [],
      connectProvider: (id) => set((st) => ({ providers: { ...st.providers, [id]: (st.providers[id] ?? 0) + 1 } })),
      disconnectProvider: (id) =>
        set((st) => {
          const next = { ...st.providers };
          delete next[id];
          return { providers: next };
        }),
      addManual: (m) => set((st) => ({ manual: [...st.manual, { ...m, id: uuid() }] })),
      removeManual: (id) => set((st) => ({ manual: st.manual.filter((m) => m.id !== id) })),
      setupOpen: false,
      incognito: false,
      suggestionPage: 0,
      create: (prompt, kind, opts = {}) => {
        const id = uuid();
        const now = Date.now();
        const s: AgentSession = {
          id,
          title: titleFrom(prompt),
          kind,
          createdAt: now,
          incognito: get().incognito || undefined,
          model: opts.model ?? null,
          turns: [{ id: uuid(), prompt, steps: [], startedAt: now }],
        };
        set((st) => ({ sessions: [s, ...st.sessions], setup: { ...st.setup, session: true } }));
        run(id);
        return id;
      },
      followUp: (id, prompt) => {
        const s = get().sessions.find((x) => x.id === id);
        if (!s) return;
        if (isRunning(s)) get().stop(id);
        set((st) => ({
          sessions: st.sessions.map((x) => (x.id === id ? { ...x, turns: [...x.turns, { id: uuid(), prompt, steps: [], startedAt: Date.now() }] } : x)),
        }));
        run(id);
      },
      stop: (id) => {
        cancel(id);
        get().patchTurn(id, (t) => (t.endedAt ? t : { ...t, endedAt: Date.now(), stopped: true, steps: t.steps.map((x) => ({ ...x, done: true })) }));
      },
      rename: (id, title) => set((st) => ({ sessions: st.sessions.map((x) => (x.id === id ? { ...x, title: title.trim() || x.title } : x)) })),
      remove: (id) => {
        cancel(id);
        set((st) => ({ sessions: st.sessions.filter((x) => x.id !== id), artifacts: st.artifacts.filter((a) => a.sessionId !== id) }));
      },
      setShared: (id, shared) => set((st) => ({ sessions: st.sessions.map((x) => (x.id === id ? { ...x, shared } : x)) })),
      install: (itemId) =>
        set((st) => {
          const item = findItem(itemId);
          return {
            installed: { ...st.installed, [itemId]: true },
            setup: { ...st.setup, plugin: true, tool: st.setup.tool || !!item?.connector },
          };
        }),
      uninstall: (itemId) =>
        set((st) => {
          const next = { ...st.installed };
          delete next[itemId];
          return { installed: next };
        }),
      toggle: (itemId, on) => set((st) => ({ installed: { ...st.installed, [itemId]: on } })),
      addTeammate: (t) => set((st) => ({ teammates: [...st.teammates, { ...t, id: uuid(), createdAt: Date.now() }] })),
      removeTeammate: (id) => set((st) => ({ teammates: st.teammates.filter((t) => t.id !== id) })),
      set: (p) => set(p),
      patchTurn: (id, fn) =>
        set((st) => ({
          sessions: st.sessions.map((x) => (x.id === id && x.turns.length ? { ...x, turns: [...x.turns.slice(0, -1), fn(x.turns[x.turns.length - 1])] } : x)),
        })),
    }),
    {
      name: "secrets.ai.agent",
      version: 1,
      // Incognito sessions are never written to storage (p14).
      partialize: (s) => ({
        sessions: s.sessions.filter((x) => !x.incognito),
        installed: s.installed,
        teammates: s.teammates,
        artifacts: s.artifacts,
        setup: s.setup,
        providers: s.providers,
        manual: s.manual,
        setupOpen: s.setupOpen,
        suggestionPage: s.suggestionPage,
      }),
    },
  ),
);

/** Connectors that are installed and switched on (Sources → Connectors, p17). */
export function activeConnectors(installed: Record<string, boolean>) {
  return Object.entries(installed)
    .filter(([, on]) => on)
    .map(([id]) => findItem(id))
    .filter((i): i is NonNullable<typeof i> => !!i && !!i.connector);
}

// ---- simulated runner ------------------------------------------------------

const timers = new Map<string, ReturnType<typeof setTimeout>>();
function cancel(id: string) {
  const t = timers.get(id);
  if (t) clearTimeout(t);
  timers.delete(id);
}

const GREETING = /^(hi|hey|hello|yo|sup|hiya|good (morning|afternoon|evening))\b/i;

function script(kind: SessionKind, prompt: string): { steps: [string, string?][]; answer: string } {
  const p = prompt.trim();
  const short = titleFrom(p);
  if (kind === "ask") {
    if (GREETING.test(p)) {
      const h = new Date().getHours();
      const part = h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
      return { steps: [], answer: `Hey! Good ${part}. What should we get into today?` };
    }
    return {
      steps: [["Searching the web…", `“${short}”`], ["Reading 5 sources"]],
      answer: `Here's a quick take on “${short}”.\n\nThe main points from the sources agree: start from the goal, check the numbers you already have, and only then pick a tool. I can turn this into a full report, a table or a checklist.`,
    };
  }
  const connectors = activeConnectors(useAgent.getState().installed).map((c) => c.name);
  return {
    steps: [
      ["Reading your request", `${p.split(/\s+/).length} words`],
      ["Making a plan", "Breaking the work into small steps"],
      ["Starting a computer", "Sandbox with a browser and a terminal"],
      ...(connectors.length ? ([[`Using ${connectors.join(", ")}`, "Connected tools"]] as [string, string][]) : []),
      ["Searching the web for references"],
      ["Writing files", "summary.md"],
      ["Running checks", "Build and tests passed"],
      ["Writing a summary"],
    ],
    answer: `Finished “${short}”.\n\nI made a plan, did the work in a sandbox and checked the result. The summary is saved in Artifacts. Ask a follow-up to keep going.`,
  };
}

function run(id: string) {
  const st = useAgent.getState();
  const s = st.sessions.find((x) => x.id === id);
  if (!s) return;
  const turn = lastTurn(s);
  const { steps, answer } = script(s.kind, turn.prompt);
  const pace = s.kind === "ask" ? 700 : 1400;
  let i = turn.steps.length;
  const tick = () => {
    const cur = useAgent.getState().sessions.find((x) => x.id === id);
    if (!cur || lastTurn(cur).endedAt) return cancel(id);
    const patch = useAgent.getState().patchTurn;
    if (i < steps.length) {
      const [label, detail] = steps[i++];
      patch(id, (t) => ({ ...t, steps: [...t.steps.map((x) => ({ ...x, done: true })), { id: uuid(), label, detail, done: false }] }));
      timers.set(id, setTimeout(tick, pace));
      return;
    }
    patch(id, (t) => ({ ...t, steps: t.steps.map((x) => ({ ...x, done: true })), answer, endedAt: Date.now() }));
    timers.delete(id);
    if (cur.kind === "do") {
      useAgent.setState((a) => ({
        artifacts: [{ id: uuid(), sessionId: id, name: `${cur.title.replace(/…$/, "")} · summary.md`, body: `# ${cur.title}\n\n${lastTurn(cur).prompt}\n\n## Result\n\n${answer}`, createdAt: Date.now() }, ...a.artifacts],
      }));
    }
  };
  cancel(id);
  timers.set(id, setTimeout(tick, s.kind === "ask" && !steps.length ? 500 : 400));
}

/** Resume sessions that were running when the page was closed. */
export function resumeRunning() {
  for (const s of useAgent.getState().sessions) if (isRunning(s) && !timers.has(s.id)) run(s.id);
}
