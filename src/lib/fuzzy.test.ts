import { describe, expect, it } from "vitest";
import { fuzzyRank, fuzzyScore } from "./fuzzy";

describe("fuzzyScore", () => {
  it("rejects out-of-order characters", () => {
    expect(fuzzyScore("yam", "Maya")).toBe(-1);
  });
  it("ranks exact > prefix > word start > substring > subsequence", () => {
    const exact = fuzzyScore("maya", "maya");
    const prefix = fuzzyScore("may", "Maya Chen");
    const word = fuzzyScore("chen", "Maya Chen");
    const sub = fuzzyScore("aya", "Maya Chen");
    const seq = fuzzyScore("mch", "Maya Chen");
    expect(exact).toBeGreaterThan(prefix);
    expect(prefix).toBeGreaterThan(word);
    expect(word).toBeGreaterThan(sub);
    expect(sub).toBeGreaterThan(seq);
    expect(seq).toBeGreaterThan(0);
  });
});

describe("fuzzyRank", () => {
  const items = [
    { id: "1", label: "Design crew" },
    { id: "2", label: "Maya Chen", keywords: ["maya"] },
    { id: "3", label: "Toggle theme", keywords: ["dark", "light"] },
  ];
  it("keeps order for an empty query", () => {
    expect(fuzzyRank(items, "  ").map((i) => i.id)).toEqual(["1", "2", "3"]);
  });
  it("matches keywords and drops misses", () => {
    expect(fuzzyRank(items, "dark").map((i) => i.id)).toEqual(["3"]);
    expect(fuzzyRank(items, "zzz")).toEqual([]);
  });
  it("puts the best match first", () => {
    expect(fuzzyRank(items, "ma")[0].id).toBe("2");
  });
});
