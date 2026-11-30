import { describe, expect, it } from "vitest";
import type { NotificationItem } from "@shared";
import { alertLevel, canReply, dayGroup, groupNotifications, isQuiet, matchesTab, notifHref, toMinutes } from "./notifications";

const at = (h: number, m = 0) => new Date(2026, 10, 30, h, m);
const qh = (from: string, to: string, enabled = true) => ({ enabled, from, to });

const item = (p: Partial<NotificationItem>): NotificationItem => ({
  id: p.id ?? Math.random().toString(36).slice(2),
  kind: "message",
  title: "t",
  body: "b",
  actor: null,
  conversation_id: null,
  dock_id: null,
  read_at: null,
  created_at: new Date().toISOString(),
  ...p,
});

describe("quiet hours", () => {
  it("parses HH:MM and rejects junk", () => {
    expect(toMinutes("07:30")).toBe(450);
    expect(toMinutes("7:05")).toBe(425);
    expect(toMinutes("24:00")).toBeNull();
    expect(toMinutes("ab")).toBeNull();
  });

  it("is off when disabled, missing, malformed or zero-length", () => {
    expect(isQuiet(at(23), qh("22:00", "07:00", false))).toBe(false);
    expect(isQuiet(at(23), null)).toBe(false);
    expect(isQuiet(at(23), qh("nope", "07:00"))).toBe(false);
    expect(isQuiet(at(23), qh("22:00", "22:00"))).toBe(false);
  });

  it("handles a same-day window (from inclusive, to exclusive)", () => {
    const w = qh("13:00", "15:30");
    expect(isQuiet(at(12, 59), w)).toBe(false);
    expect(isQuiet(at(13, 0), w)).toBe(true);
    expect(isQuiet(at(15, 29), w)).toBe(true);
    expect(isQuiet(at(15, 30), w)).toBe(false);
  });

  it("handles a window crossing midnight", () => {
    const w = qh("22:00", "07:00");
    expect(isQuiet(at(21, 59), w)).toBe(false);
    expect(isQuiet(at(22, 0), w)).toBe(true);
    expect(isQuiet(at(23, 59), w)).toBe(true);
    expect(isQuiet(at(0, 0), w)).toBe(true);
    expect(isQuiet(at(6, 59), w)).toBe(true);
    expect(isQuiet(at(7, 0), w)).toBe(false);
    expect(isQuiet(at(12), w)).toBe(false);
  });

  it("mutes everything except calls; only calls and mentions are loud", () => {
    const night = qh("22:00", "07:00");
    expect(alertLevel({ kind: "mention" }, at(23), night)).toBe("muted");
    expect(alertLevel({ kind: "message" }, at(23), night)).toBe("muted");
    expect(alertLevel({ kind: "call" }, at(23), night)).toBe("loud");
    expect(alertLevel({ kind: "mention" }, at(12), night)).toBe("loud");
    expect(alertLevel({ kind: "reaction" }, at(12), night)).toBe("quiet");
  });
});

describe("tabs and grouping", () => {
  it("filters by tab", () => {
    const m = item({ kind: "mention" });
    const c = item({ kind: "call" });
    const d = item({ kind: "invite", dock_id: "d1" });
    const all = [m, c, d];
    expect(all.filter((n) => matchesTab(n, "all"))).toHaveLength(3);
    expect(all.filter((n) => matchesTab(n, "mentions"))).toEqual([m]);
    expect(all.filter((n) => matchesTab(n, "calls"))).toEqual([c]);
    expect(all.filter((n) => matchesTab(n, "docks"))).toEqual([d]);
  });

  it("groups into Today / Yesterday / Earlier, newest first, dropping empty groups", () => {
    const now = at(10);
    const t1 = item({ id: "t1", created_at: at(9).toISOString() });
    const t2 = item({ id: "t2", created_at: at(0, 1).toISOString() });
    const y = item({ id: "y", created_at: new Date(2026, 10, 29, 23, 59).toISOString() });
    const e = item({ id: "e", created_at: new Date(2026, 10, 28, 23, 59).toISOString() });
    const g = groupNotifications([e, t2, y, t1], now);
    expect(g.map((x) => x.label)).toEqual(["Today", "Yesterday", "Earlier"]);
    expect(g[0].items.map((n) => n.id)).toEqual(["t1", "t2"]);
    expect(groupNotifications([e], now).map((x) => x.label)).toEqual(["Earlier"]);
    expect(dayGroup(y.created_at, now)).toBe("Yesterday");
  });

  it("knows where rows go and which can be answered", () => {
    expect(notifHref(item({ conversation_id: "c1" }))).toBe("/chats/c1");
    expect(notifHref(item({ conversation_id: "ch", dock_id: "d" }))).toBe("/docks/d/ch");
    expect(notifHref(item({}))).toBeNull();
    expect(canReply(item({ kind: "mention", conversation_id: "c" }))).toBe(true);
    expect(canReply(item({ kind: "call", conversation_id: "c" }))).toBe(false);
  });
});
