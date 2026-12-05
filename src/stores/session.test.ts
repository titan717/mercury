import { describe, expect, it, vi } from "vitest";
import type { AuthResult } from "@shared";
import { callRefresh, refreshSession, useSession } from "./session";
import { withRefresh } from "../lib/api";
import { HttpError } from "../lib/httpError";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const user = { id: "u1", username: "ava", display_name: "Ava", about: "", avatar_url: null, accent: null, created_at: "" };
const auth = (t: string): AuthResult => ({ access_token: t, token_type: "Bearer", expires_in: 900, user, session_id: "s1" });

describe("callRefresh", () => {
  it("posts to /v1/auth/refresh with credentials and returns the AuthResult", async () => {
    const f = vi.fn().mockResolvedValueOnce(json(auth("a1")));
    expect(await callRefresh(f, false)).toEqual(auth("a1"));
    const [url, init] = f.mock.calls[0];
    expect(url).toMatch(/\/v1\/auth\/refresh$/);
    expect(init).toMatchObject({ method: "POST", credentials: "include" });
    expect(init.headers.Authorization).toBeUndefined();
  });

  it("returns null when there is no valid cookie or the network fails", async () => {
    expect(await callRefresh(vi.fn().mockResolvedValueOnce(json({ error: "invalid_refresh" }, 401)), false)).toBeNull();
    expect(await callRefresh(vi.fn().mockRejectedValueOnce(new TypeError("offline")), false)).toBeNull();
  });

  it("never stores the access token", async () => {
    await callRefresh(vi.fn().mockResolvedValueOnce(json(auth("secret"))), false);
    expect(JSON.stringify({ ...localStorage })).not.toContain("secret");
  });
});

describe("refreshSession", () => {
  it("is single-flight: concurrent callers share one request", async () => {
    let resolve!: (r: AuthResult) => void;
    const call = vi.fn(() => new Promise<AuthResult>((r) => (resolve = r)));
    const a = refreshSession(call);
    const b = refreshSession(call);
    resolve(auth("fresh"));
    expect(await a).toEqual(await b);
    expect(call).toHaveBeenCalledTimes(1);
    expect(useSession.getState().token).toBe("fresh");
    useSession.getState().clear();
  });
});

describe("withRefresh", () => {
  const e401 = () => new HttpError(401, "unauthorized", "x");

  it("refreshes once on 401 and retries with the new token", async () => {
    const call = vi.fn().mockRejectedValueOnce(e401()).mockResolvedValueOnce("ok");
    const refresh = vi.fn().mockResolvedValue("t2");
    const out = vi.fn();
    expect(await withRefresh("/v1/me", "t1", call, refresh, out)).toBe("ok");
    expect(call.mock.calls.map((c) => c[0])).toEqual(["t1", "t2"]);
    expect(out).not.toHaveBeenCalled();
  });

  it("signs out when refresh fails or the retry is still 401", async () => {
    const out = vi.fn();
    await expect(withRefresh("/v1/me", "t1", vi.fn().mockRejectedValue(e401()), async () => null, out)).rejects.toThrow();
    await expect(withRefresh("/v1/me", "t1", vi.fn().mockRejectedValue(e401()), async () => "t2", out)).rejects.toThrow();
    expect(out).toHaveBeenCalledTimes(2);
  });

  it("does not refresh for auth calls or when signed out", async () => {
    const refresh = vi.fn();
    await expect(withRefresh("/v1/auth/login", "t1", vi.fn().mockRejectedValue(e401()), refresh, vi.fn())).rejects.toThrow();
    await expect(withRefresh("/v1/me", null, vi.fn().mockRejectedValue(e401()), refresh, vi.fn())).rejects.toThrow();
    expect(refresh).not.toHaveBeenCalled();
  });
});
