import { useEffect, useState, type MouseEvent } from "react";

export const APP = "/hello";

/**
 * The primary action. It hands off to the app: the Mercury mark and the dark
 * ground carry across (cross-document view transition where the browser has
 * it, a short fade otherwise), so /hello reads as the same place.
 */
export function OpenButton({ label = "Open Mercury", big = false, plain = false }: { label?: string; big?: boolean; plain?: boolean }) {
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

  function go(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const nativeHandoff = "onpagereveal" in window;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (nativeHandoff || still) {
      location.assign(APP);
      return;
    }
    document.documentElement.classList.add("leaving");
    setTimeout(() => location.assign(APP), 260);
  }

  return (
    <a href={APP} className={"btn" + (big ? " btn-big" : "") + (plain ? " btn-plain" : "")} onClick={go} aria-busy={busy || undefined}>
      <span className="btn-l">{label}</span>
      <span className="btn-busy" aria-hidden="true">
        Opening
      </span>
      <svg className="btn-arrow" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  );
}
