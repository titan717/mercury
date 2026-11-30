import { describe, expect, it } from "vitest";
import { barFill, dragFeel, ringLayoutId, shouldDismiss, step } from "./viewerLogic";

describe("moments viewer logic", () => {
  const lengths = [2, 1, 3];
  it("steps forward within and across groups, then closes", () => {
    expect(step({ gi: 0, mi: 0 }, lengths, 1)).toEqual({ gi: 0, mi: 1 });
    expect(step({ gi: 0, mi: 1 }, lengths, 1)).toEqual({ gi: 1, mi: 0 });
    expect(step({ gi: 2, mi: 2 }, lengths, 1)).toBe("close");
  });
  it("steps back to the previous group's last moment and stays at the start", () => {
    expect(step({ gi: 2, mi: 0 }, lengths, -1)).toEqual({ gi: 1, mi: 0 });
    expect(step({ gi: 1, mi: 0 }, lengths, -1)).toEqual({ gi: 0, mi: 1 });
    expect(step({ gi: 0, mi: 0 }, lengths, -1)).toEqual({ gi: 0, mi: 0 });
  });
  it("fills segmented bars", () => {
    expect([0, 1, 2].map((i) => barFill(i, 1, 0.4))).toEqual([1, 0.4, 0]);
    expect(barFill(0, 0, 1.7)).toBe(1);
  });
  it("dismisses on distance or fling and scales while dragging", () => {
    expect(shouldDismiss(130, 0)).toBe(true);
    expect(shouldDismiss(40, 900)).toBe(true);
    expect(shouldDismiss(60, 200)).toBe(false);
    expect(dragFeel(0)).toEqual({ scale: 1, backdrop: 1 });
    expect(dragFeel(400).scale).toBeCloseTo(0.8);
    expect(dragFeel(-50).scale).toBe(1);
  });
  it("builds stable shared-element ids", () => {
    expect(ringLayoutId("u1")).toBe("moment-ring-u1");
  });
});
