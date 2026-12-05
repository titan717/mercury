/**
 * WebSocket protocol (mock mode).
 *
 * The real client talks to api.secrets at `${API_URL}/v1/ws` and authenticates with a first
 * `{ t: "auth", token }` frame (see config.wsUrl). In mock mode
 * the same `Realtime` surface is backed by this in-memory bus: identical client
 * frames in, identical server frames out, so the rest of the app needs no
 * conditionals.
 */
import type { ClientFrame, ServerFrame } from "@shared";
import { USE_MOCKS, wsUrl } from "../config";
import { createMockSocket, type MockSocket } from "../api/mock/socket";

export type WsStatus = "idle" | "connecting" | "online" | "offline";

type Handler = (f: ServerFrame) => void;
type StatusHandler = (s: WsStatus) => void;

/**
 * Resilient WebSocket client: exponential backoff with jitter, ping/pong,
 * idle watchdog, immediate reconnect on network/visibility changes.
 * With VITE_USE_MOCKS=true it connects to the local mock bus instead.
 */
export class Realtime {
  private ws: WebSocket | MockSocket | null = null;
  private token: string | null = null;
  private attempt = 0;
  private retryTimer: number | undefined;
  private watchdog: number | undefined;
  private lastFrameAt = 0;
  private handlers = new Set<Handler>();
  private statusHandlers = new Set<StatusHandler>();
  private onOpenHooks = new Set<() => void>();
  /** Called when the server rejects our token (close code 4001). */
  onAuthFailed: () => void = () => {};
  status: WsStatus = "idle";

  constructor() {
    window.addEventListener("online", () => this.kick());
    window.addEventListener("offline", () => this.closeSocket());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") this.kick();
    });
  }

  on(h: Handler) {
    this.handlers.add(h);
    return () => this.handlers.delete(h);
  }
  onStatus(h: StatusHandler) {
    this.statusHandlers.add(h);
    return () => this.statusHandlers.delete(h);
  }
  onOpen(h: () => void) {
    this.onOpenHooks.add(h);
    return () => this.onOpenHooks.delete(h);
  }

  private setStatus(s: WsStatus) {
    if (this.status === s) return;
    this.status = s;
    this.statusHandlers.forEach((h) => h(s));
  }

  /** Open and authenticated: the server answered the auth frame with `ready`. */
  get isOpen() {
    return this.authed && this.ws?.readyState === WebSocket.OPEN;
  }

  private authed = false;

  /** `ready` arrived: the connection is usable, so resume (sync) and flush queued sends. */
  private onReady() {
    this.authed = true;
    this.attempt = 0;
    this.setStatus("online");
    this.onOpenHooks.forEach((h) => h());
  }

  start(token: string) {
    // A refreshed access token does not need a new socket: auth is checked once per connection.
    if (this.token && this.ws && this.ws.readyState <= WebSocket.OPEN) {
      this.token = token;
      return;
    }
    this.stop();
    this.token = token;
    this.connect();
  }

  stop() {
    this.token = null;
    clearTimeout(this.retryTimer);
    clearInterval(this.watchdog);
    this.closeSocket();
    this.setStatus("idle");
  }

  private closeSocket() {
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    ws.onclose = null;
    ws.onmessage = null;
    ws.onopen = null;
    ws.close();
  }

  /** Reconnect now if we're waiting on backoff. */
  kick() {
    if (!this.token) return;
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) return;
    clearTimeout(this.retryTimer);
    this.attempt = 0;
    this.connect();
  }

  private connect() {
    if (!this.token) return;
    this.setStatus("connecting");

    if (USE_MOCKS) {
      // The mock bus is local, synchronous and never drops: no retry loop needed.
      const ws = createMockSocket();
      this.ws = ws;
      this.authed = false;
      ws.onopen = () => {
        this.lastFrameAt = Date.now();
        if (this.token) ws.send(JSON.stringify({ t: "auth", token: this.token }));
      };
      ws.onmessage = (ev) => this.receive(ev.data as string);
      ws.onclose = () => {
        if (this.ws === ws) this.ws = null;
        this.authed = false;
        this.setStatus("idle");
      };
      return;
    }

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl());
    } catch {
      this.scheduleRetry();
      return;
    }
    this.ws = ws;
    this.authed = false;
    ws.onopen = () => {
      this.lastFrameAt = Date.now();
      // First frame authenticates the socket; nothing else is sent until `ready` comes back.
      if (this.token) ws.send(JSON.stringify({ t: "auth", token: this.token }));
      clearInterval(this.watchdog);
      // Server pings every 25s; if we hear nothing for 65s, assume a dead socket.
      this.watchdog = window.setInterval(() => {
        if (Date.now() - this.lastFrameAt > 65_000) ws.close();
      }, 10_000);
    };
    ws.onmessage = (ev) => {
      this.lastFrameAt = Date.now();
      this.receive(ev.data as string);
    };
    ws.onclose = (ev) => {
      clearInterval(this.watchdog);
      if (this.ws === ws) this.ws = null;
      this.authed = false;
      if (ev.code === 4001) {
        this.token = null;
        this.setStatus("idle");
        this.onAuthFailed();
        return;
      }
      if (this.token) this.scheduleRetry();
    };
    ws.onerror = () => {
      /* onclose follows */
    };
  }

  private receive(raw: string) {
    let f: ServerFrame;
    try {
      f = JSON.parse(raw) as ServerFrame;
    } catch {
      return;
    }
    if (f.t === "ping") {
      this.send({ t: "pong" });
      return;
    }
    if (f.t === "ready") this.onReady();
    this.handlers.forEach((h) => h(f));
  }

  private scheduleRetry() {
    this.setStatus("offline");
    const base = Math.min(15_000, 500 * 2 ** this.attempt);
    const delay = base / 2 + Math.random() * (base / 2);
    this.attempt++;
    clearTimeout(this.retryTimer);
    this.retryTimer = window.setTimeout(() => this.connect(), delay);
  }

  send(frame: ClientFrame): boolean {
    if (!this.isOpen || !this.ws) return false;
    try {
      this.ws.send(JSON.stringify(frame));
      return true;
    } catch {
      return false;
    }
  }
}

export const realtime = new Realtime();