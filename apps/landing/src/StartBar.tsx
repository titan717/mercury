import { useEffect, useState, type FormEvent } from "react";
import { APP } from "./OpenButton";

/** Keeps what the app accepts as a username: lowercase letters, digits, _ . - (max 32). */
export function cleanName(v: string) {
  return v
    .trim()
    .replace(/^@+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, "")
    .slice(0, 32);
}

/**
 * The first field of the app, on the landing. It carries into /hello as the same
 * bar (view-transition-name: mercury-bar), with the name the visitor typed.
 */
export function StartBar() {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setBusy(false);
        document.documentElement.classList.remove("leaving");
      }
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  function go(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const u = cleanName(name);
    const url = u ? `${APP}?u=${encodeURIComponent(u)}` : APP;
    const native = "onpagereveal" in window;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (native || still) {
      location.assign(url);
      return;
    }
    document.documentElement.classList.add("leaving");
    setTimeout(() => location.assign(url), 260);
  }

  return (
    <form className="start-bar" action={APP} method="get" onSubmit={go} aria-busy={busy || undefined}>
      <label className="start-at" htmlFor="start-u">
        <span aria-hidden="true">@</span>
        <span className="sr">Choose a username</span>
      </label>
      <input
        id="start-u"
        name="u"
        value={name}
        onChange={(e) => setName(cleanName(e.target.value))}
        placeholder="Choose a username"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={32}
        enterKeyHint="go"
      />
      <button type="submit" className="start-go">
        <span className="btn-l">Open Mercury</span>
        <span className="btn-busy" aria-hidden="true">
          Opening
        </span>
        <svg className="btn-arrow" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </form>
  );
}
