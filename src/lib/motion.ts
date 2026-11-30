import type { Transition } from "framer-motion";
import { useReducedMotion } from "framer-motion";
import { useSettings } from "../stores/settings";

/** Motion tokens. Micro 90-140ms, standard 200-320ms, hero 400-700ms. See docs/DESIGN.md. */
export const ease = { out: [0.22, 1, 0.36, 1] as const, inOut: [0.65, 0, 0.35, 1] as const };
export const dur = { micro: 0.12, fast: 0.18, base: 0.26, slow: 0.4, hero: 0.7 } as const;
export const spring = {
  press: { type: "spring", stiffness: 520, damping: 34, mass: 0.7 },
  pop: { type: "spring", stiffness: 420, damping: 32 },
  soft: { type: "spring", stiffness: 260, damping: 28 },
} satisfies Record<string, Transition>;

/** False when the user (setting) or the OS asks for reduced motion. */
export function useMotionOK(): boolean {
  const system = useReducedMotion();
  const reduce = useSettings((s) => s.reduceMotion);
  return !(system || reduce);
}

/** Mascot idle motion level: "off" also when motion is not OK. */
export function useMascotMotion(): "full" | "calm" | "off" {
  const ok = useMotionOK();
  const level = useSettings((s) => s.mascotMotion);
  return ok ? level : "off";
}

/** Enter preset: opacity + 8px rise (fade only under reduced motion). */
export const rise = (ok: boolean, y = 8) => ({
  initial: ok ? { opacity: 0, y } : { opacity: 0 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: dur.base, ease: ease.out },
});

/** Stagger children by 30ms (reaction picker, lists). */
export const stagger = (i: number, step = 0.03) => ({ delay: i * step });
