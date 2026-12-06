import { create } from "zustand";
import type { Session, User } from "@shared";
import { getDeviceId } from "../lib/id";
import { API_URL, USE_MOCKS } from "../config";
import { getDB } from "../api/mock/db";

/**
 * Session state. In real mode the bearer token is kept in localStorage under TOKEN_KEY and
 * re-validated with GET /v1/me on boot (api.secrets issues bearer sessions, not cookies, so the app
 * and API can live on different domains). Nothing is requested when no token is stored.
 * See docs/DECISIONS.md. In mock mode the "cookie" is a flag in the demo database.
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

// Drop the legacy persisted token from older builds.
try {
  localStorage.removeItem("secrets.session");
} catch {
  /* ignore */
}

export const TOKEN_KEY = "secrets.token";
const saveToken = (t: string | null) => {
  if (USE_MOCKS) return;
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
};
const loadToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

/** True when a real-mode bearer token is saved (used to resume after the server comes back). */
export const hasStoredToken = () => !USE_MOCKS && !!loadToken();

/** Real-mode restore from the stored bearer token. Exported for tests. */
export async function restoreReal(f: typeof fetch = fetch): Promise<{ user: User; token: string | null } | null> {
  const token = loadToken();
  if (!token) return null;
  try {
    const res = await f(`${API_URL}/v1/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem(TOKEN_KEY);
      return null;
    }
    if (!res.ok) return null;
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
    saveToken(s.token);
    set({ token: s.token, user: s.user, ready: true });
  },
  setUser: (u) => set({ user: u }),
  clear: () => {
    if (USE_MOCKS) {
      const db = getDB();
      db.session = false;
      db.me = "";
    }
    saveToken(null);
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