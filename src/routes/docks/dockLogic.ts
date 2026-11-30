import type { Dock, DockRole } from "@shared";

/** Colour tone for a member's name: owner = ember, admin = warm gold, member = plain text. Never purple. */
export type RoleTone = "owner" | "admin" | "member";
export function roleTone(role: DockRole | null | undefined): RoleTone {
  return role === "owner" ? "owner" : role === "admin" ? "admin" : "member";
}

/** Rail entries in the order of `mine`, skipping ids whose dock hasn't loaded. */
export function railOrder(mine: string[], docks: Record<string, Dock | undefined>): Dock[] {
  const seen = new Set<string>();
  const out: Dock[] = [];
  for (const id of mine) {
    const d = docks[id];
    if (d && !seen.has(id)) {
      seen.add(id);
      out.push(d);
    }
  }
  return out;
}
