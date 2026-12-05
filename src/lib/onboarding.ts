/**
 * First-run setup. Pure helpers plus a small per-user progress record in
 * localStorage, so someone can stop halfway, come back tomorrow and land on the
 * same step. Nothing here is required: every step can be skipped.
 */

export const STEPS = ["hello", "you", "why", "pace", "agents", "ready"] as const;
export type Step = (typeof STEPS)[number];

export const GOALS = [
  { id: "friends", label: "Friends and family", sub: "Direct messages and calls", icon: "chat", tone: "rose" },
  { id: "team", label: "A team", sub: "Docks with channels and roles", icon: "people", tone: "peach" },
  { id: "community", label: "A community", sub: "Public docks people can find", icon: "hash", tone: "sky" },
  { id: "code", label: "Coding with agents", sub: "Cursor, Codex, Claude Code and more", icon: "code", tone: "mint" },
] as const;
export type Goal = (typeof GOALS)[number]["id"];

export const TONES = ["lilac", "sky", "mint", "peach", "rose"] as const;
export type Tone = (typeof TONES)[number];
/** Stored in `user.accent`; the avatar reads it back. */
export const accentFor = (t: Tone) => `voxel-${t}`;
export function toneFromAccent(accent: string | null | undefined): Tone | null {
  const m = /^voxel-(lilac|sky|mint|peach|rose)$/.exec(accent ?? "");
  return m ? (m[1] as Tone) : null;
}

export type Pace = "everything" | "people" | "quiet";
export const PACES: { id: Pace; label: string; sub: string }[] = [
  { id: "everything", label: "Everything", sub: "Messages, docks and calls as they happen." },
  { id: "people", label: "Just people", sub: "Direct messages and calls. Docks wait for you." },
  { id: "quiet", label: "Quiet evenings", sub: "Everything by day, only calls from 22:00 to 08:00." },
];

export interface NotifPatch {
  notif: { messages: boolean; docks: boolean; calls: boolean };
  quietHours: { enabled: boolean; from: string; to: string };
}
export function paceSettings(p: Pace): NotifPatch {
  if (p === "people")
    return { notif: { messages: true, docks: false, calls: true }, quietHours: { enabled: false, from: "22:00", to: "08:00" } };
  if (p === "quiet")
    return { notif: { messages: true, docks: true, calls: true }, quietHours: { enabled: true, from: "22:00", to: "08:00" } };
  return { notif: { messages: true, docks: true, calls: true }, quietHours: { enabled: false, from: "22:00", to: "08:00" } };
}

export interface Progress {
  step: Step;
  goals: Goal[];
  pace: Pace | null;
  done: boolean;
}
export const FRESH: Progress = { step: "hello", goals: [], pace: null, done: false };

const key = (uid: string) => `mercury.onboarding.${uid}`;
export function loadProgress(uid: string): Progress {
  try {
    const raw = localStorage.getItem(key(uid));
    if (!raw) return { ...FRESH };
    const p = JSON.parse(raw) as Partial<Progress>;
    return {
      step: STEPS.includes(p.step as Step) ? (p.step as Step) : "hello",
      goals: Array.isArray(p.goals) ? p.goals.filter((g): g is Goal => GOALS.some((x) => x.id === g)) : [],
      pace: p.pace === "everything" || p.pace === "people" || p.pace === "quiet" ? p.pace : null,
      done: !!p.done,
    };
  } catch {
    return { ...FRESH };
  }
}
export function saveProgress(uid: string, p: Progress) {
  try {
    localStorage.setItem(key(uid), JSON.stringify(p));
  } catch {
    /* private mode: progress just won't survive a reload */
  }
}

/** How far along someone is, for the "pick up where you left off" card. */
export function stepIndex(s: Step) {
  return STEPS.indexOf(s);
}

export interface NextStep {
  id: string;
  title: string;
  sub: string;
  icon: string;
  tone: Tone;
}
/** Suggestions on the last step, ordered by what the person said they came for. */
export function nextSteps(goals: Goal[]): NextStep[] {
  const out: NextStep[] = [];
  const has = (g: Goal) => goals.includes(g);
  if (has("friends") || !goals.length)
    out.push({ id: "compose", title: "Message someone", sub: "Find a person by name or @username.", icon: "chat", tone: "rose" });
  if (has("team"))
    out.push({ id: "create", title: "Start a dock for your team", sub: "Channels, roles and an invite link.", icon: "people", tone: "peach" });
  if (has("team") || has("community") || !goals.length)
    out.push({ id: "join", title: "Join with an invite", sub: "Paste a link or code someone sent you.", icon: "link", tone: "sky" });
  if (has("community"))
    out.push({ id: "discover", title: "Browse public docks", sub: "See what people are gathering around.", icon: "search", tone: "lilac" });
  if (has("code"))
    out.push({ id: "plugins", title: "Set up your coding agents", sub: "One script installs what you picked.", icon: "plug", tone: "mint" });
  return out.slice(0, 4);
}
