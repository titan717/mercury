import { describe, expect, it } from "vitest";
import { stepFill } from "./obLogic";
import { caretPoint, lookOffset, LOOK_MAX } from "../../ui/mascotLook";

describe("onboarding progress ring", () => {
  it("fills from the previous step to this one", () => {
    expect(stepFill(1, 4)).toEqual({ from: 0, to: 0.25 });
    expect(stepFill(4, 4)).toEqual({ from: 0.75, to: 1 });
  });
  it("clamps out-of-range steps and empty totals", () => {
    expect(stepFill(9, 4)).toEqual({ from: 0.75, to: 1 });
    expect(stepFill(-2, 4)).toEqual({ from: 0, to: 0 });
    expect(stepFill(1, 0)).toEqual({ from: 0, to: 0 });
  });
});

describe("mascot eye tracking", () => {
  it("looks toward the target and caps the offset", () => {
    expect(lookOffset({ x: 0, y: 0 }, { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
    expect(lookOffset({ x: 0, y: 0 }, { x: 5000, y: -5000 })).toEqual({ x: LOOK_MAX.x, y: -LOOK_MAX.y });
    expect(lookOffset({ x: 0, y: 0 }, { x: 160, y: 160 }).x).toBeCloseTo(LOOK_MAX.x / 2);
  });
  it("follows the caret along a field, capped at its width", () => {
    const r = { left: 100, top: 200, width: 200, height: 40 };
    expect(caretPoint(r, 0)).toEqual({ x: 100, y: 220 });
    expect(caretPoint(r, 10, 20).x).toBe(210);
    expect(caretPoint(r, 999).x).toBe(300);
  });
});
