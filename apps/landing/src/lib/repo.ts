import { useEffect, useState } from "react";

export const REPO = "titan717/mercury";

export type Commit = { sha: string; msg: string; at: number; who: string };
type State = { commits: Commit[]; status: "loading" | "ok" | "off" };

let cache: Promise<Commit[]> | null = null;

/** Latest commits on main, fetched once per page load from the public GitHub API. */
function load(): Promise<Commit[]> {
  cache ??= fetch(`https://api.github.com/repos/${REPO}/commits?per_page=5`, { headers: { Accept: "application/vnd.github+json" } })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((rows: Array<{ sha: string; commit: { message: string; author: { name: string; date: string } }; author?: { login?: string } }>) =>
      rows.map((c) => ({
        sha: c.sha.slice(0, 7),
        msg: c.commit.message.split("\n")[0],
        at: Date.parse(c.commit.author.date),
        who: c.author?.login ?? c.commit.author.name,
      })),
    );
  return cache;
}

export function useCommits(): State {
  const [s, set] = useState<State>({ commits: [], status: "loading" });
  useEffect(() => {
    let live = true;
    load().then(
      (commits) => live && set({ commits, status: commits.length ? "ok" : "off" }),
      () => live && set({ commits: [], status: "off" }),
    );
    return () => {
      live = false;
    };
  }, []);
  return s;
}

/** Re-render every `ms` so relative times stay true. */
export function useNow(ms = 30_000) {
  const [now, set] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function ago(at: number, now: number) {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}
