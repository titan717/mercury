import { create } from "zustand";
import { api } from "./api";

/**
 * Weekly changelog from GET /v1/changelog. The newest entry stays "unseen" until the
 * user opens /changelog. The demo build serves the same entries from the mock router.
 * When you ship a week, add it at the top of api.secrets apps/api/src/modules/meta/changelog.ts
 * and to CHANGELOG_ENTRIES here (the copy used in demo mode).
 */
export * from "./changelogData";
import { CHANGELOG_ENTRIES, type ChangelogEntry } from "./changelogData";

interface State {
  entries: ChangelogEntry[];
  unseen: number;
  loaded: boolean;
  load: () => Promise<void>;
  markSeen: () => Promise<void>;
}

export const useChangelog = create<State>((set, get) => ({
  entries: [],
  unseen: 0,
  loaded: false,
  async load() {
    try {
      const r = await api("GET /v1/changelog");
      set({ entries: r.entries, unseen: r.unseen ?? r.entries.filter((e) => e.unseen).length, loaded: true });
    } catch {
      set({ entries: get().entries.length ? get().entries : CHANGELOG_ENTRIES, loaded: true });
    }
  },
  async markSeen() {
    const latest = get().entries[0]?.id;
    if (!latest || !get().unseen) return;
    set({ unseen: 0 });
    try {
      await api("POST /v1/changelog/seen", { body: { id: latest } });
    } catch {
      /* the dot comes back next load; nothing else to do */
    }
  },
}));
