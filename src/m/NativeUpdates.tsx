/* Updates for the installed apps. Checks GitHub Releases on launch and every six hours, shows
   a small card when a build is ready, and after an update opens what changed. Every path has
   a state: checking, ready, downloading with progress, failed with a retry, and up to date. */
import { useCallback, useEffect, useState } from "react";
import { checkForUpdate, justUpdatedTo, nativeShell, parseNotes, releaseNotesFor, shellVersion, type PendingUpdate, type Release } from "../lib/native";
import { Btn, Dialog } from "./kit";
import { Px } from "./px";

const EVERY_MS = 6 * 60 * 60 * 1000;
const SNOOZE_KEY = "mx.native.snooze";

type Phase = "idle" | "ready" | "installing" | "failed";

export function NativeUpdates() {
  const shell = nativeShell();
  const [update, setUpdate] = useState<PendingUpdate | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<number | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [whatsNew, setWhatsNew] = useState<Release | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(async (manual = false) => {
    try {
      const u = await checkForUpdate();
      setUpdate(u);
      if (u) {
        const snoozed = !manual && localStorage.getItem(SNOOZE_KEY) === u.version;
        setPhase(snoozed ? "idle" : "ready");
      }
      return u;
    } catch (e) {
      if (manual) throw e;
      return null;
    }
  }, []);

  useEffect(() => {
    if (!shell) return;
    void (async () => {
      const v = await justUpdatedTo();
      if (v) {
        const rel = (await releaseNotesFor(v).catch(() => null)) ?? { version: v, notes: "" };
        setWhatsNew(rel);
      }
    })();
    const first = setTimeout(() => void check(), 4000);
    const t = setInterval(() => void check(), EVERY_MS);
    const onAsk = () =>
      void check(true)
        .then((u) => window.dispatchEvent(new CustomEvent("mx:update-result", { detail: u ? "idle" : "latest" })))
        .catch(() => window.dispatchEvent(new CustomEvent("mx:update-result", { detail: "error" })));
    window.addEventListener("mx:check-updates", onAsk);
    return () => {
      clearTimeout(first);
      clearInterval(t);
      window.removeEventListener("mx:check-updates", onAsk);
    };
  }, [shell, check]);

  if (!shell) return null;

  const install = async () => {
    if (!update) return;
    setPhase("installing");
    setError(null);
    setProgress(null);
    try {
      await update.install(setProgress);
      // Android hands off to the system installer; come back to a calm state.
      if (shell === "android") setTimeout(() => setPhase("ready"), 2500);
    } catch (e) {
      setPhase("failed");
      setError((e as Error)?.message || "The download stopped.");
    }
  };

  const later = () => {
    if (update) localStorage.setItem(SNOOZE_KEY, update.version);
    setPhase("idle");
    setNotesOpen(false);
  };

  return (
    <>
      {update && phase !== "idle" && (
        <aside className="nu-card" role="status" aria-live="polite" data-phase={phase}>
          <span className="nu-cube" aria-hidden>
            <Px name={phase === "failed" ? "info" : "download"} size={16} />
          </span>
          <div className="nu-text">
            <strong>
              {phase === "installing"
                ? shell === "android"
                  ? "Opening the installer"
                  : progress === 1
                    ? "Restarting Mercury"
                    : "Downloading update"
                : phase === "failed"
                  ? "Update didn't finish"
                  : `Mercury ${update.version} is ready`}
            </strong>
            <span>
              {phase === "failed"
                ? (error ?? "Check your connection and try again.")
                : phase === "installing"
                  ? shell === "android"
                    ? "Tap the downloaded file, then Update. Your chats stay."
                    : progress == null
                      ? "Starting download"
                      : `${Math.round(progress * 100)}%`
                  : "See what's new, then update in one step."}
            </span>
            {phase === "installing" && shell === "desktop" && (
              <span className="nu-bar" aria-hidden>
                <i style={{ transform: `scaleX(${progress ?? 0.06})` }} data-indeterminate={progress == null || undefined} />
              </span>
            )}
          </div>
          {phase !== "installing" && (
            <div className="nu-actions">
              <Btn tone="ghost" onClick={() => setNotesOpen(true)}>
                What's new
              </Btn>
              <Btn tone="primary" onClick={() => void install()}>
                {phase === "failed" ? "Try again" : shell === "android" ? "Download" : "Update"}
              </Btn>
              <button type="button" className="nu-x" aria-label="Remind me later" onClick={later}>
                <Px name="close" size={12} bevel={false} />
              </button>
            </div>
          )}
        </aside>
      )}

      {notesOpen && update && (
        <Dialog
          title={`What's new in ${update.version}`}
          onClose={() => setNotesOpen(false)}
          foot={
            <>
              <Btn tone="ghost" onClick={later}>
                Later
              </Btn>
              <Btn tone="primary" onClick={() => (setNotesOpen(false), void install())}>
                {shell === "android" ? "Download update" : "Update and restart"}
              </Btn>
            </>
          }
        >
          <Notes release={update} />
        </Dialog>
      )}

      {whatsNew && (
        <Dialog
          title={`You're on Mercury ${whatsNew.version}`}
          onClose={() => setWhatsNew(null)}
          foot={
            <Btn tone="primary" onClick={() => setWhatsNew(null)}>
              Got it
            </Btn>
          }
        >
          <p className="nu-lede">The update installed. Here's what changed.</p>
          <Notes release={whatsNew} />
        </Dialog>
      )}
    </>
  );
}

function Notes({ release }: { release: Release }) {
  const blocks = parseNotes(release.notes);
  if (!blocks.length) return <p className="nu-lede">Fixes and polish across the app.</p>;
  return (
    <div className="nu-notes">
      {blocks.map((b, i) =>
        b.kind === "h" ? (
          <h3 key={i} style={{ ["--i" as string]: i }}>
            {b.text}
          </h3>
        ) : b.kind === "li" ? (
          <p key={i} className="nu-li" style={{ ["--i" as string]: i }}>
            <span aria-hidden /> {b.text}
          </p>
        ) : (
          <p key={i} style={{ ["--i" as string]: i }}>
            {b.text}
          </p>
        ),
      )}
    </div>
  );
}

/** Settings row: shows the installed version and checks on demand. */
export function AppVersionRow() {
  const shell = nativeShell();
  const [version, setVersion] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "checking" | "latest" | "error">("idle");
  useEffect(() => {
    if (shell) void shellVersion().then(setVersion);
    const onResult = (e: Event) => setState((e as CustomEvent).detail);
    window.addEventListener("mx:update-result", onResult);
    return () => window.removeEventListener("mx:update-result", onResult);
  }, [shell]);
  if (!shell) return <WebVersionRow />;
  return (
    <div className="nu-row">
      <span className="nu-cube" aria-hidden>
        <Px name="download" size={14} />
      </span>
      <span className="nu-text">
        <strong>Mercury for {shell === "android" ? "Android" : "desktop"}</strong>
        <span className="m-mono">
          {version ? `Version ${version}` : "Version unknown"}
          {state === "latest" ? " · You're up to date" : state === "error" ? " · Couldn't reach GitHub" : ""}
        </span>
      </span>
      <Btn
        busy={state === "checking"}
        onClick={() => {
          setState("checking");
          window.dispatchEvent(new Event("mx:check-updates"));
          setTimeout(() => setState((s) => (s === "checking" ? "idle" : s)), 8000);
        }}
      >
        Check for updates
      </Btn>
    </div>
  );
}

type Latest = { tag: string; url: string; date: string; assets: { name: string; url: string }[] };

/** On the web Mercury is always current; this row checks GitHub for the latest desktop and Android builds. */
function WebVersionRow() {
  const [state, setState] = useState<"idle" | "checking" | "done" | "error">("idle");
  const [latest, setLatest] = useState<Latest | null>(null);
  const check = async () => {
    setState("checking");
    try {
      const r = await fetch("https://api.github.com/repos/titan717/mercury/releases/latest", { headers: { accept: "application/vnd.github+json" } });
      if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as { tag_name: string; html_url: string; published_at: string; assets: { name: string; browser_download_url: string }[] };
      setLatest({ tag: j.tag_name, url: j.html_url, date: j.published_at, assets: j.assets.map((a) => ({ name: a.name, url: a.browser_download_url })) });
      setState("done");
    } catch {
      setState("error");
    }
  };
  const pick = (re: RegExp) => latest?.assets.find((a) => re.test(a.name))?.url;
  const links = latest
    ? ([
        ["Windows", pick(/\.exe$/i)],
        ["macOS", pick(/\.dmg$/i)],
        ["Linux", pick(/\.AppImage$/i) ?? pick(/\.deb$/i)],
        ["Android", pick(/\.apk$/i)],
      ] as const).filter(([, u]) => !!u)
    : [];
  return (
    <div className="nu-row" data-web>
      <span className="nu-cube" aria-hidden>
        <Px name="download" size={14} />
      </span>
      <span className="nu-text">
        <strong>Mercury on the web</strong>
        <span className="m-mono" aria-live="polite">
          {state === "done" && latest
            ? `You're on the latest. Newest app build: ${latest.tag}`
            : state === "error"
              ? "Couldn't reach GitHub. Try again in a minute."
              : "Always up to date. New builds ship every Monday."}
        </span>
        {links.length > 0 && (
          <span className="nu-links">
            {links.map(([l, u]) => (
              <a key={l} href={u!} rel="noopener">
                {l}
              </a>
            ))}
          </span>
        )}
      </span>
      <Btn busy={state === "checking"} onClick={() => void check()}>
        Check for updates
      </Btn>
    </div>
  );
}
