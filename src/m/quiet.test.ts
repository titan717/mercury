import { describe, expect, it } from "vitest";
import { inQuiet } from "./Settings";
import { personTone } from "./ProfileCard";

describe("quiet hours strip", () => {
  it("wraps past midnight", () => {
    expect(inQuiet(23, "22:00", "08:00")).toBe(true);
    expect(inQuiet(3, "22:00", "08:00")).toBe(true);
    expect(inQuiet(8, "22:00", "08:00")).toBe(false);
    expect(inQuiet(12, "22:00", "08:00")).toBe(false);
  });
  it("handles a daytime range", () => {
    expect(inQuiet(13, "12:30", "14:00")).toBe(true);
    expect(inQuiet(11, "12:30", "14:00")).toBe(false);
  });
});

describe("person tone", () => {
  it("uses the picked colour first", () => {
    expect(personTone({ id: "u_x", accent: "voxel-mint" })).toBe("mint");
  });
  it("is stable without one", () => {
    expect(personTone({ id: "u_maya" })).toBe(personTone({ id: "u_maya", accent: null }));
  });
});
