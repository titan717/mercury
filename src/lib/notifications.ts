/**
 * Pure notification helpers: quiet hours, tab filters, day grouping and loudness.
 * No React, no stores, so they are cheap to test.
 */
import type { NotificationItem } from "@shared";
import type { QuietHours } from "../stores/settings";

export type NotifTab = "all" | "mentions" | "calls" | "docks";
export const NOTIF_TABS: { id: NotifTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "mentions", label: "Mentions" },
  { id: "calls", label: "Calls" },
  { id: "docks", label: "Docks" },
];

/** "HH:MM" -> minutes after midnight, or null when malformed. */
export function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/**
 * True when `now` falls inside the quiet hours window. `from` is inclusive, `to` exclusive.
 * Ranges may cross midnight (22:00 -> 07:00). Equal from/to means no window.
 */
export function isQuiet(now: Date, qh: QuietHours | null | undefined): boolean {
  if (!qh?.enabled) return false;
  const from = toMinutes(qh.from);
  const to = toMinutes(qh.to);
  if (from === null || to === null || from === to) return false;
  const t = now.getHours() * 60 + now.getMinutes();
  return from < to ? t >= from && t < to : t >= from || t < to;
}

/** Calls and mentions are the only loud kinds. */
export const isLoudKind = (n: Pick<NotificationItem, "kind">) => n.kind === "call" || n.kind === "mention";

export type Alert = "loud" | "quiet" | "muted";

/** How a live notification should present itself. Quiet hours mute everything except calls. */
export function alertLevel(n: Pick<NotificationItem, "kind">, now: Date, qh: QuietHours | null | undefined): Alert {
  if (isQuiet(now, qh) && n.kind !== "call") return "muted";
  return isLoudKind(n) ? "loud" : "quiet";
}

export function matchesTab(n: NotificationItem, tab: NotifTab): boolean {
  switch (tab) {
    case "mentions":
      return n.kind === "mention";
    case "calls":
      return n.kind === "call";
    case "docks":
      return !!n.dock_id;
    default:
      return true;
  }
}

export type DayGroup = "Today" | "Yesterday" | "Earlier";

function startOfDay(d: Date) {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  return s.getTime();
}

export function dayGroup(iso: string, now: Date): DayGroup {
  const t = new Date(iso).getTime();
  const today = startOfDay(now);
  if (t >= today) return "Today";
  if (t >= today - 86_400_000) return "Yesterday";
  return "Earlier";
}

/** Newest first, bucketed into Today / Yesterday / Earlier (empty buckets dropped). */
export function groupNotifications(items: NotificationItem[], now: Date = new Date()): { label: DayGroup; items: NotificationItem[] }[] {
  const order: DayGroup[] = ["Today", "Yesterday", "Earlier"];
  const buckets: Record<DayGroup, NotificationItem[]> = { Today: [], Yesterday: [], Earlier: [] };
  for (const n of [...items].sort((a, b) => b.created_at.localeCompare(a.created_at))) buckets[dayGroup(n.created_at, now)].push(n);
  return order.filter((l) => buckets[l].length).map((label) => ({ label, items: buckets[label] }));
}

/** Short time for a row: "14:05" today, "Mon" this week, "Mar 3" older. */
export function notifTime(iso: string, now: Date = new Date(), clock24 = true): string {
  const d = new Date(iso);
  const g = dayGroup(iso, now);
  if (g === "Today" || g === "Yesterday") return d.toLocaleTimeString([], { hour: clock24 ? "2-digit" : "numeric", minute: "2-digit", hour12: !clock24 });
  if (now.getTime() - d.getTime() < 6 * 86_400_000) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

/** Message-like notifications can be answered inline. */
export const canReply = (n: NotificationItem) => (n.kind === "message" || n.kind === "mention") && !!n.conversation_id;

/** Where tapping a row goes. */
export function notifHref(n: NotificationItem): string | null {
  if (n.dock_id && n.conversation_id) return `/docks/${n.dock_id}/${n.conversation_id}`;
  if (n.dock_id) return `/docks/${n.dock_id}`;
  if (n.conversation_id) return `/chats/${n.conversation_id}`;
  return null;
}
