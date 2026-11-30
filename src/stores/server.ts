import { create } from "zustand";
import { API_URL, USE_MOCKS } from "../config";

/**
 * Reachability of api.secrets (real mode only). Checked once at startup via GET {API_URL}/health
 * and again on Retry. Mock mode is always "ok".
 */
export type ServerStatus = "unknown" | "checking" | "ok" | "down";

interface ServerState {
  status: ServerStatus;
  /** Last failure, for Settings > Developer. */
  detail: string | null;
  check: () => Promise<ServerStatus>;
}

export async function pingHealth(base: string, timeoutMs = 5000, f: typeof fetch = fetch): Promise<{ ok: boolean; detail: string | null }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await f(`${base}/health`, { signal: ctrl.signal });
    if (!r.ok) return { ok: false, detail: `GET /health returned ${r.status}` };
    return { ok: true, detail: null };
  } catch (e) {
    return { ok: false, detail: (e as Error).name === "AbortError" ? `No answer from ${base} in ${timeoutMs / 1000}s` : `Can't connect to ${base}` };
  } finally {
    clearTimeout(t);
  }
}

export const useServer = create<ServerState>((set, get) => ({
  status: USE_MOCKS ? "ok" : "unknown",
  detail: null,
  check: async () => {
    if (USE_MOCKS) return "ok";
    if (get().status === "checking") return "checking";
    set({ status: "checking" });
    const r = await pingHealth(API_URL);
    const status: ServerStatus = r.ok ? "ok" : "down";
    set({ status, detail: r.detail });
    return status;
  },
}));

/** Mark the server down after a network failure elsewhere (e.g. a REST call), without a new ping. */
export const markServerDown = (detail: string) => {
  if (!USE_MOCKS && useServer.getState().status === "ok") useServer.setState({ status: "down", detail });
};
