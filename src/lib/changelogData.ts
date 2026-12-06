/**
 * Release notes, newest first. The single source is src/shared/changelog.json (mirrored to
 * api.secrets packages/shared). `npm run changelog` writes CHANGELOG.md from it and the
 * release workflow uses it for the GitHub release notes.
 */
export type ChangeKind = "new" | "improved" | "fixed";
export interface ChangeItem {
  kind: ChangeKind;
  title: string;
  body: string;
  href?: string;
}
export interface ChangelogEntry {
  /** Sortable key: "v0.06" for v0.6. Older weeks keep their "2026-Wnn" ids. */
  id: string;
  version: string;
  title: string;
  summary: string;
  items: ChangeItem[];
  unseen?: boolean;
}
export interface ChangelogResponse {
  entries: ChangelogEntry[];
  latest: string | null;
  seen: string | null;
  unseen?: number;
}

import data from "../shared/changelog.json";

export const CHANGELOG_ENTRIES: ChangelogEntry[] = data as ChangelogEntry[];

/** Entries newer than the one the user last opened (by list order, newest first). */
export function unseenFlags(entries: ChangelogEntry[], seen: string | null) {
  const at = seen ? entries.findIndex((e) => e.id === seen) : -1;
  return entries.map((e, i) => ({ ...e, unseen: !seen ? true : at < 0 ? e.id > seen : i < at }));
}
