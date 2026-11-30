/** Progress-ring fill for signup step i of n (1-based): animates from the previous step's share. */
export function stepFill(i: number, n: number): { from: number; to: number } {
  if (!(n > 0)) return { from: 0, to: 0 };
  const k = Math.max(0, Math.min(n, Math.round(i)));
  return { from: Math.max(0, k - 1) / n, to: k / n };
}
