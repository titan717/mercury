/** Where the mascot's eyes should sit (px offset of the eye layer) to look at a point. */
export const LOOK_MAX = { x: 4, y: 3 } as const;

export function lookOffset(
  center: { x: number; y: number },
  target: { x: number; y: number },
  reach = 320,
): { x: number; y: number } {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  return {
    x: Math.round(clamp((target.x - center.x) / reach) * LOOK_MAX.x * 100) / 100,
    y: Math.round(clamp((target.y - center.y) / reach) * LOOK_MAX.y * 100) / 100,
  };
}

/**
 * Point to look at inside a focused field: follows the caret roughly as you type
 * (characters × ~0.55em, capped at the field width), vertically centred.
 */
export function caretPoint(rect: { left: number; top: number; width: number; height: number }, caret: number, fontPx = 16): { x: number; y: number } {
  const x = rect.left + Math.min(rect.width, Math.max(0, caret) * fontPx * 0.55);
  return { x, y: rect.top + rect.height / 2 };
}
