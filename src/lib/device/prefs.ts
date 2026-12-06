import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ChatAgent } from "./agentChats";

export interface SavedPrompt {
  id: string;
  title: string;
  text: string;
}

interface Prefs {
  enabled: Record<ChatAgent | "terminal", boolean>;
  /** Phone buzzes when a run finishes (where the browser supports it). */
  vibrate: boolean;
  /** System notification when an agent needs an answer. */
  notifyNeeds: boolean;
  /** System notification when a run finishes. */
  notifyDone: boolean;
  /** Small banner inside Mercury when another chat needs you. */
  banner: boolean;
  /** Added to the start of the first message in every new device chat. */
  globalContext: string;
  prompts: SavedPrompt[];
  set: (p: Partial<Omit<Prefs, "set">>) => void;
}

const STARTER: SavedPrompt[] = [
  { id: "review", title: "Review my changes", text: "Review the uncommitted changes in this repo. List real bugs first, then smaller things. Don't edit anything yet." },
  { id: "tests", title: "Make the tests pass", text: "Run the test suite, find why anything fails, fix it, and run the tests again until they pass." },
  { id: "explain", title: "Explain this project", text: "Read this project and explain how it fits together: entry points, the main modules and where data flows." },
];

export const useDevicePrefs = create<Prefs>()(
  persist(
    (set) => ({
      enabled: { claude: true, codex: true, cursor: true, terminal: true },
      vibrate: true,
      notifyNeeds: true,
      notifyDone: true,
      banner: true,
      globalContext: "",
      prompts: STARTER,
      set: (p) => set(p),
    }),
    { name: "mercury.device.prefs", partialize: ({ set: _s, ...rest }) => rest },
  ),
);

/** Ask once, from a tap, so the browser shows its prompt. */
export async function askNotifications(): Promise<boolean> {
  if (typeof Notification === "undefined") return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}
