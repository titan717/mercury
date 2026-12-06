import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Your own device: a PC, VPS or Termux phone running the ai.secrets bridge (`secrets-ai pair`).
 * Mercury keeps its address and token on this browser only and talks to it directly.
 */
export type AgentId = "claude" | "cursor" | "codex" | "opencode" | "grok" | "dsh" | "gemini";

export interface DeviceAgent {
  id: AgentId;
  name: string;
  installed: boolean;
  chat: boolean;
  approvals: boolean;
}

export interface DeviceInfo {
  name: string;
  platform: "termux" | "macos" | "linux" | "windows" | string;
  os: string;
  bridge: string;
  workspace: string;
  terminal: { backend: "node-pty" | "python" | "none"; tmux: boolean };
  agents: DeviceAgent[];
}

type Phase = "none" | "checking" | "online" | "offline" | "unauthorized";

interface DeviceState {
  url: string;
  token: string;
  phase: Phase;
  info: DeviceInfo | null;
  error: string | null;
  checkedAt: number;
  pair: (url: string, token: string) => Promise<boolean>;
  forget: () => void;
  refresh: () => Promise<void>;
}

export class DeviceError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function normalizeUrl(raw: string): string {
  let u = raw.trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = (/^(localhost|127\.|\[::1\])/.test(u) ? "http://" : "https://") + u;
  return u.replace(/\/+$/, "");
}

/** Parse `#u=...&t=...` from a pairing link (or a pasted full link). */
export function parsePairing(input: string): { url: string; token: string } | null {
  const hash = input.includes("#") ? input.slice(input.indexOf("#") + 1) : input;
  const p = new URLSearchParams(hash);
  const url = p.get("u");
  const token = p.get("t");
  if (!url || !token) return null;
  return { url: normalizeUrl(url), token };
}

async function call<T>(url: string, token: string, method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${url}${path}`, {
      method,
      signal,
      headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new DeviceError(0, "Mercury can't reach your device. Check that `secrets-ai pair` is still running.");
  }
  if (!res.ok) {
    let msg = res.status === 401 ? "Your device didn't accept the token. Pair it again." : `Your device answered ${res.status}.`;
    try {
      const j = (await res.json()) as { error?: { message?: string } | string; message?: string };
      const m = (typeof j.error === "object" ? j.error?.message : j.error) || j.message;
      if (m && res.status !== 401) msg = m;
    } catch {
      /* not json */
    }
    throw new DeviceError(res.status, msg);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const useDevice = create<DeviceState>()(
  persist(
    (set, get) => ({
      url: "",
      token: "",
      phase: "none",
      info: null,
      error: null,
      checkedAt: 0,
      pair: async (rawUrl, token) => {
        const url = normalizeUrl(rawUrl);
        set({ phase: "checking", error: null });
        try {
          const info = await call<DeviceInfo>(url, token.trim(), "GET", "/v1/device");
          set({ url, token: token.trim(), info, phase: "online", checkedAt: Date.now() });
          return true;
        } catch (e) {
          const err = e as DeviceError;
          set({ phase: get().url ? get().phase : "none", error: err.message });
          return false;
        }
      },
      forget: () => set({ url: "", token: "", info: null, phase: "none", error: null }),
      refresh: async () => {
        const { url, token } = get();
        if (!url) return;
        set({ phase: get().info ? get().phase : "checking" });
        try {
          const info = await call<DeviceInfo>(url, token, "GET", "/v1/device");
          set({ info, phase: "online", error: null, checkedAt: Date.now() });
        } catch (e) {
          const err = e as DeviceError;
          set({ phase: err.status === 401 ? "unauthorized" : "offline", error: err.message, checkedAt: Date.now() });
        }
      },
    }),
    { name: "mercury.device", partialize: (s) => ({ url: s.url, token: s.token, info: s.info }) },
  ),
);

export function devicePaired(): boolean {
  const s = useDevice.getState();
  return !!s.url && !!s.token;
}

/** Authenticated request to the paired device. */
export function device<T>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const { url, token } = useDevice.getState();
  if (!url) return Promise.reject(new DeviceError(0, "No device is paired yet."));
  return call<T>(url, token, method, path, body, signal);
}

export function wsUrl(path: string, params: Record<string, string | undefined>): string {
  const { url } = useDevice.getState();
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, v);
  return `${url.replace(/^http/, "ws")}${path}?${q.toString()}`;
}

export const PLATFORM_LABEL: Record<string, string> = { termux: "Android (Termux)", macos: "macOS", linux: "Linux", windows: "Windows" };
