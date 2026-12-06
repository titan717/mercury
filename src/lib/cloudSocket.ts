/**
 * Realtime over Supabase, shaped like a WebSocket so `Realtime` treats it like any other socket.
 *
 * Used when api.secrets runs serverless (Vercel) and answers `POST /v1/rt/session` with
 * `mode: "supabase"`:
 * - server frames arrive as Supabase Realtime broadcasts on this user's private topic,
 * - client frames go to `POST /v1/rt/frame` and any reply frames come back in the response,
 * - `POST /v1/rt/hello` every 30s keeps presence fresh and returns everyone's presence.
 */
import { RealtimeClient, type RealtimeChannel } from "@supabase/realtime-js";
import { authHeadersFor } from "./authHeaders";
import type { ClientFrame, ServerFrame } from "@shared";
import type { MockSocket } from "../api/mock/socket";
import { API_URL } from "../config";

export interface RtSession {
  mode: "supabase" | "ws";
  url?: string;
  key?: string | null;
  topic?: string;
  device_id?: string;
  hello_every_s?: number;
}

export class RtAuthError extends Error {
  code = 4001;
}

async function post(path: string, token: string, body: unknown = {}, keepalive = false): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { ...authHeadersFor(token), "content-type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
    keepalive,
  });
}

/** Ask the server which transport to use. Older servers without the route mean plain WebSocket. */
export async function fetchRtSession(token: string): Promise<RtSession> {
  const r = await post("/v1/rt/session", token);
  if (r.status === 401) throw new RtAuthError("unauthorized");
  if (r.status === 404) return { mode: "ws" };
  if (!r.ok) throw new Error(`rt session ${r.status}`);
  const s = (await r.json()) as RtSession;
  if (s.mode === "supabase" && !(s.url && s.key && s.topic)) return { mode: "ws" };
  return s;
}

export function createCloudSocket(token: string, s: RtSession): MockSocket {
  let closed = false;
  let greeted = false;
  let helloTimer: number | undefined;
  const client = new RealtimeClient(`${s.url}/realtime/v1`, { params: { apikey: s.key }, heartbeatIntervalMs: 25_000 });
  let channel: RealtimeChannel | null = null;

  const sock: MockSocket = {
    readyState: 0,
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
    send(data: string) {
      if (closed) return;
      let f: ClientFrame;
      try {
        f = JSON.parse(data) as ClientFrame;
      } catch {
        return;
      }
      if (f.t === "pong") return;
      void post("/v1/rt/frame", token, f)
        .then(async (r) => {
          if (r.status === 401) return fail(4001);
          if (!r.ok) {
            const msg = r.status === 429 ? "Slow down a little and try again." : "Couldn't reach the server.";
            const cid = f.t === "msg.send" ? f.client_msg_id : undefined;
            // msg.send stays in the outbox and is retried on reconnect; tell the UI either way.
            return emit({ t: "error", message: msg, ...(cid ? { client_msg_id: cid } : {}) } as ServerFrame);
          }
          const { frames } = (await r.json()) as { frames: ServerFrame[] };
          frames.forEach(emit);
        })
        .catch(() => fail(1006));
    },
    close() {
      if (closed) return;
      void post("/v1/rt/bye", token, {}, true).catch(() => {});
      cleanup();
    },
  };

  function emit(f: ServerFrame) {
    if (!closed) sock.onmessage?.({ data: JSON.stringify(f) });
  }

  function cleanup() {
    closed = true;
    sock.readyState = 3;
    clearInterval(helloTimer);
    window.removeEventListener("pagehide", onHide);
    if (channel) void client.removeChannel(channel).catch(() => {});
    client.disconnect();
  }

  function fail(code: number) {
    if (closed) return;
    cleanup();
    sock.onclose?.({ code });
  }

  async function hello() {
    try {
      const r = await post("/v1/rt/hello", token);
      if (r.status === 401) return fail(4001);
      if (!r.ok) return;
      const { frames } = (await r.json()) as { frames: ServerFrame[] };
      for (const f of frames) {
        // "ready" once per connection; later hellos only refresh presence and keep the watchdog fed.
        if (f.t === "ready") {
          if (greeted) {
            emit({ t: "ping" });
            continue;
          }
          greeted = true;
        }
        emit(f);
      }
    } catch {
      /* next hello tries again; Supabase keeps delivering meanwhile */
    }
  }

  function onHide() {
    void post("/v1/rt/bye", token, {}, true).catch(() => {});
  }

  channel = client.channel(s.topic!, { config: { broadcast: { self: false, ack: false } } });
  channel.on("broadcast", { event: "frame" }, (msg: { payload?: { f?: ServerFrame; x?: string } }) => {
    const p = msg.payload;
    if (!p?.f) return;
    if (p.x && s.device_id && p.x === s.device_id) return;
    emit(p.f);
  });
  channel.subscribe((status) => {
    if (closed) return;
    if (status === "SUBSCRIBED") {
      if (sock.readyState === 1) return;
      sock.readyState = 1;
      sock.onopen?.();
      void hello();
      helloTimer = window.setInterval(() => void hello(), (s.hello_every_s ?? 30) * 1000);
      window.addEventListener("pagehide", onHide);
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
      fail(1006);
    }
  });

  return sock;
}
