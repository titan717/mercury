import { create } from "zustand";
import type { AuthResult, User } from "@shared";
import { getDeviceId } from "../lib/id";
import { API_URL, USE_MOCKS } from "../config";
import { mockRequest } from "../api/mock/router";
import { markServerDown } from "./server";

/**
 * Session state, auth client v2.
 *
 * The access token lives in memory only. The durable credential is the HttpOnly refresh cookie
 * (`mercury_rt`, Path=/v1/auth), so boot and every 401 call POST /v1/auth/refresh with
 * credentials. Refresh is single-flight: concurrent callers share one request. The demo sandbox
 * answers the same calls from the in-memory mock, so both paths run this code.
 */
interface SessionState {
  token: string | null;
  user: User | null;
  /** Device session id (`did`), used to mark "this device" in Settings > Sessions. */
  sessionId: string | null;
  deviceId: string;
  /** True once the boot refresh finished (avoids redirect flashes). */
  ready: boolean;
  setAuth: (r: AuthResult) => void;
  setUser: (u: User) => void;
  clear: () => void;
  restore: (force?: boolean) => Promise<void>;
}

// Older builds kept a bearer token in localStorage. v2 never persists it.
try {
  localStorage.removeItem("secrets.session");
  localStorage.removeItem("secrets.token");
} catch {
  /* ignore */
}

let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let inflight: Promise<AuthResult | null> | null = null;

/** POST /v1/auth/refresh. Resolves null when there is no valid refresh cookie. Exported for tests. */
export async function callRefresh(f: typeof fetch = fetch, mock = USE_MOCKS): Promise<AuthResult | null> {
  if (mock) {
    try {
      return (await mockRequest("POST", "/v1/auth/refresh", { body: {} })) as AuthResult;
    } catch {
      return null;
    }
  }
  try {
    const res = await f(`${API_URL}/v1/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (!res.ok) return null;
    return (await res.json()) as AuthResult;
  } catch {
    // Network failure: signed out for now, and the server banner says why.
    markServerDown(`Can't connect to ${API_URL}`);
    return null;
  }
}

/**
 * Single-flight refresh. Every caller during one refresh gets the same promise; on success the
 * store is updated, on failure it is cleared.
 */
export function refreshSession(call: () => Promise<AuthResult | null> = () => callRefresh()): Promise<AuthResult | null> {
  if (!inflight) {
    inflight = call().then((r) => {
      inflight = null;
      if (r) useSession.getState().setAuth(r);
      return r;
    });
  }
  return inflight;
}

function schedule(expiresIn: number) {
  clearTimeout(refreshTimer);
  if (!expiresIn || expiresIn <= 0) return;
  // Renew a minute before expiry (at least 10 s from now) so requests rarely meet a 401.
  const ms = Math.max(10, expiresIn - 60) * 1000;
  refreshTimer = setTimeout(() => {
    void refreshSession().then((r) => {
      if (!r) useSession.getState().clear();
    });
  }, ms);
}

export const useSession = create<SessionState>((set, get) => ({
  token: null,
  user: null,
  sessionId: null,
  deviceId: getDeviceId(),
  ready: false,
  setAuth: (r) => {
    schedule(r.expires_in);
    set({ token: r.access_token, user: r.user, sessionId: r.session_id, ready: true });
  },
  setUser: (u) => set({ user: u }),
  clear: () => {
    clearTimeout(refreshTimer);
    set({ token: null, user: null, sessionId: null, ready: true });
  },
  restore: async (force = false) => {
    if (get().ready && !force) return;
    const r = await refreshSession();
    if (!r) set({ ready: true });
  },
}));

export const getToken = () => useSession.getState().token;
export const myId = () => useSession.getState().user?.id ?? "";
