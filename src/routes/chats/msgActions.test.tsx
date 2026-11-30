import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createDoubleTap, messageToTask, swipeOffset, tickProgress, TASK_TITLE_MAX } from "./msgActions";
import { ReactionPicker } from "./ReactionPicker";
import { Bubble, type DisplayMsg, LIKE_EMOJI } from "./Bubble";
import { QUICK_REACTIONS } from "./emoji";
import { resetSettings } from "../../test/utils";

describe("messageToTask", () => {
  it("uses the first non-empty line as the title and keeps the full text in notes", () => {
    const t = messageToTask({ text: "\n  Buy milk  \nand eggs" }, "Ava");
    expect(t?.title).toBe("Buy milk");
    expect(t?.notes).toContain("and eggs");
    expect(t?.notes).toContain("From Ava in chat");
  });
  it("clips long titles with an ellipsis", () => {
    const t = messageToTask({ text: "x".repeat(300) })!;
    expect(t.title.length).toBe(TASK_TITLE_MAX);
    expect(t.title.endsWith("…")).toBe(true);
  });
  it("handles photo-only messages and empty bodies", () => {
    const att = { id: "a", url: "/x", mime: "image/png" } as never;
    expect(messageToTask({ attachments: [att] })?.title).toBe("Follow up on photo");
    expect(messageToTask({ attachments: [att, att] })?.title).toBe("Follow up on 2 photos");
    expect(messageToTask({ text: "  " })).toBeNull();
  });
});

describe("gesture helpers", () => {
  it("detects a double tap inside the window and slop", () => {
    const d = createDoubleTap(280, 24);
    expect(d(0, 10, 10)).toBe(false);
    expect(d(200, 14, 12)).toBe(true);
    expect(d(300, 14, 12)).toBe(false); // third tap starts over
    expect(d(700, 14, 12)).toBe(false); // too slow
    expect(d(800, 80, 80)).toBe(false); // too far
  });
  it("rubber-bands the swipe past the trigger", () => {
    expect(swipeOffset(-10)).toBe(0);
    expect(swipeOffset(40)).toBe(40);
    expect(swipeOffset(76)).toBeCloseTo(63);
    expect(swipeOffset(500)).toBe(88);
  });
  it("maps delivery status to ring fill", () => {
    expect(tickProgress("queued")).toBe(0);
    expect(tickProgress("sent")).toBe(0.5);
    expect(tickProgress("read")).toBe(1);
  });
});

describe("ReactionPicker", () => {
  beforeEach(() => resetSettings());
  it("renders every option with a 30ms stagger index and picks", () => {
    const onPick = vi.fn();
    render(<ReactionPicker onPick={onPick} mine={["🔥"]} />);
    const items = screen.getAllByRole("menuitem");
    expect(items).toHaveLength(QUICK_REACTIONS.length);
    items.forEach((el, i) => expect(el.dataset.stagger).toBe(String(i)));
    expect(screen.getByLabelText("React 🔥")).toHaveClass("is-mine");
    fireEvent.click(items[1]);
    expect(onPick).toHaveBeenCalledWith(QUICK_REACTIONS[1]);
  });
});

const msg = (over: Partial<DisplayMsg> = {}): DisplayMsg => ({
  key: "k1", id: "m1", client_msg_id: "c1", sender_id: "u2", created_at: new Date().toISOString(),
  body: { text: "Ship the build friday" }, reactions: [], status: "sent", mine: false, edited: false, deleted: false, pinned: false, ...over,
});
const noop = () => {};
const props = (m: DisplayMsg, over = {}) => ({
  m, showName: false, showAvatar: false, groupStart: true, groupEnd: true, myId: "me",
  onReply: noop, onReact: vi.fn(), onOpenImage: noop, onEdit: noop, onDelete: noop, onPin: noop, onRetry: noop, onDiscard: noop, onJump: noop,
  onMakeTask: vi.fn(), canModerate: false, ...over,
});

describe("Bubble actions", () => {
  beforeEach(() => resetSettings());
  it("offers Make task on any confirmed message", () => {
    const p = props(msg());
    render(<Bubble {...p} />);
    fireEvent.click(screen.getByLabelText("Make task"));
    expect(p.onMakeTask).toHaveBeenCalledWith(p.m);
  });
  it("double-tap likes once", () => {
    const p = props(msg());
    const { container } = render(<Bubble {...p} />);
    const b = container.querySelector(".bubble")!;
    fireEvent.click(b, { clientX: 5, clientY: 5 });
    fireEvent.click(b, { clientX: 6, clientY: 5 });
    expect(p.onReact).toHaveBeenCalledWith(p.m, LIKE_EMOJI);
  });
  it("opens the reaction picker from the toolbar", async () => {
    const p = props(msg());
    render(<Bubble {...p} />);
    fireEvent.click(screen.getByLabelText("React"));
    await waitFor(() => expect(screen.getByRole("menu", { name: "Reactions" })).toBeInTheDocument());
    fireEvent.click(screen.getAllByRole("menuitem")[0]);
    expect(p.onReact).toHaveBeenCalledWith(p.m, QUICK_REACTIONS[0]);
  });
  it("shows the read ring for read outgoing messages", () => {
    render(<Bubble {...props(msg({ mine: true, sender_id: "me", status: "read" }))} />);
    expect(screen.getByRole("img", { name: "Read" })).toHaveClass("is-read");
  });
});
