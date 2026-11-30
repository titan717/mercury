import { describe, expect, it } from "vitest";
import { PULL_MAX, PULL_TRIGGER, pullDistance, pullProgress, pullReady, ringStretch } from "./pull";

describe("pull-to-refresh", () => {
  it("damps finger travel and never passes the max", () => {
    expect(pullDistance(0)).toBe(0);
    expect(pullDistance(-40)).toBe(0);
    expect(pullDistance(100)).toBeLessThan(100);
    expect(pullDistance(100)).toBeGreaterThan(40);
    expect(pullDistance(5000)).toBeLessThanOrEqual(PULL_MAX);
    expect(pullDistance(200)).toBeGreaterThan(pullDistance(100));
  });
  it("is ready only past the trigger", () => {
    expect(pullReady(PULL_TRIGGER - 1)).toBe(false);
    expect(pullReady(PULL_TRIGGER)).toBe(true);
    expect(pullProgress(PULL_TRIGGER / 2)).toBe(0.5);
    expect(pullProgress(999)).toBe(1);
  });
  it("stretches the ring taller and narrower as it winds up", () => {
    expect(ringStretch(0)).toEqual({ scaleX: 1, scaleY: 1, rotate: 0 });
    const full = ringStretch(1);
    expect(full.scaleY).toBeGreaterThan(1);
    expect(full.scaleX).toBeLessThan(1);
    expect(full.rotate).toBe(270);
  });
});
