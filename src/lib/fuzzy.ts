/**
 * Tiny fuzzy matcher for the quick switcher. Characters of the query must appear in order;
 * consecutive runs, word starts and an exact prefix score higher. Returns -1 for no match.
 */
export function fuzzyScore(query: string, text: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const t = text.toLowerCase();
  if (t === q) return 1000;
  if (t.startsWith(q)) return 800 - t.length;
  const word = t.indexOf(` ${q}`);
  if (word >= 0) return 600 - word;
  const sub = t.indexOf(q);
  if (sub >= 0) return 500 - sub;

  let score = 0;
  let ti = 0;
  let run = 0;
  for (const ch of q) {
    if (ch === " ") continue;
    const at = t.indexOf(ch, ti);
    if (at < 0) return -1;
    const boundary = at === 0 || /[\s\-_@#./]/.test(t[at - 1]);
    run = at === ti ? run + 1 : 0;
    score += 10 + run * 6 + (boundary ? 12 : 0) - Math.min(at - ti, 8);
    ti = at + 1;
  }
  return Math.max(1, score);
}

export interface FuzzyItem {
  id: string;
  label: string;
  /** Extra strings that also match (username, handle, keywords). */
  keywords?: string[];
}

/** Rank items by their best field score. Empty query keeps the original order. */
export function fuzzyRank<T extends FuzzyItem>(items: T[], query: string, limit = 50): T[] {
  if (!query.trim()) return items.slice(0, limit);
  return items
    .map((item, i) => {
      const fields = [item.label, ...(item.keywords ?? [])];
      const best = Math.max(
        ...fields.map((f, k) => {
          const s = fuzzyScore(query, f);
          return k === 0 || s <= 0 ? s : Math.max(1, s - 5);
        }),
      );
      return { item, i, best };
    })
    .filter((r) => r.best > 0)
    .sort((a, b) => b.best - a.best || a.i - b.i)
    .slice(0, limit)
    .map((r) => r.item);
}
