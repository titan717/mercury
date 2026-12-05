const trim = (s: string) => s.replace(/\/+$/, "");

/**
 * Runtime configuration.
 *
 * Build-time env (VITE_*) gives the defaults; Settings > Server can override the URLs on this
 * device (settings.devUrls, persisted in localStorage "secrets.settings").
 * Overrides are read once at startup, so changing them reloads the app (see applyDevSettings).
 */
interface DevOverrides {
  devUrls: { api: string; ai: string; voice: string };
}

export const SETTINGS_KEY = "secrets.settings";

function readOverrides(): DevOverrides {
  const empty: DevOverrides = { devUrls: { api: "", ai: "", voice: "" } };
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(SETTINGS_KEY);
    if (!raw) return empty;
    const s = (JSON.parse(raw) as { state?: Partial<DevOverrides> }).state ?? {};
    return {
      devUrls: { ...empty.devUrls, ...(s.devUrls ?? {}) },
    };
  } catch {
    return empty;
  }
}

const dev = readOverrides();
const env = import.meta.env;

export const DEFAULT_API_URL = "http://localhost:8080";
export const DEFAULT_AI_URL = "http://127.0.0.1:8790";
export const DEFAULT_VOICE_URL = "http://localhost:8791";

/**
 * Demo sandbox. The real backend is the default; "Try the demo" sets DEMO_KEY and reloads into an
 * in-memory API with seeded data (src/api/mock). VITE_USE_MOCKS=true forces it (tests, offline dev).
 * The flag only holds while the demo session is alive, so leaving or signing out returns to real.
 */
export const DEMO_KEY = "mercury.demo";
const MOCK_DB_KEY = "secrets.mock.db.v2";

/** What the build asked for: the real backend unless VITE_USE_MOCKS=true. */
export const ENV_USE_MOCKS = env.VITE_USE_MOCKS === "true";

function readDemoFlag(): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    if (localStorage.getItem(DEMO_KEY) !== "1") return false;
    // Links from email (verify, reset) always go to the real server.
    const path = typeof location === "undefined" ? "" : location.pathname + location.hash;
    const db = JSON.parse(localStorage.getItem(MOCK_DB_KEY) ?? "null") as { session?: boolean } | null;
    if (/\/(verify|reset)\b/.test(path) || !db?.session) {
      localStorage.removeItem(DEMO_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** True when this tab runs the demo sandbox (in-memory REST + WebSocket, no backend). */
export const USE_MOCKS = ENV_USE_MOCKS || readDemoFlag();

/** Base URL of api.secrets. */
export const API_URL = trim(dev.devUrls.api.trim() || env.VITE_API_URL || DEFAULT_API_URL);
/** Base URL of ai.secrets (Grace bridge). */
export const AI_URL = trim(dev.devUrls.ai.trim() || env.VITE_AI_URL || DEFAULT_AI_URL);
/** Base URL of voice.secretsapi (LiveKit rooms). */
export const VOICE_URL = trim(dev.devUrls.voice.trim() || env.VITE_VOICE_URL || DEFAULT_VOICE_URL);

/** Build-time defaults, shown as placeholders in Settings > Developer. */
export const ENV_URLS = {
  api: trim(env.VITE_API_URL || DEFAULT_API_URL),
  ai: trim(env.VITE_AI_URL || DEFAULT_AI_URL),
  voice: trim(env.VITE_VOICE_URL || DEFAULT_VOICE_URL),
};

/** Absolute API base, used for WS and for building attachment URLs. */
export function apiBase(): string {
  return API_URL || window.location.origin;
}

/** WebSocket endpoint. No token in the URL: the client sends `{ t: "auth", token }` as its first frame. */
export function wsUrl(): string {
  const explicit = env.VITE_WS_URL;
  if (explicit && !dev.devUrls.api.trim()) return explicit;
  return `${apiBase().replace(/^http/, "ws")}/v1/ws`;
}

/** Resolve an API-relative path like /v1/attachments/:id to an absolute URL. */
export function resolveApiUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  if (USE_MOCKS) return path;
  return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

/** Persist developer overrides and restart the app so every module picks them up. */
export function applyDevSettings(p: Partial<DevOverrides>, reload: () => void = () => window.location.reload()) {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const parsed = raw ? (JSON.parse(raw) as { state?: Record<string, unknown>; version?: number }) : { state: {}, version: 4 };
    const state = parsed.state ?? {};
    if (p.devUrls) state.devUrls = { ...((state.devUrls as object) ?? {}), ...p.devUrls };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...parsed, state }));
  } catch {
    /* ignore */
  }
  reload();
}
