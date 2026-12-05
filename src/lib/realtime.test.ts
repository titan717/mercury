import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Exercise the real-mode socket path (tests otherwise run with mocks on).
vi.mock("../config", async (orig) => ({ ...(await orig<typeof import("../config")>()), USE_MOCKS: false }));

class FakeWS {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static all: FakeWS[] = [];
  readyState = 0;
  sent: unknown[] = [];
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
  // test helpers
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  frame(f: unknown) {
    this.onmessage?.({ data: JSON.stringify(f) });
  }
  drop(code = 1006) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}

const last = () => FakeWS.all[FakeWS.all.length - 1];

describe("Realtime (real mode)", () => {
  beforeEach(() => {
    FakeWS.all = [];
    vi.stubGlobal("WebSocket", FakeWS);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("connects to /v1/ws?token=, answers ping with pong and reports status", async () => {
    const { Realtime } = await import("./realtime");
    const rt = new Realtime();
    const statuses: string[] = [];
    rt.onStatus((s) => statuses.push(s));
    const opened = vi.fn();
    rt.onOpen(opened);
    rt.start("tok en");
    // No token in the URL: the first frame authenticates.
    expect(last().url).toBe("ws://localhost:8080/v1/ws");
    last().open();
    expect(last().sent).toEqual([{ t: "auth", token: "tok en" }]);
    // Nothing else goes out, and the socket isn't "online", until the server says ready.
    expect(opened).not.toHaveBeenCalled();
    expect(rt.status).toBe("connecting");
    expect(rt.send({ t: "pong" })).toBe(false);
    const got = vi.fn();
    rt.on(got);
    last().frame({ t: "ready", user_id: "u1" });
    expect(got).toHaveBeenCalledWith({ t: "ready", user_id: "u1" });
    expect(opened).toHaveBeenCalledTimes(1);
    expect(rt.status).toBe("online");
    last().frame({ t: "ping" });
    expect(last().sent).toEqual([{ t: "auth", token: "tok en" }, { t: "pong" }]);
    expect(got).toHaveBeenCalledTimes(1);
    expect(statuses).toEqual(["connecting", "online"]);
    rt.stop();
  });

  it("reconnects with backoff after a drop and refuses to send while down", async () => {
    const { Realtime } = await import("./realtime");
    const rt = new Realtime();
    rt.start("t");
    last().open();
    last().frame({ t: "ready", user_id: "u1" });
    last().drop();
    expect(rt.status).toBe("offline");
    expect(rt.send({ t: "pong" })).toBe(false);
    expect(FakeWS.all).toHaveLength(1);
    vi.advanceTimersByTime(600); // first retry is within 250-500ms
    expect(FakeWS.all).toHaveLength(2);
    last().drop();
    vi.advanceTimersByTime(300);
    // second retry waits 500-1000ms, so not yet
    expect(FakeWS.all).toHaveLength(2);
    vi.advanceTimersByTime(800);
    expect(FakeWS.all).toHaveLength(3);
    last().open();
    last().frame({ t: "ready", user_id: "u1" });
    expect(rt.status).toBe("online");
    expect(rt.send({ t: "pong" })).toBe(true);
    rt.stop();
  });

  it("stops and reports auth failure on close code 4001", async () => {
    const { Realtime } = await import("./realtime");
    const rt = new Realtime();
    rt.onAuthFailed = vi.fn();
    rt.start("bad");
    last().drop(4001);
    expect(rt.onAuthFailed).toHaveBeenCalled();
    vi.advanceTimersByTime(30_000);
    expect(FakeWS.all).toHaveLength(1);
  });
});
