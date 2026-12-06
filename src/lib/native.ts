/**
 * The native shells (Tauri on Windows and Linux, Capacitor on Android) load this same web app.
 * This module finds out which shell we're in, what version it is, and how to update it.
 *
 * Desktop: the Tauri updater plugin downloads a signed build from GitHub Releases and restarts.
 * Android: we read the latest GitHub release and hand the APK to the system installer.
 */
export const RELEASES_REPO = "titan717/mercury";
const LAST_KEY = "mx.native.lastVersion";

type Shell = "desktop" | "android" | null;

interface TauriGlobal {
  app: { getVersion(): Promise<string> };
  updater: {
    check(): Promise<TauriUpdate | null>;
  };
  process: { relaunch(): Promise<void> };
}
interface TauriUpdate {
  version: string;
  body?: string;
  date?: string;
  downloadAndInstall(cb?: (e: { event: string; data?: { contentLength?: number; chunkLength?: number } }) => void): Promise<void>;
}

const w = () => (typeof window === "undefined" ? undefined : (window as any));

export function nativeShell(): Shell {
  const g = w();
  if (!g) return null;
  if (g.__TAURI__?.updater) return "desktop";
  if (g.Capacitor?.getPlatform?.() === "android" || /MercuryAndroid/.test(navigator.userAgent)) return "android";
  return null;
}

export async function shellVersion(): Promise<string | null> {
  const g = w();
  try {
    if (nativeShell() === "desktop") return await (g.__TAURI__ as TauriGlobal).app.getVersion();
    if (nativeShell() === "android") {
      const info = await g.Capacitor?.Plugins?.App?.getInfo?.();
      return info?.version ?? null;
    }
  } catch {
    /* fall through */
  }
  return null;
}

/** Compare dotted versions numerically. Returns >0 when a is newer. */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/, "").split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.replace(/^v/, "").split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

export interface Release {
  version: string;
  notes: string;
  date?: string;
  url?: string;
  apk?: string;
}

async function ghRelease(path: string): Promise<any | null> {
  const res = await fetch(`https://api.github.com/repos/${RELEASES_REPO}/releases/${path}`, {
    headers: { accept: "application/vnd.github+json" },
    credentials: "omit",
  });
  if (!res.ok) return null;
  return res.json();
}

function toRelease(r: any): Release {
  const apk = (r.assets ?? []).find((a: any) => /\.apk$/i.test(a.name));
  return {
    version: String(r.tag_name ?? "").replace(/^v/, ""),
    notes: r.body ?? "",
    date: r.published_at,
    url: r.html_url,
    apk: apk?.browser_download_url,
  };
}

export async function releaseNotesFor(version: string): Promise<Release | null> {
  const r = await ghRelease(`tags/v${version}`).catch(() => null);
  return r ? toRelease(r) : null;
}

export interface PendingUpdate extends Release {
  install(onProgress: (p: number | null) => void): Promise<void>;
}

/** Resolves to an update when one is waiting, null when up to date. Throws on network errors. */
export async function checkForUpdate(): Promise<PendingUpdate | null> {
  const shell = nativeShell();
  if (shell === "desktop") {
    const t = w().__TAURI__ as TauriGlobal;
    const u = await t.updater.check();
    if (!u) return null;
    return {
      version: u.version,
      notes: u.body?.trim() || (await ghRelease(`tags/v${u.version}`).catch(() => null))?.body || "",
      date: u.date,
      install: async (onProgress) => {
        let total = 0;
        let got = 0;
        await u.downloadAndInstall((e) => {
          if (e.event === "Started") total = e.data?.contentLength ?? 0;
          if (e.event === "Progress") {
            got += e.data?.chunkLength ?? 0;
            onProgress(total ? got / total : null);
          }
          if (e.event === "Finished") onProgress(1);
        });
        await t.process.relaunch();
      },
    };
  }
  if (shell === "android") {
    const [cur, latest] = await Promise.all([shellVersion(), ghRelease("latest")]);
    if (!latest || !cur) return null;
    const rel = toRelease(latest);
    if (!rel.apk || compareVersions(rel.version, cur) <= 0) return null;
    return {
      ...rel,
      install: async (onProgress) => {
        onProgress(null);
        // The system downloads the APK and opens the installer; Android keeps the app's data.
        location.href = rel.apk!;
      },
    };
  }
  return null;
}

/** After an update, returns the version we just moved to (once). */
export async function justUpdatedTo(): Promise<string | null> {
  const v = await shellVersion();
  if (!v) return null;
  let last: string | null = null;
  try {
    last = localStorage.getItem(LAST_KEY);
    localStorage.setItem(LAST_KEY, v);
  } catch {
    return null;
  }
  return last && compareVersions(v, last) > 0 ? v : null;
}

/** Release notes are Markdown from GitHub. Turn them into plain blocks; never HTML. */
export type NoteBlock = { kind: "h" | "li" | "p"; text: string };
export function parseNotes(md: string): NoteBlock[] {
  const out: NoteBlock[] = [];
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^<!--/.test(line) || /^\*\*Full Changelog\*\*/i.test(line)) continue;
    const clean = (s: string) =>
      s
        .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/[*_`]{1,3}([^*_`]+)[*_`]{1,3}/g, "$1")
        .replace(/<[^>]+>/g, "")
        .trim();
    const h = line.match(/^#{1,6}\s+(.*)$/);
    if (h) out.push({ kind: "h", text: clean(h[1]) });
    else if (/^[-*+]\s+/.test(line)) out.push({ kind: "li", text: clean(line.replace(/^[-*+]\s+/, "")) });
    else out.push({ kind: "p", text: clean(line) });
  }
  return out.filter((b) => b.text);
}
