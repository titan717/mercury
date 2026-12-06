import { beforeEach, describe, expect, it, vi } from "vitest";
import { restoreReal, TOKEN_KEY } from "./session";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const user = { id: "u1", username: "ava", display_name: "Ava" };

describe("restoreReal", () => {
  beforeEach(() => localStorage.clear());

  it("asks nothing when no token is stored", async () => {
    const f = vi.fn();
    expect(await restoreReal(f)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });

  it("re-validates the stored bearer token with /v1/me", async () => {
    localStorage.setItem(TOKEN_KEY, "stored");
    const f = vi.fn().mockResolvedValueOnce(json(user));
    expect(await restoreReal(f)).toEqual({ user, token: "stored" });
    expect(f.mock.calls[0][0]).toMatch(/\/v1\/me$/);
    expect(f.mock.calls[0][1].headers.Authorization).toBe("Bearer stored");
  });

  it("drops a stored token the server rejects", async () => {
    localStorage.setItem(TOKEN_KEY, "old");
    const f = vi.fn().mockResolvedValueOnce(json({ error: "unauthorized" }, 401));
    expect(await restoreReal(f)).toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("keeps the token when the server is unreachable", async () => {
    localStorage.setItem(TOKEN_KEY, "kept");
    const f = vi.fn().mockRejectedValueOnce(new TypeError("offline"));
    expect(await restoreReal(f)).toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBe("kept");
  });
});
