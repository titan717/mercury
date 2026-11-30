import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AVATAR_HUES, AVATAR_HUE_SHIFT, AVATAR_STOPS, hueFor } from "./Avatar";

function hslToRgb(h: number, s: number, l: number) {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}
function luminance([r, g, b]: number[]) {
  const c = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}
const contrastWithWhite = (rgb: number[]) => 1.05 / (luminance(rgb) + 0.05);
const isPurple = (h: number) => {
  const x = ((h % 360) + 360) % 360;
  return x >= 250 && x <= 330;
};

describe("avatar colours", () => {
  it("never lands in the purple band, including the gradient end", () => {
    for (const h of AVATAR_HUES) {
      expect(isPurple(h)).toBe(false);
      expect(isPurple(h + AVATAR_HUE_SHIFT)).toBe(false);
    }
    for (const name of ["Noah Kim", "NK", "SR", "Sam Rivera", "Ava Chen", "AC", "Maya Patel", "Iris Okafor", "x", ""]) {
      expect(isPurple(hueFor(name))).toBe(false);
    }
  });

  it("keeps white initials at WCAG AA on both gradient stops", () => {
    for (const h of AVATAR_HUES) {
      const [a, b] = AVATAR_STOPS;
      expect(contrastWithWhite(hslToRgb(h, a.s, a.l))).toBeGreaterThanOrEqual(4.5);
      expect(contrastWithWhite(hslToRgb(h + AVATAR_HUE_SHIFT, b.s, b.l))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("CSS gradient matches the tested stops", () => {
    const css = readFileSync(resolve(__dirname, "../styles/ui.css"), "utf8");
    const [a, b] = AVATAR_STOPS;
    expect(css).toContain(`hsl(var(--hue) ${a.s}% ${a.l}%), hsl(calc(var(--hue) + ${AVATAR_HUE_SHIFT}) ${b.s}% ${b.l}%)`);
  });
});
