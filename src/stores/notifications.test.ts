import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NotificationItem, ServerFrame } from "@shared";
import { handleNotificationFrame, useNotifications } from "./notifications";
import { useChat } from "./chat";
import { useSettings } from "./settings";
import { resetSettings, signInDemo } from "../test/utils";
import { getDB } from "../api/mock/db";

const n = (p: Partial<NotificationItem>): NotificationItem => ({
  id: "x1",
  kind: "message",
  title: "Noah",
  body: "hi",
  actor: null,
  conversation_id: "c_noah",
  dock_id: null,
  read_at: null,
  created_at: new Date().toISOString(),
  ...p,
});
const frame = (notification: NotificationItem): ServerFrame => ({ t: "notification", notification });

describe("notification frames", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 30, 12, 0));
    signInDemo();
    resetSettings();
    useNotifications.getState().reset();
    useChat.setState({ activeId: null });
  });
  afterEach(() => vi.useRealTimers());

  it("adds a live notification once and bumps the badge", () => {
    handleNotificationFrame(frame(n({ id: "a" })));
    handleNotificationFrame(frame(n({ id: "a" })));
    const s = useNotifications.getState();
    expect(s.items.map((x) => x.id)).toEqual(["a"]);
    expect(s.unread).toBe(1);
    expect(s.mentions).toBe(0);
    expect(s.glow).toBeNull();
  });

  it("ignores unrelated frames", () => {
    handleNotificationFrame({ t: "ping" });
    expect(useNotifications.getState().items).toHaveLength(0);
  });

  it("mentions count and glow; the glow fades on its own", () => {
    handleNotificationFrame(frame(n({ id: "m", kind: "mention" })));
    expect(useNotifications.getState().mentions).toBe(1);
    expect(useNotifications.getState().glow?.id).toBe("m");
    vi.advanceTimersByTime(3000);
    expect(useNotifications.getState().glow).toBeNull();
  });

  it("quiet hours mute mentions but let calls through", () => {
    useSettings.setState({ quietHours: { enabled: true, from: "11:00", to: "13:00" } });
    handleNotificationFrame(frame(n({ id: "m", kind: "mention" })));
    expect(useNotifications.getState().glow).toBeNull();
    expect(useNotifications.getState().mentions).toBe(1);
    handleNotificationFrame(frame(n({ id: "c", kind: "call" })));
    expect(useNotifications.getState().glow?.id).toBe("c");
  });

  it("files messages for the open chat as read", () => {
    useChat.setState({ activeId: "c_noah" });
    handleNotificationFrame(frame(n({ id: "r" })));
    const s = useNotifications.getState();
    expect(s.items[0].read_at).not.toBeNull();
    expect(s.unread).toBe(0);
  });
});

describe("notification store against the mock API", () => {
  beforeEach(() => {
    signInDemo();
    useNotifications.getState().reset();
  });

  it("loads the seeded feed and unread counts", async () => {
    await useNotifications.getState().load();
    await useNotifications.getState().refreshCount();
    const s = useNotifications.getState();
    const db = getDB();
    expect(s.items.length).toBe(db.notifications.length);
    expect(s.unread).toBe(db.notifications.filter((x) => !x.read_at).length);
    expect(s.mentions).toBe(db.notifications.filter((x) => !x.read_at && x.kind === "mention").length);
  });

  it("marks read and deletes on the server", async () => {
    await useNotifications.getState().load();
    const first = useNotifications.getState().items.find((x) => !x.read_at)!;
    await useNotifications.getState().markRead([first.id]);
    expect(getDB().notifications.find((x) => x.id === first.id)?.read_at).toBeTruthy();
    await useNotifications.getState().remove(first.id);
    expect(getDB().notifications.some((x) => x.id === first.id)).toBe(false);
    await useNotifications.getState().markRead();
    expect(useNotifications.getState().unread).toBe(0);
    expect(getDB().notifications.every((x) => x.read_at)).toBe(true);
  });
});
