const trim = (s: string) => s.replace(/\/+$/, "");

/**
 * Runtime configuration.
 *
 * Build-time env (VITE_*) gives the defaults; Settings > Developer can override them on this
 * device (settings.demoMode / settings.devUrls, persisted in localStorage "secrets.settings").
 * Overrides are read once at startup, so changing them reloads the app (see applyDevSettings).
 */
interface DevOverrides {
  demoMode: boolean | null;
  devUrls: { api: string; ai: string; voice: string };
}

export const SETTINGS_KEY = "secrets.settings";

function readOverrides(): DevOverrides {
  const empty: DevOverrides = { demoMode: null, devUrls: { api: "", ai: "", voice: "" } };
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(SETTINGS_KEY);
    if (!raw) return empty;
    const s = (JSON.parse(raw) as { state?: Partial<DevOverrides> }).state ?? {};
    return {
      demoMode: typeof s.demoMode === "boolean" ? s.demoMode : null,
      devUrls: { ...empty.devUrls, ...(s.devUrls ?? {}) },
    };
  } catch {
    return empty;
  }
}

const dev = readOverrides();
const env = import.meta.env;

export const DEFAULT_API_URL = "http://localhost:8080";
/** Grace is served by the core API under /ai, so the AI URL follows the API URL unless set. */
const API_BASE_FOR_AI = trim(dev.devUrls.api.trim() || env.VITE_API_URL || "http://localhost:8080");
export const DEFAULT_AI_URL = `${API_BASE_FOR_AI}/ai`;
export const DEFAULT_VOICE_URL = "http://localhost:8791";

/** What the build asked for: mocks on unless VITE_USE_MOCKS=false. */
export const ENV_USE_MOCKS = env.VITE_USE_MOCKS !== "false";

/** Standalone demo mode: in-memory REST + WebSocket, no backend needed. settings.demoMode wins when set. */
export const USE_MOCKS = dev.demoMode ?? ENV_USE_MOCKS;

/** Base URL of api.secrets. */
export const API_URL = trim(dev.devUrls.api.trim() || env.VITE_API_URL || DEFAULT_API_URL);
/** Base URL of ai.secrets (Grace bridge). */
export const AI_URL = trim(dev.devUrls.ai.trim() || env.VITE_AI_URL || DEFAULT_AI_URL);
/** Base URL of voice.secretsapi (LiveKit rooms). */
/** Realtime transport: "auto" asks the server, "ws" forces a plain WebSocket, "supabase" forces broadcasts. */
export const RT_MODE = (env.VITE_RT_MODE as "auto" | "ws" | "supabase" | undefined) ?? "auto";
export const VOICE_URL = trim(dev.devUrls.voice.trim() || env.VITE_VOICE_URL || DEFAULT_VOICE_URL);

/** Build-time defaults, shown as placeholders in Settings > Developer. */
export const ENV_URLS = {
  api: trim(env.VITE_API_URL || DEFAULT_API_URL),
  ai: trim(env.VITE_AI_URL || `${trim(env.VITE_API_URL || "http://localhost:8080")}/ai`),
  voice: trim(env.VITE_VOICE_URL || DEFAULT_VOICE_URL),
};

/** Absolute API base, used for WS and for building attachment URLs. */
export function apiBase(): string {
  return API_URL || window.location.origin;
}

export function wsUrl(token: string): string {
  const explicit = env.VITE_WS_URL;
  if (explicit && !dev.devUrls.api.trim()) {
    const u = new URL(explicit);
    u.searchParams.set("token", token);
    return u.toString();
  }
  const base = apiBase().replace(/^http/, "ws");
  return `${base}/v1/ws?token=${encodeURIComponent(token)}`;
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
    if (p.demoMode !== undefined) state.demoMode = p.demoMode;
    if (p.devUrls) state.devUrls = { ...((state.devUrls as object) ?? {}), ...p.devUrls };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...parsed, state }));
  } catch {
    /* ignore */
  }
  reload();
}
