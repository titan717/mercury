/**
 * Mercury motion system. Every animation has a job (orient, confirm, delight once) or it is cut.
 *
 * Bands (AGENT-BRIEF): feedback 90-140 ms, transitions 180-260 ms, set pieces 400-700 ms.
 * One named curve per interaction; springs only for physical things (sheets, drags).
 * Transform and opacity only. These values are mirrored as CSS custom properties on `.mx`
 * in m.css (`--ease-*`, `--d-*`); motion.test.ts keeps the two in sync.
 *
 * Keyboard use shortens everything (`[data-input="key"]` sets `--mo-k: 0.6`) and
 * prefers-reduced-motion (or Settings > Reduce motion) sets `--mo-k: 0` with static equivalents.
 */
import { useReducedMotion } from "framer-motion";
import { useSettings } from "../stores/settings";

export type Bezier = readonly [number, number, number, number];

/** Named easing curves. Pick by what the thing is doing, not by taste. */
export const curve = {
  /** Something arriving: fast out of the gate, long gentle settle. Dialogs, rows, toasts. */
  enter: [0.16, 1, 0.3, 1],
  /** Something leaving: accelerate away, no settle. Always shorter than its enter. */
  exit: [0.4, 0, 1, 1],
  /** Something changing place or size on screen: symmetric. Layout, tabs, the held-width swap. */
  move: [0.65, 0, 0.35, 1],
  /** Direct feedback to a press or hover: nearly linear so it feels attached to the finger. */
  press: [0.3, 0, 0.4, 1],
  /** A stroke drawing on (the success tick): slow start, decisive finish. */
  draw: [0.6, 0, 0.2, 1],
} as const satisfies Record<string, Bezier>;

/** Durations in ms. */
export const dur = {
  /** Scale-down on press. */
  press: 90,
  /** Hover colour, focus ring. */
  hover: 120,
  /** Error shake (one short shake, three swings). */
  shake: 280,
  /** Success tick drawing on. */
  tick: 240,
  /** Leaving. */
  exit: 160,
  /** Arriving. */
  enter: 220,
  /** Moving / resizing. */
  move: 260,
  /** A set piece (first-run step change). Used at most once per screen. */
  setPiece: 480,
  /** How long a success state holds before the button returns to rest. */
  holdSuccess: 1400,
} as const;

/** Springs, only for physical things that the user drags or flings. */
export const spring = {
  sheet: { type: "spring", stiffness: 420, damping: 40, mass: 0.9 },
  drag: { type: "spring", stiffness: 600, damping: 45 },
} as const;

/** Press scale for buttons and rows. */
export const PRESS_SCALE = 0.98;

/** Slight non-uniform stagger: index i gets base*i plus a fixed jitter so lists don't march. */
export function stagger(i: number, base = 28): number {
  const jitter = [0, 6, 2, 9, 4, 7, 1, 8][i % 8];
  return Math.min(i, 8) * base + jitter;
}

export const bezier = (c: Bezier) => `cubic-bezier(${c.join(", ")})`;

/** CSS custom properties (also written in m.css). */
export const cssVars: Record<string, string> = {
  "--ease-enter": bezier(curve.enter),
  "--ease-exit": bezier(curve.exit),
  "--ease-move": bezier(curve.move),
  "--ease-press": bezier(curve.press),
  "--ease-draw": bezier(curve.draw),
  "--d-press": `${dur.press}ms`,
  "--d-hover": `${dur.hover}ms`,
  "--d-shake": `${dur.shake}ms`,
  "--d-tick": `${dur.tick}ms`,
  "--d-exit": `${dur.exit}ms`,
  "--d-enter": `${dur.enter}ms`,
  "--d-move": `${dur.move}ms`,
  "--d-set": `${dur.setPiece}ms`,
};

/** False when the OS or Settings > Reduce motion asks for less motion. */
export function useMotionOK(): boolean {
  const system = useReducedMotion();
  const reduce = useSettings((s) => s.reduceMotion);
  return !(system || reduce);
}

/**
 * Track the input modality on <html data-input="key|pointer">. Keyboard users get shorter motion
 * (CSS reads it) and nothing else changes. Call once at boot.
 */
export function trackInputModality(doc: Document = document): () => void {
  const root = doc.documentElement;
  const key = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    root.dataset.input = "key";
  };
  const pointer = () => {
    root.dataset.input = "pointer";
  };
  doc.addEventListener("keydown", key, true);
  doc.addEventListener("pointerdown", pointer, true);
  return () => {
    doc.removeEventListener("keydown", key, true);
    doc.removeEventListener("pointerdown", pointer, true);
  };
}

/** Duration scaled for the current modality (framer-motion seconds). */
export function seconds(ms: number, ok = true): number {
  if (!ok) return 0;
  const k = typeof document !== "undefined" && document.documentElement.dataset.input === "key" ? 0.6 : 1;
  return (ms * k) / 1000;
}
