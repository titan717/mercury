import { useEffect, useMemo, useState } from "react";
import { REPO_URL } from "../lib/site";
import { Px } from "./Px";

/**
 * Downloads, filled from the latest GitHub release so a new Monday build shows up
 * here on its own. Falls back to the releases page if GitHub can't be reached.
 */
type Asset = { name: string; size: number; browser_download_url: string };
type Release = { tag_name: string; published_at: string; html_url: string; assets: Asset[] };
type Os = "windows" | "mac" | "linux" | "android";

const API = "https://api.github.com/repos/titan717/mercury/releases/latest";
const CACHE = "mx.release.v1";

const PLATFORMS: { os: Os; label: string; note: string; match: (n: string) => boolean; alt?: { label: string; match: (n: string) => boolean } }[] = [
  { os: "windows", label: "Windows", note: "Windows 10 and 11, 64-bit", match: (n) => /x64-setup\.exe$/.test(n), alt: { label: ".msi", match: (n) => /\.msi$/.test(n) } },
  { os: "mac", label: "macOS", note: "Apple silicon and Intel", match: (n) => /\.dmg$/.test(n) },
  { os: "linux", label: "Linux", note: "AppImage, or .deb for Debian and Ubuntu", match: (n) => /\.AppImage$/.test(n), alt: { label: ".deb", match: (n) => /\.deb$/.test(n) } },
  { os: "android", label: "Android", note: "Android 8 and newer", match: (n) => /\.apk$/.test(n) },
];

function detect(): Os | null {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  if (/Windows/i.test(ua)) return "windows";
  if (/Mac OS X|Macintosh/i.test(ua) && !/iPhone|iPad/i.test(ua)) return "mac";
  if (/Linux|X11/i.test(ua)) return "linux";
  return null;
}

const mb = (b: number) => `${(b / 1048576).toFixed(b > 20 * 1048576 ? 0 : 1)} MB`;

function Glyph({ os }: { os: Os }) {
  // Simple, recognizable marks drawn in the site's pixel language.
  const paths: Record<Os, string> = {
    windows: "M2 3h5v5H2zM8 3h6v5H8zM2 9h5v5H2zM8 9h6v5H8z",
    mac: "M8 4c1-2 3-2 3-2s0 2-2 3M5 5c-2 0-3 2-3 4 0 3 2 6 4 6 1 0 1-1 2-1s1 1 2 1c2 0 3-2 4-4-1-1-2-2-2-3 0-2 1-2 2-3-1-1-2-1-3-1s-2 1-3 1-2-1-3-1Z",
    linux: "M8 1c-2 0-3 2-3 4 0 1 0 2-1 3-1 2-2 3-2 5h3c0 1 1 2 3 2s3-1 3-2h3c0-2-1-3-2-5-1-1-1-2-1-3 0-2-1-4-3-4Zm-1 4h2v1H7z",
    android: "M4 6h8v6H4zM5 3l1 2M11 3l-1 2M6 4h4a3 3 0 0 1 3 2H3a3 3 0 0 1 3-2ZM2 7h1v4H2zM13 7h1v4h-1zM6 12h1v3H6zM9 12h1v3H9z",
  };
  return (
    <svg viewBox="0 0 16 16" width="22" height="22" aria-hidden fill="currentColor">
      <path d={paths[os]} />
    </svg>
  );
}

export function Downloads() {
  const [rel, setRel] = useState<Release | null>(() => {
    try {
      const c = JSON.parse(sessionStorage.getItem(CACHE) ?? "null");
      return c && Date.now() - c.at < 10 * 60_000 ? (c.r as Release) : null;
    } catch {
      return null;
    }
  });
  const [failed, setFailed] = useState(false);
  const here = useMemo(detect, []);

  useEffect(() => {
    if (rel) return;
    const ctl = new AbortController();
    fetch(API, { signal: ctl.signal, headers: { accept: "application/vnd.github+json" } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((r: Release) => {
        setRel(r);
        sessionStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), r }));
      })
      .catch(() => !ctl.signal.aborted && setFailed(true));
    return () => ctl.abort();
  }, [rel]);

  const date = rel ? new Date(rel.published_at).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : null;
  const ordered = here ? [...PLATFORMS].sort((a, b) => (a.os === here ? -1 : b.os === here ? 1 : 0)) : PLATFORMS;

  return (
    <section id="download" className="dl-sec">
      <div className="dl-copy">
        <h2>Take Mercury with you</h2>
        <p className="lede">
          Native apps for your desktop and phone. They update themselves every Monday and show you what changed.
        </p>
        <p className="dl-meta" aria-live="polite">
          {rel ? (
            <>
              <span className="dl-dot" aria-hidden /> {rel.tag_name} · released {date}
            </>
          ) : failed ? (
            "Couldn’t reach GitHub right now. All builds are on the releases page."
          ) : (
            "Checking for the newest build…"
          )}
        </p>
      </div>
      <ul className="dl-grid" data-loading={!rel && !failed ? "" : undefined}>
        {ordered.map((p, i) => {
          const a = rel?.assets.find((x) => p.match(x.name));
          const alt = p.alt && rel?.assets.find((x) => p.alt!.match(x.name));
          const href = a?.browser_download_url ?? rel?.html_url ?? `${REPO_URL}/releases/latest`;
          const yours = p.os === here;
          return (
            <li key={p.os} className="dl-card" data-yours={yours || undefined} style={{ ["--i" as string]: i }}>
              <span className="dl-icon">
                <Glyph os={p.os} />
              </span>
              <div className="dl-text">
                <b>
                  {p.label}
                  {yours && <span className="dl-tag">Your device</span>}
                </b>
                <span className="m-faint">{a ? `${p.note} · ${mb(a.size)}` : rel ? "Coming in the next weekly build" : p.note}</span>
              </div>
              <div className="dl-actions">
                <a className={`btn ${yours ? "primary" : "secondary"}`} href={href} rel="noreferrer" aria-disabled={!a && !!rel ? true : undefined}>
                  <Px name="download" size={12} />
                  {a ? "Download" : "Releases"}
                </a>
                {alt && (
                  <a className="dl-alt" href={alt.browser_download_url} rel="noreferrer">
                    {p.alt!.label}
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="dl-foot m-faint">
        Builds are free and open source, and are not yet signed by Microsoft or Apple. On Windows choose “More info” then “Run anyway”. On a Mac,
        right-click the app and choose Open the first time.{" "}
        <a href={`${REPO_URL}/releases`} target="_blank" rel="noreferrer">
          All releases
        </a>
      </p>
    </section>
  );
}
