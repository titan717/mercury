/* /download: the newest native build for the visitor's device, every platform, and checksums. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../stores/session";
import { Mark, useTitle } from "./kit";
import {
  detectPlatform,
  formatSize,
  loadNativeRelease,
  PLATFORM_LABEL,
  REPO,
  type Download,
  type NativeRelease,
  type Platform,
} from "./download/releases";
import "./legal/legal.css";
import "./download/download.css";

const NOTE: Record<Platform, string> = {
  android: "Android 7 or later. Allow installs from your browser when asked.",
  ios: "Available through TestFlight while Mercury is in beta.",
  windows: "Windows 10 or 11, 64-bit.",
  macos: "macOS 10.15 or later, Apple silicon and Intel.",
};

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "empty" } | { kind: "ready"; rel: NativeRelease };

export function DownloadScreen() {
  useTitle("Download");
  const token = useSession((s) => s.token);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [copied, setCopied] = useState<string | null>(null);
  const mine = useMemo(
    () => detectPlatform(navigator.userAgent, (navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints ?? 0),
    [],
  );

  const load = useCallback((signal?: AbortSignal) => {
    setState({ kind: "loading" });
    loadNativeRelease(signal)
      .then((rel) => setState(rel ? { kind: "ready", rel } : { kind: "empty" }))
      .catch((e: unknown) => {
        if ((e as { name?: string })?.name === "AbortError") return;
        setState({ kind: "error", message: e instanceof Error ? e.message : "Couldn’t load releases." });
      });
  }, []);

  useEffect(() => {
    const c = new AbortController();
    load(c.signal);
    return () => c.abort();
  }, [load]);

  const copy = async (d: Download) => {
    if (!d.sha256) return;
    try {
      await navigator.clipboard.writeText(d.sha256);
      setCopied(d.name);
      setTimeout(() => setCopied((c) => (c === d.name ? null : c)), 1600);
    } catch {
      /* clipboard blocked; the hash is selectable */
    }
  };

  const rel = state.kind === "ready" ? state.rel : null;
  const primary = rel && mine ? rel.downloads.find((d) => d.platform === mine && d.primary) : undefined;
  const platforms: Platform[] = ["android", "ios", "windows", "macos"];

  return (
    <div className="mx lg-page dl-page">
      <header className="lg-top">
        <Link to={token ? "/home" : "/hello"} className="brand" aria-label="Mercury home">
          <Mark size={20} />
          Mercury
        </Link>
        <Link to={token ? "/home" : "/hello"} className="lg-back">
          {token ? "Open web app" : "Use in browser"}
        </Link>
      </header>

      <main className="dl-main">
        <section className="dl-hero" aria-labelledby="dl-title">
          <Mark size={56} />
          <h1 id="dl-title">Get Mercury</h1>
          <p className="dl-sub">Native apps for Android, iPhone, Windows and Mac. DMs and private docks are end-to-end encrypted.</p>

          {state.kind === "loading" && (
            <div className="dl-cta">
              <span className="dl-skel dl-skel-btn" aria-hidden />
              <span className="dl-skel dl-skel-line" aria-hidden />
              <span className="sr-only">Loading the latest release…</span>
            </div>
          )}
          {state.kind === "error" && (
            <div className="dl-cta" role="alert">
              <p className="dl-err">{state.message}</p>
              <button type="button" className="dl-btn" onClick={() => load()}>
                Try again
              </button>
            </div>
          )}
          {state.kind === "empty" && (
            <div className="dl-cta">
              <p className="dl-muted">The first native release is on its way. Use Mercury in your browser until then.</p>
              <Link className="dl-btn" to={token ? "/home" : "/hello"}>
                Open Mercury
              </Link>
            </div>
          )}
          {rel && (
            <div className="dl-cta">
              {primary ? (
                <a className="dl-btn" href={primary.url} download>
                  Download for {PLATFORM_LABEL[primary.platform]}
                  <small>
                    {primary.kind} · {formatSize(primary.size)}
                  </small>
                </a>
              ) : mine === "ios" ? (
                <p className="dl-muted">{NOTE.ios}</p>
              ) : (
                <a className="dl-btn" href="#all">
                  Choose your platform
                </a>
              )}
              <p className="dl-muted">
                Version {rel.version}
                {rel.publishedAt ? ` · ${new Date(rel.publishedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}` : ""}
                {" · "}
                <a href={rel.url} target="_blank" rel="noreferrer">
                  Release notes
                </a>
              </p>
            </div>
          )}
        </section>

        {rel && (
          <section id="all" className="dl-grid" aria-label="All platforms">
            {platforms.map((p) => {
              const files = rel.downloads.filter((d) => d.platform === p);
              return (
                <article key={p} className={`dl-card${p === mine ? " is-mine" : ""}`}>
                  <header>
                    <h2>{PLATFORM_LABEL[p]}</h2>
                    {p === mine && <span className="dl-chip">Your device</span>}
                  </header>
                  <p className="dl-muted">{NOTE[p]}</p>
                  {files.length === 0 ? (
                    <p className="dl-muted">Not in this release yet.</p>
                  ) : (
                    <ul className="dl-files">
                      {files.map((d) => (
                        <li key={d.name}>
                          <a href={d.url} download className={d.primary ? "dl-file is-primary" : "dl-file"}>
                            <span>{d.kind}</span>
                            <small>{formatSize(d.size)}</small>
                          </a>
                          {d.sha256 && (
                            <button type="button" className="dl-sha" onClick={() => void copy(d)} title="Copy SHA-256" aria-label={`Copy SHA-256 for ${d.name}`}>
                              <code>{copied === d.name ? "Copied" : `SHA-256 ${d.sha256.slice(0, 12)}…`}</code>
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {rel && (
          <section className="dl-sums" aria-labelledby="dl-sums-title">
            <h2 id="dl-sums-title">Checksums</h2>
            <p className="dl-muted">
              Compare with <code>sha256sum</code> (Linux), <code>shasum -a 256</code> (macOS) or <code>Get-FileHash</code> (Windows).
            </p>
            <table>
              <thead>
                <tr>
                  <th scope="col">File</th>
                  <th scope="col">SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {rel.downloads.map((d) => (
                  <tr key={d.name}>
                    <td>{d.name}</td>
                    <td>
                      <code>{d.sha256 ?? "See SHA256SUMS.txt"}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rel.checksumsUrl && (
              <p>
                <a href={rel.checksumsUrl}>Download SHA256SUMS.txt</a>
              </p>
            )}
          </section>
        )}

        <p className="dl-foot dl-muted">
          All builds come from{" "}
          <a href={`https://github.com/${REPO}/releases`} target="_blank" rel="noreferrer">
            GitHub Releases
          </a>
          . <Link to="/legal/privacy">Privacy</Link> · <Link to="/legal/terms">Terms</Link>
        </p>
      </main>
    </div>
  );
}
