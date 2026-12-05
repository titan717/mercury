import { describe, expect, it } from "vitest";
import { normalizeBridgeUrl, probeBridge, startCommands, statusCopy, type BridgeStatus } from "./connection";

const ORIGIN = "https://mercury.example.test";
const TOKEN = "sai_abc";
const INFO = {
  ok: true,
  version: "0.3.0",
  api: 2,
  provider: "openrouter",
  model: "openrouter/free",
  providers: { openrouter: true, google: false },
  tools: { github: false, secrets: false },
  opencode: { running: true, state: "running" },
  origin: { value: ORIGIN, allowed: true },
};

type Handler = (url: string, init: RequestInit) => Response | Promise<Response> | "network" | "abort";
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function fakeFetch(h: Handler): typeof fetch {
  return (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const r = await h(String(input), init);
    if (r === "network") throw new TypeError("Failed to fetch");
    if (r === "abort") throw new DOMException("aborted", "AbortError");
    return r;
  }) as typeof fetch;
}

const probe = (h: Handler, url = "http://127.0.0.1:8790", token = TOKEN, origin = ORIGIN) => probeBridge(url, token, { fetch: fakeFetch(h), origin });

describe("normalizeBridgeUrl", () => {
  it("adds a scheme and drops trailing slashes", () => {
    expect(normalizeBridgeUrl("127.0.0.1:8790/").url).toBe("http://127.0.0.1:8790");
    expect(normalizeBridgeUrl("localhost:8790").url).toBe("http://localhost:8790");
    expect(normalizeBridgeUrl("bridge.example.test").url).toBe("https://bridge.example.test");
    expect(normalizeBridgeUrl("https://x.test/bridge/").url).toBe("https://x.test/bridge");
  });
  it("rejects empty, credentials, query and other schemes", () => {
    expect(normalizeBridgeUrl("").error).toBeTruthy();
    expect(normalizeBridgeUrl("https://u:p@x.test").error).toMatch(/token/);
    expect(normalizeBridgeUrl("https://x.test/?a=1").error).toBeTruthy();
    expect(normalizeBridgeUrl("ftp://x.test").error).toBeTruthy();
  });
});

describe("probeBridge", () => {
  it("connected: health then info with the bearer token", async () => {
    const seen: Array<[string, string | undefined]> = [];
    const r = await probe((url, init) => {
      seen.push([url, (init.headers as Record<string, string> | undefined)?.Authorization]);
      return url.endsWith("/health") ? json(200, { ok: true, version: "0.3.0" }) : json(200, INFO);
    });
    expect(r.status).toBe("connected");
    expect(r.info?.providers.openrouter).toBe(true);
    expect(seen).toEqual([
      ["http://127.0.0.1:8790/health", undefined],
      ["http://127.0.0.1:8790/v1/info", `Bearer ${TOKEN}`],
    ]);
  });

  it("unreachable when both the cors and no-cors fetch fail", async () => {
    expect((await probe(() => "network")).status).toBe("unreachable");
    expect((await probe(() => "abort")).status).toBe("unreachable");
  });

  it("cors_blocked when only the no-cors fetch gets through", async () => {
    const r = await probe((_u, init) => (init.mode === "no-cors" ? new Response(null, { status: 200 }) : "network"));
    expect(r.status).toBe("cors_blocked");
  });

  it("unauthorized on 401 and when no token is entered", async () => {
    const h: Handler = (url) => (url.endsWith("/health") ? json(200, { version: "0.3.0" }) : json(401, { error: { code: "unauthorized" } }));
    expect((await probe(h)).status).toBe("unauthorized");
    expect((await probe(h, undefined, "  ")).status).toBe("unauthorized");
  });

  it("version_mismatch for old bridges and other API generations", async () => {
    const old: Handler = (url) => (url.endsWith("/health") ? json(200, { version: "0.2.0" }) : json(404, {}));
    expect((await probe(old)).status).toBe("version_mismatch");
    const preflightFails: Handler = (url) => (url.endsWith("/health") ? json(200, { version: "0.2.0" }) : "network");
    expect((await probe(preflightFails)).status).toBe("version_mismatch");
    const api3: Handler = (url) => (url.endsWith("/health") ? json(200, { version: "0.9.0" }) : json(200, { ...INFO, api: 3 }));
    expect((await probe(api3)).status).toBe("version_mismatch");
  });

  it("cors_blocked when a current bridge's preflight fails", async () => {
    const h: Handler = (url) => (url.endsWith("/health") ? json(200, { version: "0.3.0" }) : "network");
    expect((await probe(h)).status).toBe("cors_blocked");
  });

  it("not_a_bridge when /health is not bridge JSON", async () => {
    expect((await probe(() => new Response("<html>", { status: 200 }))).status).toBe("not_a_bridge");
    expect((await probe(() => json(404, { error: "not_found" }))).status).toBe("not_a_bridge");
  });

  it("mixed_content for plain http to another host from an https page, but not for loopback", async () => {
    const never: Handler = () => {
      throw new Error("should not fetch");
    };
    expect((await probe(never, "http://203.0.113.4:8790")).status).toBe("mixed_content");
    const ok = await probe((url) => (url.endsWith("/health") ? json(200, { version: "0.3.0" }) : json(200, INFO)), "http://localhost:8790");
    expect(ok.status).toBe("connected");
  });

  it("invalid_url without fetching", async () => {
    expect((await probe(() => "network", "ftp://x")).status).toBe("invalid_url");
  });
});

describe("copy", () => {
  it("every state says what happened and what to do next, without exclamation marks", () => {
    const all: BridgeStatus[] = ["not_set", "testing", "connected", "invalid_url", "mixed_content", "unreachable", "cors_blocked", "unauthorized", "version_mismatch", "not_a_bridge"];
    for (const s of all) {
      const c = statusCopy(s, ORIGIN);
      expect(c.title.length).toBeGreaterThan(5);
      expect(c.next.length).toBeGreaterThan(5);
      expect(c.title + c.next).not.toMatch(/!/);
    }
    expect(statusCopy("cors_blocked", ORIGIN).next).toContain(`SECRETS_AI_CORS_ORIGINS=${ORIGIN}`);
  });
  it("start commands carry the exact web origin", () => {
    for (const c of startCommands(ORIGIN)) expect(c.code).toContain(`SECRETS_AI_CORS_ORIGINS=${ORIGIN}`);
    expect(startCommands(ORIGIN).map((c) => c.id)).toEqual(["local", "docker", "vps"]);
  });
});
