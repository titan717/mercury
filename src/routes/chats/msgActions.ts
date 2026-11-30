import type { MessageBody } from "@shared";

/** Max task title length when turning a message into a task. */
export const TASK_TITLE_MAX = 120;

/**
 * Turns a chat message into a task draft: first non-empty line as the title (clipped with an
 * ellipsis), the full text plus who said it as the notes. Photo-only messages get a generic title.
 */
export function messageToTask(body: MessageBody, from?: string): { title: string; notes: string } | null {
  const text = (body.text ?? "").trim();
  const photos = body.attachments?.filter((a) => a.mime.startsWith("image/")).length ?? 0;
  if (!text && !photos) return null;
  const first = text.split(/\r?\n/).find((l) => l.trim())?.trim() ?? "";
  let title = first || (photos === 1 ? "Follow up on photo" : `Follow up on ${photos} photos`);
  if (title.length > TASK_TITLE_MAX) title = title.slice(0, TASK_TITLE_MAX - 1).trimEnd() + "…";
  const who = from ? `From ${from} in chat` : "From chat";
  const notes = text && text !== title ? `${text}\n\n${who}` : who;
  return { title, notes };
}

/**
 * Double-tap detector for touch/mouse taps. Returns true on the second tap inside `ms` and within
 * `slop` px of the first; a third tap starts over.
 */
export function createDoubleTap(ms = 280, slop = 24) {
  let last: { t: number; x: number; y: number } | null = null;
  return (t: number, x: number, y: number): boolean => {
    if (last && t - last.t <= ms && Math.hypot(x - last.x, y - last.y) <= slop) {
      last = null;
      return true;
    }
    last = { t, x, y };
    return false;
  };
}

/** Swipe-to-reply: clamps the drag to [0, max] with rubber-band past `trigger`. */
export function swipeOffset(dx: number, trigger = 56, max = 88): number {
  if (dx <= 0) return 0;
  if (dx <= trigger) return dx;
  return Math.min(max, trigger + (dx - trigger) * 0.35);
}

/** Read-ring fill (0..1) for an outgoing message status. */
export function tickProgress(status: "queued" | "sending" | "failed" | "sent" | "read"): number {
  switch (status) {
    case "queued":
      return 0;
    case "sending":
      return 0.25;
    case "sent":
      return 0.5;
    case "read":
      return 1;
    default:
      return 0;
  }
}
