import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ServerFrame } from "@shared";
import { handleCallFrame, useCalls } from "./calls";
import { useSession } from "./session";
import { realtime } from "../lib/realtime";

const sig = (kind: string, extra: Partial<Extract<ServerFrame, { t: "call.signal" }>> = {}): ServerFrame =>
  ({ t: "call.signal", conversation_id: "c1", call_id: "k1", from: "u2", from_device: "d2", kind, media: "voice", data: { peer: "p2" }, ...extra }) as ServerFrame;

describe("call signaling", () => {
  let sent: unknown[];
  beforeEach(() => {
    sent = [];
    vi.spyOn(realtime, "send").mockImplementation((f) => {
      sent.push(f);
      return true;
    });
    useSession.setState({ user: { id: "u1", username: "me", display_name: "Me" } as never });
    useCalls.setState({ active: null, incoming: null, history: [] });
  });
  afterEach(() => vi.restoreAllMocks());

  it("an invite rings and tells the caller we're ringing", async () => {
    await handleCallFrame(sig("invite"));
    expect(useCalls.getState().incoming).toMatchObject({ id: "k1", from_id: "u2", from_peer: "p2", kind: "voice" });
    expect(sent).toContainEqual(expect.objectContaining({ t: "call.signal", kind: "ringing", to: "u2" }));
  });

  it("answers busy while already in another call", async () => {
    useCalls.setState({ active: { id: "other", conversation_id: "c9" } as never });
    await handleCallFrame(sig("invite"));
    expect(useCalls.getState().incoming).toBeNull();
    expect(sent).toContainEqual(expect.objectContaining({ kind: "busy", to: "u2" }));
  });

  it("stops ringing when I answer on another device", async () => {
    await handleCallFrame(sig("invite"));
    await handleCallFrame(sig("accept", { from: "u1" }));
    expect(useCalls.getState().incoming).toBeNull();
  });

  it("records a missed call when the caller hangs up first", async () => {
    await handleCallFrame(sig("invite"));
    await handleCallFrame(sig("hangup"));
    expect(useCalls.getState().incoming).toBeNull();
    expect(useCalls.getState().history[0]).toMatchObject({ id: "k1", outcome: "missed", direction: "in" });
  });

  it("decline sends a decline to the caller and logs it", async () => {
    await handleCallFrame(sig("invite"));
    useCalls.getState().decline();
    expect(sent).toContainEqual(expect.objectContaining({ kind: "decline", to: "u2" }));
    expect(useCalls.getState().history[0]).toMatchObject({ outcome: "missed", reason: "Declined" });
  });

  it("a declined 1:1 call shows the reason before closing", async () => {
    useCalls.setState({ active: { id: "k1", conversation_id: "c1", title: "Ben", kind: "voice", direction: "out", started_at: "", phase: "ringing", connectedAt: null } });
    await handleCallFrame(sig("decline"));
    expect(useCalls.getState().active).toMatchObject({ phase: "ended", reason: "Ben declined" });
  });
});
