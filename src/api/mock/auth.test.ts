import { beforeEach, describe, expect, it } from "vitest";
import type { AuthResult } from "@shared";
import { demoOutbox, mockRequest } from "./router";
import { DEMO_PASSWORD, resetMockDB } from "./db";

const post = (path: string, body: unknown = {}) => mockRequest("POST", path, { body });

describe("mock auth v2", () => {
  beforeEach(() => {
    resetMockDB();
  });

  it("checks usernames with reasons", async () => {
    expect(await mockRequest("GET", "/v1/auth/username/ava")).toEqual({ available: false, reason: "taken" });
    expect(await mockRequest("GET", "/v1/auth/username/admin")).toEqual({ available: false, reason: "reserved" });
    expect(await mockRequest("GET", "/v1/auth/username/A!")).toEqual({ available: false, reason: "invalid" });
    expect(await mockRequest("GET", "/v1/auth/username/new_person")).toEqual({ available: true });
  });

  it("signup is enumeration-safe and the verify link signs you in once", async () => {
    const r1 = await post("/v1/auth/signup", { username: "kai", email: "kai@example.com", password: "longenough" });
    expect(r1).toEqual({ ok: true, next: "verify_email" });
    const token = demoOutbox()!.token;
    // Same email again: same answer, no second account.
    const r2 = await post("/v1/auth/signup", { username: "kai2", email: "kai@example.com", password: "longenough" });
    expect(r2).toEqual(r1);
    const v = (await post("/v1/auth/verify", { token })) as AuthResult;
    expect(v.user.username).toBe("kai");
    expect(v.user.email_verified).toBe(true);
    expect(v.token_type).toBe("Bearer");
    await expect(post("/v1/auth/verify", { token })).rejects.toMatchObject({ code: "invalid_token" });
  });

  it("rejects a taken username with 409", async () => {
    await expect(post("/v1/auth/signup", { username: "ava", email: "x@example.com", password: "longenough" })).rejects.toMatchObject({
      status: 409,
      code: "username_taken",
    });
  });

  it("signs in with username or email and gives one message on failure", async () => {
    const a = (await post("/v1/auth/login", { identifier: "ava", password: DEMO_PASSWORD })) as AuthResult;
    expect(a.access_token).toBeTruthy();
    const me = a.user.email!;
    await post("/v1/auth/logout");
    const b = (await post("/v1/auth/login", { identifier: me, password: DEMO_PASSWORD })) as AuthResult;
    expect(b.user.id).toBe(a.user.id);
    await expect(post("/v1/auth/login", { identifier: "nobody", password: "x" })).rejects.toMatchObject({
      status: 401,
      message: "Wrong username, email or password.",
    });
  });

  it("refresh works only while signed in; logout ends it", async () => {
    await expect(post("/v1/auth/refresh")).rejects.toMatchObject({ status: 401 });
    await post("/v1/auth/login", { identifier: "ava", password: DEMO_PASSWORD });
    expect(((await post("/v1/auth/refresh")) as AuthResult).user.username).toBe("ava");
    await post("/v1/auth/logout");
    await expect(post("/v1/auth/refresh")).rejects.toMatchObject({ status: 401 });
  });

  it("forgot is always 202-style ok and reset revokes every session", async () => {
    expect(await post("/v1/auth/password/forgot", { email: "nobody@example.com" })).toEqual({ ok: true });
    await post("/v1/auth/login", { identifier: "ava", password: DEMO_PASSWORD });
    const email = ((await post("/v1/auth/refresh")) as AuthResult).user.email!;
    await post("/v1/auth/password/forgot", { email });
    const token = demoOutbox()!.token;
    expect(await post("/v1/auth/password/reset", { token, password: "brandnewpass" })).toEqual({ ok: true });
    await expect(post("/v1/auth/refresh")).rejects.toMatchObject({ status: 401 });
    await post("/v1/auth/login", { identifier: "ava", password: "brandnewpass" });
  });

  it("lists sessions with the current one flagged and revokes others", async () => {
    await post("/v1/auth/login", { identifier: "ava", password: DEMO_PASSWORD });
    const { sessions } = (await mockRequest("GET", "/v1/auth/sessions")) as { sessions: { id: string; current: boolean }[] };
    expect(sessions.filter((s) => s.current)).toHaveLength(1);
    const other = sessions.find((s) => !s.current)!;
    await mockRequest("DELETE", `/v1/auth/sessions/${other.id}`);
    const r = (await post("/v1/auth/sessions/revoke-others")) as { revoked: number };
    expect(r.revoked).toBe(sessions.length - 2);
  });
});
