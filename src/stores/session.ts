import { create } from "zustand";
import type { Session, User } from "@shared";
import { getDeviceId } from "../lib/id";
import { API_URL, USE_MOCKS } from "../config";
import { getDB } from "../api/mock/db";
import { COOKIE_TOKEN, SESSION_MODE, authHeadersFor } from "../lib/authHeaders";

/**
 * Session state.
 *
 * Cookie mode (production: the API is proxied under this origin): the server keeps the session in
 * an HttpOnly cookie. `token` holds only the marker "cookie", so nothing script-readable ever
 * holds a credential. Bearer mode (API on another origin, e.g. local dev): the token stays in
 * memory for this tab and is never persisted. Builds before 0.3 stored the bearer token in
 * localStorage; restore() trades it for a cookie once and deletes it.
 * In mock mode the "cookie" is a flag in the demo database.
 */
interface SessionState {
  token: string | null;
  user: User | null;
  deviceId: string;
  /** True once the restore attempt finished (avoids redirect flashes). */
  ready: boolean;
  setSession: (s: Session) => void;
  setUser: (u: User) => void;
  clear: () => void;
  restore: (force?: boolean) => Promise<void>;
}

/** Legacy localStorage keys from older builds. Read once for the upgrade, then removed. */
export const TOKEN_KEY = "secrets.token";
const LEGACY_KEYS = [TOKEN_KEY, "secrets.session"];
const takeLegacyToken = (): string | null => {
  try {
    const t = localStorage.getItem(TOKEN_KEY);
    for (const k of LEGACY_KEYS) localStorage.removeItem(k);
    return t;
  } catch {
    return null;
  }
};

/** In-memory bearer token for bearer mode (lost on reload by design). */
let memoryToken: string | null = null;

/** True when a session might be resumable (cookie mode always tries). */
export const hasStoredToken = () => {
  if (USE_MOCKS) return false;
  if (SESSION_MODE === "cookie" || memoryToken) return true;
  try {
    return !!localStorage.getItem(TOKEN_KEY);
  } catch {
    return false;
  }
};

const headersFor = (t: string | null) => authHeadersFor(t);

/** Real-mode restore. Exported for tests. */
export async function restoreReal(f: typeof fetch = fetch): Promise<{ user: User; token: string | null } | null> {
  const legacy = takeLegacyToken();
  try {
    if (SESSION_MODE === "cookie") {
      if (legacy) {
        // One-time upgrade: hand the old token to the server, get an HttpOnly cookie back.
        await f(`${API_URL}/v1/auth/cookie`, { method: "POST", headers: { Authorization: `Bearer ${legacy}` }, credentials: "include" }).catch(() => null);
      }
      const res = await f(`${API_URL}/v1/me`, { headers: headersFor(COOKIE_TOKEN), credentials: "include" });
      if (!res.ok) return null;
      return { user: (await res.json()) as User, token: COOKIE_TOKEN };
    }
    const token = memoryToken ?? legacy;
    if (!token) return null;
    memoryToken = token;
    const res = await f(`${API_URL}/v1/me`, { headers: headersFor(token) });
    if (res.status === 401 || res.status === 403) {
      memoryToken = null;
      return null;
    }
    if (!res.ok) return null;
    memoryToken = token;
    return { user: (await res.json()) as User, token };
  } catch {
    return null;
  }
}

export const useSession = create<SessionState>((set, get) => ({
  token: null,
  user: null,
  deviceId: getDeviceId(),
  ready: false,
  setSession: (s) => {
    const token = USE_MOCKS ? s.token || "mock-session" : SESSION_MODE === "cookie" ? COOKIE_TOKEN : s.token;
    if (!USE_MOCKS && SESSION_MODE === "bearer") memoryToken = s.token ?? null;
    set({ token, user: s.user, ready: true });
  },
  setUser: (u) => set({ user: u }),
  clear: () => {
    if (USE_MOCKS) {
      const db = getDB();
      db.session = false;
      db.me = "";
    }
    memoryToken = null;
    if (!USE_MOCKS && SESSION_MODE === "cookie") {
      // The cookie is HttpOnly, so only the server can drop it.
      void fetch(`${API_URL}/v1/auth/cookie/clear`, { method: "POST", headers: authHeadersFor(COOKIE_TOKEN), credentials: "include" }).catch(() => {});
    }
    set({ token: null, user: null });
  },
  restore: async (force = false) => {
    if (get().ready && !force) return;
    if (USE_MOCKS) {
      // In demo mode, requery the in-memory DB to see if the session flag is set.
      const db = getDB();
      if (db.session) {
        const me = db.users.find((u) => u.id === db.me);
        if (me) return set({ user: me, token: "mock-session", ready: true });
      }
      return set({ ready: true });
    }
    const r = await restoreReal();
    set(r ? { user: r.user, token: r.token, ready: true } : { ready: true });
  },
}));

export const getToken = () => useSession.getState().token;
export const myId = () => useSession.getState().user?.id ?? "";