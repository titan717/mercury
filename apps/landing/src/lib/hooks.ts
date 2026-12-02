import { useEffect, useRef, useState } from "react";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const isTyping = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  if (!t) return false;
  return t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable;
};

/** Global single-key shortcut, ignored while typing or with modifiers. */
export function useKey(key: string | string[], fn: (e: KeyboardEvent) => void, enabled = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!enabled) return;
    const keys = (Array.isArray(key) ? key : [key]).map((k) => k.toLowerCase());
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e)) return;
      if (keys.includes(e.key.toLowerCase())) ref.current(e);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [Array.isArray(key) ? key.join() : key, enabled]);
}

/** True once the element has entered the viewport (or while visible if `live`). */
export function useInView<T extends Element>(opts: { live?: boolean; margin?: string; threshold?: number } = {}) {
  const ref = useRef<T | null>(null);
  const [inView, set] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) set(true);
        else if (opts.live) set(false);
      },
      { rootMargin: opts.margin ?? "0px 0px -12% 0px", threshold: opts.threshold ?? 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [opts.live, opts.margin, opts.threshold]);
  return [ref, inView] as const;
}

export function useClock() {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => set(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export const pad = (n: number, w = 2) => String(n).padStart(w, "0");
export const hhmmss = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
export const randGlyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

/** Deterministic pseudo-ciphertext for a plaintext (looks like base64). */
export function sealText(s: string, seed = 7) {
  let h = seed * 2654435761;
  let out = "";
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 2246822519) ^ (h >>> 13);
    out += s[i] === " " ? GLYPHS[(h >>> 7) & 63] : GLYPHS[(h >>> 3) & 63];
  }
  return out;
}

/** Storage that never throws (sandboxed iframes, private modes). */
export const store = {
  get(kind: "local" | "session", k: string): string | null {
    try {
      return (kind === "local" ? localStorage : sessionStorage).getItem(k);
    } catch {
      return null;
    }
  },
  set(kind: "local" | "session", k: string, v: string) {
    try {
      (kind === "local" ? localStorage : sessionStorage).setItem(k, v);
    } catch {
      /* ignore */
    }
  },
};
