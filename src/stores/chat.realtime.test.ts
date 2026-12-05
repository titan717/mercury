import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MessageView } from "@shared";

vi.mock("../config", async (orig) => ({ ...(await orig<typeof import("../config")>()), USE_MOCKS: false }));

class FakeWS {
  static OPEN = 1;
  static all: FakeWS[] = [];
  readyState = 0;
  sent: { t: string; [k: string]: unknown }[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    FakeWS.all.push(this);
  }
  send(s: string) {
    this.sent.push(JSON.parse(s));
  }
  close() {
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  frame(f: unknown) {
    this.onmessage?.({ data: JSON.stringify(f) });
  }
}
const ws = () => FakeWS.all[FakeWS.all.length - 1];

const msg = (over: Partial<MessageView>): MessageView =>
  ({
    id: "m1",
    conversation_id: "c1",
    sender_id: "u1",
    client_msg_id: "cm1",
    ciphertext: btoa(JSON.stringify({ kind: "text", text: "hi" })),
    nonce: null,
    created_at: "2026-11-30T10:00:00.000Z",
    edited_at: null,
    deleted: false,
    reactions: [],
    ...over,
  }) as MessageView;

describe("chat store over the real socket", () => {
  beforeEach(() => {
    FakeWS.all = [];
    vi.stubGlobal("WebSocket", FakeWS);
    // REST is unreachable: queued messages must wait for the socket.
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends sync {since} on connect, flushes the offline queue, clears on ack and dedupes on client_msg_id", async () => {
    const { useSession } = await import("./session");
    const { useChat, startChat, stopChat } = await import("./chat");
    useSession.setState({ token: "t", user: { id: "u1", username: "ava", display_name: "Ava" } as never, ready: true });
    localStorage.setItem("secrets.lastSync.u1", "2026-11-30T09:00:00.000Z");
    localStorage.setItem(
      "secrets.outbox.u1",
      JSON.stringify({ cm1: { client_msg_id: "cm1", conversation_id: "c1", ciphertext: "x", nonce: null, created_at: "2026-11-30T09:59:00.000Z", status: "sending", attempts: 1 } }),
    );
    startChat();
    expect(useChat.getState().pending.cm1.status).toBe("queued");

    // Typing a message while offline queues it too.
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    useChat.getState().send("c1", { text: "later" });
    expect(Object.keys(useChat.getState().pending)).toHaveLength(2);
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });

    useChat.setState({ messages: { c1: [] } });
    ws().open();
    // Auth goes first; resume and the outbox wait for `ready`.
    expect(ws().sent).toEqual([{ t: "auth", token: "t" }]);
    ws().frame({ t: "ready", user_id: "u1" });
    const [auth, sync, ...rest] = ws().sent;
    expect(auth).toEqual({ t: "auth", token: "t" });
    expect(sync).toEqual({ t: "sync", since: "2026-11-30T09:00:00.000Z" });
    expect(rest.map((f) => f.t)).toEqual(["msg.send", "msg.send"]);
    expect(rest[0].client_msg_id).toBe("cm1");

    ws().frame({ t: "msg.ack", client_msg_id: "cm1", message: msg({}) });
    expect(useChat.getState().pending.cm1).toBeUndefined();
    // The same message arriving again (sync.batch, or msg.new with a new id) doesn't duplicate.
    ws().frame({ t: "sync.batch", messages: [msg({})] });
    ws().frame({ t: "msg.new", message: msg({ id: "m1-copy" }) });
    expect(useChat.getState().messages.c1).toHaveLength(1);
    expect(localStorage.getItem("secrets.lastSync.u1")).toBe("2026-11-30T10:00:00.000Z");
    stopChat();
  });
});
