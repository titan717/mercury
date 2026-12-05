import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cssVars, dur, stagger } from "./motion";

describe("motion tokens", () => {
  const css = readFileSync(resolve(__dirname, "m.css"), "utf8");

  it("m.css mirrors every token in motion.ts", () => {
    for (const [k, v] of Object.entries(cssVars)) {
      expect(css, k).toContain(`${k}: ${v};`);
    }
  });

  it("durations sit in the brief's bands", () => {
    for (const d of [dur.press, dur.hover]) {
      expect(d).toBeGreaterThanOrEqual(90);
      expect(d).toBeLessThanOrEqual(140);
    }
    for (const d of [dur.enter, dur.move, dur.tick]) {
      expect(d).toBeGreaterThanOrEqual(180);
      expect(d).toBeLessThanOrEqual(260);
    }
    expect(dur.setPiece).toBeGreaterThanOrEqual(400);
    expect(dur.setPiece).toBeLessThanOrEqual(700);
    expect(dur.exit).toBeLessThan(dur.enter);
  });

  it("stagger is non-uniform and bounded", () => {
    const gaps = [1, 2, 3, 4].map((i) => stagger(i) - stagger(i - 1));
    expect(new Set(gaps).size).toBeGreaterThan(1);
    expect(stagger(50)).toBeLessThan(300);
  });
});
