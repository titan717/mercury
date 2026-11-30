import { describe, expect, it } from "vitest";
import type { Dock } from "@shared";
import { railOrder, roleTone } from "./dockLogic";

describe("dock logic", () => {
  it("maps roles to tones", () => {
    expect(roleTone("owner")).toBe("owner");
    expect(roleTone("admin")).toBe("admin");
    expect(roleTone("member")).toBe("member");
    expect(roleTone(null)).toBe("member");
  });
  it("orders the rail by membership and skips unloaded or duplicate ids", () => {
    const a = { id: "a", name: "A" } as Dock;
    const b = { id: "b", name: "B" } as Dock;
    expect(railOrder(["b", "x", "a", "b"], { a, b }).map((d) => d.id)).toEqual(["b", "a"]);
  });
});
