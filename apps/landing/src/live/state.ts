import { commands, dockFeed, MAYA_REPLIES, ME, thread, type Command, type Msg } from "./data";

export type View = "chats" | "dock" | "agents" | "calls" | "activity";
export type AgentPhase = "reading" | "ask" | "writing" | "done" | "denied";

export interface State {
  view: View;
  chatId: string;
  dockId: string;
  channel: string;
  msgs: Msg[];
  dockMsgs: Record<string, Msg[]>;
  draft: string;
  typing: boolean;
  palette: null | { q: string; sel: number };
  agent: { phase: AgentPhase; session: boolean };
  /** A key combo just pressed, shown as keycaps for a moment. */
  keys: string | null;
  seq: number;
}

export type Scene = "chats" | "dock" | "agents" | "calls" | "palette";

export function initial(scene: Scene = "chats"): State {
  const s: State = {
    view: "chats",
    chatId: "maya",
    dockId: "indie",
    channel: "general",
    msgs: thread,
    dockMsgs: dockFeed,
    draft: "",
    typing: false,
    palette: null,
    agent: { phase: "ask", session: false },
    keys: null,
    seq: 0,
  };
  if (scene === "dock") s.view = "dock";
  if (scene === "agents") s.view = "agents";
  if (scene === "calls") s.view = "calls";
  if (scene === "palette") s.palette = { q: "", sel: 0 };
  return s;
}

export type Action =
  | { t: "go"; view: View }
  | { t: "chat"; id: string }
  | { t: "dock"; id: string }
  | { t: "channel"; name: string }
  | { t: "draft"; text: string }
  | { t: "send" }
  | { t: "settle"; id: string }
  | { t: "typing"; on: boolean }
  | { t: "reply" }
  | { t: "palette"; open: boolean }
  | { t: "query"; q: string }
  | { t: "move"; by: number }
  | { t: "run"; id?: string }
  | { t: "agent"; phase: AgentPhase; session?: boolean }
  | { t: "keys"; keys: string | null }
  | { t: "reset"; scene: Scene };

export function filtered(q: string): Command[] {
  const n = q.trim().toLowerCase();
  if (!n) return commands;
  return commands.filter((c) => c.label.toLowerCase().includes(n) || c.group.toLowerCase().startsWith(n));
}

function now() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function runCommand(s: State, cmd: Command | undefined): State {
  const base = { ...s, palette: null };
  if (!cmd) return base;
  const [kind, arg] = cmd.id.split(":");
  if (kind === "chat") return { ...base, view: "chats", chatId: arg };
  if (kind === "dock") return { ...base, view: "dock", dockId: arg, channel: "general" };
  if (kind === "go") return { ...base, view: arg === "docks" ? "dock" : (arg as View) };
  if (kind === "agent") return { ...base, view: "agents" };
  if (kind === "compose") return { ...base, view: "chats" };
  return base;
}

export function reducer(s: State, a: Action): State {
  switch (a.t) {
    case "go":
      return { ...s, view: a.view, palette: null };
    case "chat":
      return { ...s, view: "chats", chatId: a.id };
    case "dock":
      return { ...s, view: "dock", dockId: a.id, channel: "general" };
    case "channel":
      return { ...s, channel: a.name };
    case "draft":
      return { ...s, draft: a.text };
    case "send": {
      const text = s.draft.trim();
      if (!text) return s;
      const seq = s.seq + 1;
      const m: Msg = { id: `u${seq}`, from: ME, text, at: now(), state: "sending" };
      if (s.view === "dock") {
        const list = [...(s.dockMsgs[s.dockId] ?? []), m];
        return { ...s, seq, draft: "", dockMsgs: { ...s.dockMsgs, [s.dockId]: list } };
      }
      return { ...s, seq, draft: "", msgs: [...s.msgs, m] };
    }
    case "settle": {
      const fix = (l: Msg[]) => l.map((m) => (m.id === a.id ? { ...m, state: "sent" as const } : m));
      const dockMsgs: Record<string, Msg[]> = {};
      for (const k of Object.keys(s.dockMsgs)) dockMsgs[k] = fix(s.dockMsgs[k]);
      return { ...s, msgs: fix(s.msgs), dockMsgs };
    }
    case "typing":
      return { ...s, typing: a.on };
    case "reply": {
      const seq = s.seq + 1;
      const n = s.msgs.filter((m) => m.id.startsWith("r")).length;
      const text = MAYA_REPLIES[n % MAYA_REPLIES.length];
      return { ...s, seq, typing: false, msgs: [...s.msgs, { id: `r${seq}`, from: "maya", text, at: now() }] };
    }
    case "palette":
      return { ...s, palette: a.open ? { q: "", sel: 0 } : null };
    case "query":
      return s.palette ? { ...s, palette: { q: a.q, sel: 0 } } : s;
    case "move": {
      if (!s.palette) return s;
      const n = filtered(s.palette.q).length;
      if (!n) return s;
      return { ...s, palette: { ...s.palette, sel: (s.palette.sel + a.by + n) % n } };
    }
    case "run": {
      if (!s.palette) return s;
      const list = filtered(s.palette.q);
      const cmd = a.id ? commands.find((c) => c.id === a.id) : list[s.palette.sel];
      return runCommand(s, cmd);
    }
    case "agent":
      return { ...s, agent: { phase: a.phase, session: a.session ?? s.agent.session } };
    case "keys":
      return { ...s, keys: a.keys };
    case "reset":
      return initial(a.scene);
  }
}
