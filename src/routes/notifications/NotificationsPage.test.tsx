import { beforeEach, describe, expect, it } from "vitest";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { NotificationsPage } from "./NotificationsPage";
import { renderAt, resetSettings, signInDemo } from "../../test/utils";
import { useNotifications } from "../../stores/notifications";
import { getDB } from "../../api/mock/db";

describe("Notification center", () => {
  beforeEach(() => {
    signInDemo();
    resetSettings({ reduceMotion: true });
    useNotifications.getState().reset();
  });

  it("groups the feed into Today / Yesterday / Earlier", async () => {
    renderAt(<NotificationsPage />, "/notifications");
    await screen.findByRole("heading", { name: "Today" });
    const labels = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(labels).toEqual(["Today", "Yesterday", "Earlier"]);
    expect(screen.getAllByTestId("notif-row")).toHaveLength(getDB().notifications.length);
    expect(screen.getAllByTestId("unread-dot")).toHaveLength(getDB().notifications.filter((n) => !n.read_at).length);
  });

  it("filters by tab and shows the mascot empty state", async () => {
    renderAt(<NotificationsPage />, "/notifications");
    await screen.findByRole("heading", { name: "Today" });
    fireEvent.click(screen.getByRole("tab", { name: /Mentions/ }));
    expect(screen.getAllByTestId("notif-row")).toHaveLength(getDB().notifications.filter((n) => n.kind === "mention").length);
    fireEvent.click(screen.getByRole("tab", { name: "Calls" }));
    for (const r of screen.getAllByTestId("notif-row")) expect(r.textContent).toMatch(/call/i);
    fireEvent.click(screen.getByRole("tab", { name: "Docks" }));
    expect(screen.getAllByTestId("notif-row")).toHaveLength(getDB().notifications.filter((n) => n.dock_id).length);

    act(() => useNotifications.setState({ items: useNotifications.getState().items.filter((n) => n.kind !== "call") }));
    fireEvent.click(screen.getByRole("tab", { name: "Calls" }));
    expect(screen.getByRole("heading", { name: "No calls" })).toBeInTheDocument();
  });

  it("marks read and deletes from the hover actions, and marks all read", async () => {
    renderAt(<NotificationsPage />, "/notifications");
    await screen.findByRole("heading", { name: "Today" });
    const before = screen.getAllByTestId("unread-dot").length;
    const row = screen.getAllByTestId("notif-row")[0];
    fireEvent.click(within(row).getByRole("button", { name: "Mark read" }));
    await waitFor(() => expect(screen.getAllByTestId("unread-dot")).toHaveLength(before - 1));
    const count = screen.getAllByTestId("notif-row").length;
    fireEvent.click(within(screen.getAllByTestId("notif-row")[0]).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.getAllByTestId("notif-row")).toHaveLength(count - 1));
    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    await waitFor(() => expect(screen.queryAllByTestId("unread-dot")).toHaveLength(0));
  });

  it("opens an inline reply for message notifications", async () => {
    renderAt(<NotificationsPage />, "/notifications");
    await screen.findByRole("heading", { name: "Today" });
    const replies = screen.getAllByRole("button", { name: "Reply" });
    expect(replies.length).toBeGreaterThan(0);
    fireEvent.click(replies[0]);
    const input = screen.getByRole("textbox", { name: /Reply to/ });
    fireEvent.change(input, { target: { value: "On my way" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(screen.queryByRole("textbox", { name: /Reply to/ })).toBeNull());
  });

  it("shows a skeleton while loading", async () => {
    renderAt(<NotificationsPage />, "/notifications");
    expect(screen.getByTestId("notif-skeleton")).toBeInTheDocument();
    await screen.findByRole("heading", { name: "Today" });
  });
});
