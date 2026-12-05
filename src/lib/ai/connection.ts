import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * "Connect your bridge": the browser talks straight to the user's own ai.secrets bridge.
 *
 * The bridge URL and token live in this browser only (localStorage key below). They are sent to the
 * bridge itself as `Authorization: Bearer`, and never to Mercury's API. There is no hosted bridge:
 * see cook/decisions.md (D-ai_voice-02) for why.
 */
export const BRIDGE_STORAGE_KEY = "mercury.ai.bridge.v1";
export const DEFAULT_BRIDGE_URL = "http://127.0.0.1:8790";
/** Bridge HTTP API generation this client speaks (ai.secrets `BRIDGE_API`). */
export const REQUIRED_BRIDGE_API = 2;
export const MIN_BRIDGE_VERSION = "0.3.0";
const TIMEOUT_MS = 6000;

export type BridgeStatus =
  | "not_set"
  | "testing"
  | "connected"
  | "invalid_url"
  | "mixed_content"
  | "unreachable"
  | "cors_blocked"
  | "unauthorized"
  | "version_mismatch"
  | "not_a_bridge";

export interface BridgeInfo {
  ok: true;
  version: string;
  api: number;
  provider: string;
  model: string;
  providers: { openrouter: boolean; google: boolean };
  tools: { github: boolean; secrets: boolean };
  opencode: { running: boolean; version?: string; state: string };
  origin: { value: string | null; allowed: boolean };
}

export interface ProbeResult {
  status: Exclude<BridgeStatus, "testing" | "not_set">;
  info?: BridgeInfo;
  /** Version reported by /health, when it answered. */
  version?: string;
  /** Short technical detail for the "what happened" line (no secrets). */
  detail?: string;
}

export interface ProbeEnv {
  fetch: typeof fetch;
  /** Origin of the page running Mercury, e.g. https://mercury.example.com */
  origin: string;
}

export function isLoopbackHost(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase();
  return h === "localhost" || h.endsWith(".localhost") || h === "::1" || /^127\.\d+\.\d+\.\d+$/.test(h);
}

/** Normalise what the person typed: add http:// for bare loopback hosts, drop trailing slashes. */
export function normalizeBridgeUrl(raw: string): { url?: string; error?: string } {
  let v = raw.trim();
  if (!v) return { error: "Enter the bridge address, for example http://127.0.0.1:8790." };
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) {
    const host = v.split(/[/:]/)[0] ?? "";
    v = `${isLoopbackHost(host) || /^\d+\.\d+\.\d+\.\d+$/.test(host) ? "http" : "https"}://${v}`;
  }
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    return { error: "That isn't a valid address. Use http://127.0.0.1:8790 or https://bridge.example.com." };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { error: "Use an http:// or https:// address." };
  if (u.username || u.password) return { error: "Leave the user and password out of the address; paste the token below instead." };
  if (u.search || u.hash) return { error: "Remove the ? or # part from the address." };
  return { url: `${u.origin}${u.pathname.replace(/\/+$/, "")}` };
}

function withTimeout(f: typeof fetch, url: string, init: RequestInit = {}): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  return f(url, { ...init, signal: ctrl.signal, credentials: "omit", cache: "no-store" }).finally(() => clearTimeout(t));
}

function cmpVersion(a: string, b: string): number {
  const pa = a.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0);
  const pb = b.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/**
 * Probe a bridge the way the browser will use it.
 * 1. /health (no auth) tells reachable vs CORS-blocked vs not a bridge. A failed CORS fetch is retried
 *    as `no-cors`: if that resolves, the server answered but did not allow this origin.
 * 2. /v1/info with the Bearer token tells unauthorized vs old bridge vs connected.
 */
export async function probeBridge(rawUrl: string, token: string, env: ProbeEnv): Promise<ProbeResult> {
  const n = normalizeBridgeUrl(rawUrl);
  if (!n.url) return { status: "invalid_url", detail: n.error };
  const base = n.url;
  const target = new URL(base);
  if (env.origin.startsWith("https:") && target.protocol === "http:" && !isLoopbackHost(target.hostname)) {
    return { status: "mixed_content", detail: `${target.host} over plain http from an https page` };
  }

  let health: Response;
  try {
    health = await withTimeout(env.fetch, `${base}/health`);
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { status: "unreachable", detail: `no answer within ${TIMEOUT_MS / 1000} seconds` };
    try {
      await withTimeout(env.fetch, `${base}/health`, { mode: "no-cors" });
      return { status: "cors_blocked", detail: `the bridge answered but did not allow ${env.origin}` };
    } catch {
      return { status: "unreachable", detail: `nothing answered at ${target.host}` };
    }
  }
  type HealthJson = { ok?: boolean; version?: unknown };
  const hj: HealthJson | null = await health.json().then(
    (j: unknown) => (j && typeof j === "object" ? (j as HealthJson) : null),
    () => null,
  );
  if (!health.ok || !hj || typeof hj.version !== "string") {
    return { status: "not_a_bridge", detail: `GET /health returned ${health.status}${hj ? "" : " without bridge JSON"}` };
  }
  const version = hj.version;
  if (!token.trim()) return { status: "unauthorized", version, detail: "no token entered" };

  let info: Response;
  try {
    info = await withTimeout(env.fetch, `${base}/v1/info`, { headers: { Authorization: `Bearer ${token.trim()}` } });
  } catch {
    // /health passed CORS but the authorised request did not: the preflight (Authorization header,
    // Private Network Access) is missing, which is what bridges older than 0.3.0 do.
    return cmpVersion(version, MIN_BRIDGE_VERSION) < 0
      ? { status: "version_mismatch", version, detail: `bridge ${version} has no browser preflight support` }
      : { status: "cors_blocked", version, detail: "the preflight for the authorised request failed" };
  }
  if (info.status === 401 || info.status === 403) return { status: "unauthorized", version, detail: `GET /v1/info returned ${info.status}` };
  if (info.status === 404) return { status: "version_mismatch", version, detail: `bridge ${version} has no /v1/info` };
  if (!info.ok) return { status: "not_a_bridge", version, detail: `GET /v1/info returned ${info.status}` };
  let body: BridgeInfo;
  try {
    body = (await info.json()) as BridgeInfo;
  } catch {
    return { status: "not_a_bridge", version, detail: "GET /v1/info did not return JSON" };
  }
  if (body.api !== REQUIRED_BRIDGE_API) return { status: "version_mismatch", version, info: body, detail: `bridge speaks API ${body.api}, Mercury needs ${REQUIRED_BRIDGE_API}` };
  return { status: "connected", version, info: body };
}

/** What each state means in plain words, and what to do next. */
export function statusCopy(status: BridgeStatus, origin: string): { label: string; title: string; next: string; tone: "ok" | "warn" | "bad" | "idle" } {
  switch (status) {
    case "not_set":
      return { label: "Not connected", title: "No bridge connected yet.", next: "Start the bridge on your machine, paste its address and token, then test the connection.", tone: "idle" };
    case "testing":
      return { label: "Testing", title: "Checking the bridge.", next: "This takes a few seconds.", tone: "idle" };
    case "connected":
      return { label: "Connected", title: "Connected to your bridge.", next: "Runs now go to your bridge. Writes and commands still ask you first.", tone: "ok" };
    case "invalid_url":
      return { label: "Check the address", title: "That address can't be used.", next: "Use the address the bridge prints when it starts, for example http://127.0.0.1:8790.", tone: "bad" };
    case "mixed_content":
      return { label: "Needs https", title: "This page is https, so the browser blocks plain http to another machine.", next: "Put the bridge behind https (see the VPS tab), or use http://127.0.0.1 when the bridge runs on this computer.", tone: "bad" };
    case "unreachable":
      return { label: "Unreachable", title: "Nothing answered at that address.", next: "Check that the bridge is running and the port matches. On this computer it listens on 127.0.0.1:8790.", tone: "bad" };
    case "cors_blocked":
      return { label: "Blocked by the browser", title: "The bridge is running but doesn't allow this site.", next: `Restart it with SECRETS_AI_CORS_ORIGINS=${origin}. The start commands below include it.`, tone: "warn" };
    case "unauthorized":
      return { label: "Token rejected", title: "The bridge didn't accept that token.", next: "Run secrets-ai auth token on the bridge machine and paste the full value, starting with sai_.", tone: "bad" };
    case "version_mismatch":
      return { label: "Update the bridge", title: `This bridge is older than Mercury needs (${MIN_BRIDGE_VERSION} or later).`, next: "Pull the latest ai.secrets, run pnpm build, and start it again.", tone: "warn" };
    case "not_a_bridge":
      return { label: "Not a bridge", title: "Something answered, but it isn't an ai.secrets bridge.", next: "Check the port. The bridge defaults to 8790; Mercury's voice service uses 8791.", tone: "bad" };
  }
}

/** Copyable start commands, with the allowed web origin filled in. */
export function startCommands(origin: string): { id: "local" | "docker" | "vps"; label: string; note: string; code: string }[] {
  return [
    {
      id: "local",
      label: "This computer",
      note: "Needs Node 20, pnpm and the opencode CLI. Then use http://127.0.0.1:8790.",
      code: [
        "git clone https://github.com/titan717/ai.secrets && cd ai.secrets",
        "pnpm install && pnpm build",
        `SECRETS_AI_CORS_ORIGINS=${origin} node dist/cli/index.js serve`,
        "",
        "# in a second terminal: print the token to paste here",
        "node dist/cli/index.js auth token",
      ].join("\n"),
    },
    {
      id: "docker",
      label: "Docker",
      note: "Publishes to 127.0.0.1 only. Then use http://127.0.0.1:8790.",
      code: [
        "git clone https://github.com/titan717/ai.secrets && cd ai.secrets",
        "docker build -t secrets-ai .",
        "docker run -d --name secrets-ai -p 127.0.0.1:8790:8790 \\",
        `  -e SECRETS_AI_CORS_ORIGINS=${origin} \\`,
        "  -v secrets-ai-config:/home/node/.config/secrets-ai \\",
        '  -v "$PWD:/workspace" secrets-ai',
        "docker exec -it secrets-ai secrets-ai auth token",
      ].join("\n"),
    },
    {
      id: "vps",
      label: "VPS",
      note: "Keep the bridge on 127.0.0.1 and serve it over https. Then use https://bridge.your-domain.",
      code: [
        "# /etc/secrets-ai/secrets-ai.env (mode 600), with deploy/secrets-ai.service",
        "HOST=127.0.0.1",
        "PORT=8790",
        `SECRETS_AI_CORS_ORIGINS=${origin}`,
        "",
        "# Caddyfile: TLS in front of the bridge",
        "bridge.your-domain {",
        "  reverse_proxy 127.0.0.1:8790",
        "}",
        "",
        "sudo systemctl enable --now secrets-ai",
        "sudo -u secrets-ai SECRETS_AI_HOME=/var/lib/secrets-ai \\",
        "  node /opt/ai.secrets/dist/cli/index.js auth token --show",
      ].join("\n"),
    },
  ];
}

interface BridgeState {
  url: string;
  token: string;
  status: BridgeStatus;
  detail?: string;
  info?: BridgeInfo;
  version?: string;
  checkedAt?: number;
  save: (url: string, token: string) => void;
  test: (url?: string, token?: string) => Promise<ProbeResult>;
  disconnect: () => void;
}

let probeSeq = 0;

export const useBridge = create<BridgeState>()(
  persist(
    (set, get) => ({
      url: "",
      token: "",
      status: "not_set",
      save: (url, token) => set({ url, token }),
      test: async (url = get().url, token = get().token) => {
        const seq = ++probeSeq;
        const n = normalizeBridgeUrl(url);
        set({ url: n.url ?? url.trim(), token: token.trim(), status: "testing", detail: undefined });
        const r = await probeBridge(url, token, { fetch: (...a) => fetch(...a), origin: window.location.origin });
        // A newer test supersedes this one (the person pressed Test again or edited the fields).
        if (seq === probeSeq) set({ status: r.status, detail: r.detail, info: r.info, version: r.version, checkedAt: Date.now() });
        return r;
      },
      disconnect: () => {
        probeSeq++;
        set({ url: "", token: "", status: "not_set", detail: undefined, info: undefined, version: undefined, checkedAt: undefined });
      },
    }),
    {
      name: BRIDGE_STORAGE_KEY,
      version: 1,
      // "testing" never survives a reload; the last real result does.
      partialize: (s) => ({ url: s.url, token: s.token, status: s.status === "testing" ? "not_set" : s.status, info: s.info, version: s.version, checkedAt: s.checkedAt }) as Partial<BridgeState>,
    },
  ),
);

export function bridgeReady(): { url: string; token: string } | null {
  const s = useBridge.getState();
  return s.url && s.token && s.status === "connected" ? { url: s.url, token: s.token } : null;
}

export const BRIDGE_NEEDED = "Connect your bridge to run this provider. Agents settings has the steps.";
