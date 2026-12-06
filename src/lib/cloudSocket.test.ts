import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  handler: null as null | ((m: { payload: unknown }) => void),
  status: null as null | ((s: string) => void),
  disconnected: 0,
  url: "",
}));

vi.mock("@supabase/realtime-js", () => ({
  RealtimeClient: class {
    constructor(url: string) {
      h.url = url;
    }
    channel() {
      return {
        on(_t: string, _f: unknown, cb: (m: { payload: unknown }) => void) {
          h.handler = cb;
          return this;
        },
        subscribe(cb: (s: string) => void) {
          h.status = cb;
          return this;
        },
      };
    }
    removeChannel() {
      return Promise.resolve();
    }
    disconnect() {
      h.disconnected++;
    }
  },
}));

const calls: { path: string; body: unknown }[] = [];
function stubFetch(routes: Record<string, (body: unknown) => { status?: number; json?: unknown }>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname;
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ path, body });
      const r = routes[path]?.(body) ?? { status: 404 };
      return new Response(JSON.stringify(r.json ?? {}), { status: r.status ?? 200 });
    }),
  );
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("cloud realtime socket", () => {
  beforeEach(() => {
    calls.length = 0;
    h.handler = h.status = null;
    h.disconnected = 0;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("falls back to a WebSocket when the server has no /v1/rt/session", async () => {
    stubFetch({});
    const { fetchRtSession } = await import("./cloudSocket");
    expect(await fetchRtSession("t")).toEqual({ mode: "ws" });
  });

  it("throws an auth error on 401 so the app signs out", async () => {
    stubFetch({ "/v1/rt/session": () => ({ status: 401 }) });
    const { fetchRtSession, RtAuthError } = await import("./cloudSocket");
    await expect(fetchRtSession("t")).rejects.toBeInstanceOf(RtAuthError);
  });

  it("subscribes, says hello, emits broadcasts, skips its own echo and posts frames", async () => {
    stubFetch({
      "/v1/rt/hello": () => ({ json: { frames: [{ t: "ready", user_id: "u1" }, { t: "presence", user_id: "u2", online: true }] } }),
      "/v1/rt/frame": () => ({ json: { frames: [{ t: "ack", client_msg_id: "c1", id: "m1" }] } }),
    });
    const { createCloudSocket } = await import("./cloudSocket");
    const s = createCloudSocket("tok", { mode: "supabase", url: "https://x.supabase.co", key: "anon", topic: "mx:abc", device_id: "d1" });
    const got: unknown[] = [];
    const opened = vi.fn();
    s.onopen = opened;
    s.onmessage = (e) => got.push(JSON.parse(String(e.data)));
    expect(h.url).toBe("https://x.supabase.co/realtime/v1");

    h.status!("SUBSCRIBED");
    expect(opened).toHaveBeenCalled();
    expect(s.readyState).toBe(1);
    await flush();
    expect(got.map((f) => (f as { t: string }).t)).toEqual(["ready", "presence"]);

    h.handler!({ payload: { f: { t: "typing", conversation_id: "c" }, x: "d1" } });
    h.handler!({ payload: { f: { t: "msg.new", message: { id: "m9" } }, x: "other" } });
    expect(got.length).toBe(3);

    s.send(JSON.stringify({ t: "pong" }));
    s.send(JSON.stringify({ t: "msg.send", client_msg_id: "c1", conversation_id: "c", body: "hi" }));
    await flush();
    expect(calls.filter((c) => c.path === "/v1/rt/frame")).toHaveLength(1);
    expect(got.at(-1)).toMatchObject({ t: "ack", id: "m1" });

    s.close();
    expect(s.readyState).toBe(3);
    expect(h.disconnected).toBe(1);
    expect(calls.some((c) => c.path === "/v1/rt/bye")).toBe(true);
  });

  it("reports a dropped channel as a close so Realtime retries", async () => {
    stubFetch({});
    const { createCloudSocket } = await import("./cloudSocket");
    const s = createCloudSocket("tok", { mode: "supabase", url: "https://x", key: "k", topic: "mx:1" });
    const closed = vi.fn();
    s.onclose = closed;
    h.status!("SUBSCRIBED");
    h.status!("CHANNEL_ERROR");
    expect(closed).toHaveBeenCalledWith({ code: 1006 });
  });
});
