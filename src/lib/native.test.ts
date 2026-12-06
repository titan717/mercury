import { describe, expect, it } from "vitest";
import { compareVersions, parseNotes } from "./native";

describe("native updates", () => {
  it("compares release versions numerically", () => {
    expect(compareVersions("2026.12.10", "2026.12.9")).toBeGreaterThan(0);
    expect(compareVersions("v2026.12.3", "2026.12.3")).toBe(0);
    expect(compareVersions("2026.11.40", "2026.12.1")).toBeLessThan(0);
  });
  it("turns release notes into safe text blocks", () => {
    const blocks = parseNotes("## New\n- **Calls** ring faster <img src=x onerror=alert(1)>\n- See [docs](https://x)\n\n**Full Changelog**: x");
    expect(blocks).toEqual([
      { kind: "h", text: "New" },
      { kind: "li", text: "Calls ring faster" },
      { kind: "li", text: "See docs" },
    ]);
  });
});
