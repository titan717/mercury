/** Pull-to-refresh maths. Raw finger travel is damped into a rubber-band distance. */
export const PULL_MAX = 120;
export const PULL_TRIGGER = 68;

/** Rubber-band: ~1:2 at first, approaching PULL_MAX asymptotically. */
export function pullDistance(raw: number, max = PULL_MAX): number {
  if (raw <= 0) return 0;
  return Math.round(max * (1 - Math.exp(-raw / (max * 1.6))) * 10) / 10;
}

/** 0..1 progress toward the trigger point. */
export function pullProgress(distance: number, trigger = PULL_TRIGGER): number {
  return Math.max(0, Math.min(1, distance / trigger));
}

export const pullReady = (distance: number, trigger = PULL_TRIGGER) => distance >= trigger;

/** Ring transform while pulling: stretches vertically and winds up as the pull grows. */
export function ringStretch(p: number): { scaleX: number; scaleY: number; rotate: number } {
  const k = Math.max(0, Math.min(1, p));
  return { scaleX: 1 - 0.18 * k, scaleY: 1 + 0.42 * k, rotate: Math.round(k * 270) };
}
