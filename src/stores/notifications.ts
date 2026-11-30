/**
 * In-app notifications: the feed behind /notifications, the tab badge, and live
 * `{ t: "notification" }` frames. In real mode a 404 from the endpoints means the
 * backend hasn't shipped them yet: we show an empty list with a quiet note, never crash.
 */
import { useEffect } from "react";
import { create } from "zustand";
import type { NotificationItem, ServerFrame } from "@shared";
import { apiRaw } from "../lib/api";
import { HttpError } from "../lib/httpError";
import { haptic } from "../lib/haptics";
import { alertLevel } from "../lib/notifications";
import { onFrame, useChat } from "./chat";
import { useSession } from "./session";
import { useSettings } from "./settings";

export const PAGE_SIZE = 30;
const GLOW_MS = 2600;

interface NotificationsState {
  items: NotificationItem[];
  loaded: boolean;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  /** True when the backend answered 404: the feature isn't deployed there yet. */
  unavailable: boolean;
  error: string | null;
  /** Server-side unread total (may exceed what's loaded). */
  unread: number;
  /** Unread mentions; the only number shown on the tab badge. */
  mentions: number;
  /** Set while the ember glow band is showing for a loud (call / mention) arrival. */
  glow: { id: string; kind: NotificationItem["kind"] } | null;
  load: () => Promise<void>;
  loadMore: () => Promise<void>;
  refreshCount: () => Promise<void>;
  markRead: (ids?: string[]) => Promise<void>;
  remove: (id: string) => Promise<void>;
  receive: (n: NotificationItem, now?: Date) => void;
  reset: () => void;
}

const is404 = (e: unknown) => e instanceof HttpError && e.status === 404;
const countMentions = (items: NotificationItem[]) => items.filter((n) => n.kind === "mention" && !n.read_at).length;

let glowTimer: ReturnType<typeof setTimeout> | undefined;

const INITIAL = {
  items: [] as NotificationItem[],
  loaded: false,
  loading: false,
  loadingMore: false,
  hasMore: false,
  unavailable: false,
  error: null as string | null,
  unread: 0,
  mentions: 0,
  glow: null as NotificationsState["glow"],
};

export const useNotifications = create<NotificationsState>((set, get) => ({
  ...INITIAL,

  load: async () => {
    if (get().loading) return;
    set({ loading: true, error: null });
    try {
      const list = await apiRaw<NotificationItem[]>("GET /v1/notifications", { query: { limit: PAGE_SIZE } });
      const items = Array.isArray(list) ? list : [];
      set({ items, loaded: true, unavailable: false, hasMore: items.length >= PAGE_SIZE });
      void get().refreshCount();
    } catch (e) {
      if (is404(e)) set({ items: [], loaded: true, unavailable: true, hasMore: false, unread: 0, mentions: 0 });
      else set({ loaded: true, error: e instanceof Error ? e.message : "Couldn’t load notifications" });
    } finally {
      set({ loading: false });
    }
  },

  loadMore: async () => {
    const { items, hasMore, loadingMore } = get();
    if (!hasMore || loadingMore || !items.length) return;
    set({ loadingMore: true });
    try {
      const list = await apiRaw<NotificationItem[]>("GET /v1/notifications", { query: { before: items[items.length - 1].id, limit: PAGE_SIZE } });
      const seen = new Set(get().items.map((n) => n.id));
      set({ items: [...get().items, ...list.filter((n) => !seen.has(n.id))], hasMore: list.length >= PAGE_SIZE });
    } catch {
      set({ hasMore: false });
    } finally {
      set({ loadingMore: false });
    }
  },

  refreshCount: async () => {
    try {
      const r = await apiRaw<{ count: number; mentions?: number }>("GET /v1/notifications/unread-count");
      set({ unread: r.count ?? 0, mentions: r.mentions ?? countMentions(get().items) });
    } catch (e) {
      if (is404(e)) set({ unread: 0, mentions: 0, unavailable: true });
    }
  },

  markRead: async (ids) => {
    const now = new Date().toISOString();
    const target = ids ? new Set(ids) : null;
    const before = get().items;
    const items = before.map((n) => (!n.read_at && (!target || target.has(n.id)) ? { ...n, read_at: now } : n));
    const changed = before.filter((n, i) => n !== items[i]).length;
    set({ items, unread: target ? Math.max(0, get().unread - changed) : 0, mentions: target ? countMentions(items) : 0 });
    try {
      await apiRaw("POST /v1/notifications/read", { body: ids ? { ids } : {} });
    } catch (e) {
      if (!is404(e)) set({ items: before, unread: get().unread + changed, mentions: countMentions(before) });
    }
  },

  remove: async (id) => {
    const before = get().items;
    const gone = before.find((n) => n.id === id);
    const items = before.filter((n) => n.id !== id);
    const wasUnread = gone && !gone.read_at;
    set({ items, unread: wasUnread ? Math.max(0, get().unread - 1) : get().unread, mentions: countMentions(items) });
    try {
      await apiRaw("DELETE /v1/notifications/:id", { params: { id } });
    } catch (e) {
      if (!is404(e)) set({ items: before, unread: wasUnread ? get().unread + 1 : get().unread, mentions: countMentions(before) });
    }
  },

  receive: (n, now = new Date()) => {
    if (get().items.some((x) => x.id === n.id)) return;
    // Already looking at that chat: file it as read, no badge, no alert.
    if (!n.read_at && n.kind === "message" && n.conversation_id && n.conversation_id === useChat.getState().activeId) {
      set({ items: [{ ...n, read_at: now.toISOString() }, ...get().items] });
      void apiRaw("POST /v1/notifications/read", { body: { ids: [n.id] } }).catch(() => undefined);
      return;
    }
    const unreadBump = n.read_at ? 0 : 1;
    set({
      items: [n, ...get().items],
      unread: get().unread + unreadBump,
      mentions: get().mentions + (n.kind === "mention" && unreadBump ? 1 : 0),
    });
    const level = alertLevel(n, now, useSettings.getState().quietHours);
    if (level !== "loud") return;
    haptic(14);
    clearTimeout(glowTimer);
    set({ glow: { id: n.id, kind: n.kind } });
    glowTimer = setTimeout(() => set({ glow: null }), GLOW_MS);
  },

  reset: () => {
    clearTimeout(glowTimer);
    set({ ...INITIAL });
  },
}));

/** Route a server frame into the store. Exported for tests. */
export function handleNotificationFrame(f: ServerFrame) {
  if (f.t === "notification" && f.notification?.id) useNotifications.getState().receive(f.notification);
}

onFrame(handleNotificationFrame);

// A different (or no) account must never see the previous feed.
useSession.subscribe((s, prev) => {
  if (s.token !== prev.token) useNotifications.getState().reset();
});

/**
 * Badge data for the shell: `unread` drives the small dot, `mentions` is the only number shown.
 * Fetches the unread count once on mount; live frames keep it fresh afterwards.
 */
export function useUnreadNotifications(): { unread: number; mentions: number } {
  const unread = useNotifications((s) => s.unread);
  const mentions = useNotifications((s) => s.mentions);
  useEffect(() => {
    void useNotifications.getState().refreshCount();
  }, []);
  return { unread, mentions };
}

/** Same data, shaped for the shell badge: dot when `count` > 0, number only for `mentions`. */
export function useNotificationUnread(): { count: number; mentions: number } {
  const { unread, mentions } = useUnreadNotifications();
  return { count: unread, mentions };
}
