import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uuid } from "../../lib/id";

/** Connectors, Skills, Scheduled tasks, Knowledge base and Custom APIs from the drawer (PDF p2–3). */
export type LibraryKind = "connectors" | "skills" | "scheduled" | "knowledge" | "apis";

export interface LibItem {
  id: string;
  name: string;
  description: string;
  /** Connected / installed / active. */
  on: boolean;
  meta?: string;
  builtin?: boolean;
}

const seed: Record<LibraryKind, LibItem[]> = {
  connectors: [
    { id: "github", name: "GitHub", description: "Read repos, open PRs and review code.", on: true, builtin: true },
    { id: "slack", name: "Slack", description: "Post summaries and read channels.", on: false, builtin: true },
    { id: "gdrive", name: "Google Drive", description: "Search and read Docs, Sheets and Slides.", on: false, builtin: true },
    { id: "notion", name: "Notion", description: "Pages and databases as context.", on: false, builtin: true },
    { id: "linear", name: "Linear", description: "Create and triage issues.", on: false, builtin: true },
    { id: "gmail", name: "Gmail", description: "Draft replies and find threads.", on: false, builtin: true },
  ],
  skills: [
    { id: "code-review", name: "Code review", description: "Ranks issues by severity with file:line evidence.", on: true, builtin: true },
    { id: "docs", name: "Write docs", description: "READMEs, changelogs and design notes.", on: true, builtin: true },
    { id: "data", name: "Data analysis", description: "CSV and spreadsheet analysis with charts.", on: false, builtin: true },
    { id: "slides", name: "Slides", description: "Turns a brief into a short deck.", on: false, builtin: true },
    { id: "research", name: "Deep research", description: "Many sources, cited answers.", on: false, builtin: true },
  ],
  scheduled: [],
  knowledge: [],
  apis: [],
};

interface LibState {
  items: Record<LibraryKind, LibItem[]>;
  toggle: (k: LibraryKind, id: string) => void;
  add: (k: LibraryKind, item: Omit<LibItem, "id" | "on"> & { on?: boolean }) => void;
  remove: (k: LibraryKind, id: string) => void;
}

export const useLibrary = create<LibState>()(
  persist(
    (set) => ({
      items: seed,
      toggle: (k, id) => set((s) => ({ items: { ...s.items, [k]: s.items[k].map((i) => (i.id === id ? { ...i, on: !i.on } : i)) } })),
      add: (k, item) => set((s) => ({ items: { ...s.items, [k]: [{ on: true, ...item, id: uuid() }, ...s.items[k]] } })),
      remove: (k, id) => set((s) => ({ items: { ...s.items, [k]: s.items[k].filter((i) => i.id !== id) } })),
    }),
    { name: "mercury-leo-library", version: 1 },
  ),
);

export const LIBRARY: Record<LibraryKind, { title: string; search: string; empty: string; emptySub: string; add?: string; toggleOn: string; toggleOff: string }> = {
  connectors: { title: "Connectors", search: "Search connectors", empty: "No connectors", emptySub: "", toggleOn: "Connected", toggleOff: "Connect" },
  skills: { title: "Skills", search: "Search skills", empty: "No skills", emptySub: "", toggleOn: "Installed", toggleOff: "Install" },
  scheduled: { title: "Scheduled tasks", search: "Search tasks", empty: "No scheduled tasks", emptySub: "Run a prompt every day, week or hour.", add: "New task", toggleOn: "Active", toggleOff: "Paused" },
  knowledge: { title: "Knowledge base", search: "Search knowledge", empty: "Your knowledge base is empty", emptySub: "Add files leo can search in every chat.", add: "Add files", toggleOn: "Indexed", toggleOff: "Off" },
  apis: { title: "Custom APIs", search: "Search APIs", empty: "No custom APIs", emptySub: "Add an endpoint leo can call with your key.", add: "Add API", toggleOn: "Enabled", toggleOff: "Disabled" },
};
