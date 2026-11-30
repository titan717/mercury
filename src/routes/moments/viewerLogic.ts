/** Pure helpers for the Moments viewer (tested in viewerLogic.test.ts). */

export interface Pos {
  gi: number;
  mi: number;
}

/**
 * Step through moments across groups. `lengths[g]` is the number of moments in group g.
 * Returns the next position, or "close" when stepping past the last moment.
 * Stepping back from the very first moment stays put (and restarts it).
 */
export function step(pos: Pos, lengths: number[], dir: 1 | -1): Pos | "close" {
  const { gi, mi } = pos;
  if (dir === 1) {
    if (mi < (lengths[gi] ?? 0) - 1) return { gi, mi: mi + 1 };
    if (gi < lengths.length - 1) return { gi: gi + 1, mi: 0 };
    return "close";
  }
  if (mi > 0) return { gi, mi: mi - 1 };
  if (gi > 0) return { gi: gi - 1, mi: Math.max(0, (lengths[gi - 1] ?? 1) - 1) };
  return { gi, mi };
}

/** Fill (0..1) of segmented progress bar `i` while moment `mi` plays at `progress`. */
export const barFill = (i: number, mi: number, progress: number) => (i < mi ? 1 : i === mi ? Math.max(0, Math.min(1, progress)) : 0);

/** Swipe-down dismiss: closes past 120px or on a fast fling. */
export const shouldDismiss = (offsetY: number, velocityY: number) => offsetY > 120 || velocityY > 700;

/** Scale + backdrop fade applied while dragging down (rubber-band is framer's dragElastic). */
export function dragFeel(y: number): { scale: number; backdrop: number } {
  const t = Math.max(0, Math.min(1, y / 400));
  return { scale: 1 - t * 0.2, backdrop: 1 - t * 0.75 };
}

/** Shared-element id linking a story ring to its fullscreen viewer card. */
export const ringLayoutId = (userId: string) => `moment-ring-${userId}`;
