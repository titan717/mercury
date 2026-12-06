import { beforeEach, describe, expect, it, vi } from "vitest";
import { restoreReal, TOKEN_KEY } from "./session";
import { authHeadersFor, isSameOriginApi, COOKIE_TOKEN } from "../lib/authHeaders";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const user = { id: "u1", username: "ava", display_name: "Ava" };

describe("restoreReal (bearer mode)", () => {
  beforeEach(() => localStorage.clear());

  it("asks nothing when there is no session", async () => {
    const f = vi.fn();
    expect(await restoreReal(f)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });

  it("moves a legacy localStorage token into memory and deletes it from storage", async () => {
    localStorage.setItem(TOKEN_KEY, "stored");
    const f = vi.fn().mockImplementation(async () => json(user));
    expect(await restoreReal(f)).toEqual({ user, token: "stored" });
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(f.mock.calls[0][1].headers.Authorization).toBe("Bearer stored");
    // Still signed in for this tab without touching storage.
    expect(await restoreReal(f)).toEqual({ user, token: "stored" });
    expect(localStorage.length).toBe(0);
  });

  it("forgets a token the server rejects", async () => {
    localStorage.setItem(TOKEN_KEY, "old");
    const f = vi.fn().mockResolvedValueOnce(json({ error: "unauthorized" }, 401));
    expect(await restoreReal(f)).toBeNull();
    const g = vi.fn();
    expect(await restoreReal(g)).toBeNull();
    expect(g).not.toHaveBeenCalled();
  });
});

describe("auth headers", () => {
  it("never sends a bearer for cookie sessions and always marks CSRF", () => {
    expect(authHeadersFor(COOKIE_TOKEN)).toEqual({ "x-mx-session": "cookie", "x-mx-csrf": "1" });
    expect(authHeadersFor("abc")).toEqual({ Authorization: "Bearer abc" });
  });

  it("treats /api and the current origin as same-origin", () => {
    expect(isSameOriginApi("/api", "https://app.example")).toBe(true);
    expect(isSameOriginApi("https://app.example", "https://app.example")).toBe(true);
    expect(isSameOriginApi("https://api.example", "https://app.example")).toBe(false);
  });
});
