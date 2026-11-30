import { describe, expect, it, vi } from "vitest";
import { restoreReal, TOKEN_KEY } from "./session";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const user = { id: "u1", username: "ava", display_name: "Ava" };

describe("restoreReal", () => {
  it("uses the cookie session when /v1/auth/session answers", async () => {
    const f = vi.fn().mockResolvedValueOnce(json({ user, token: "t1", device_id: "d" }));
    expect(await restoreReal(f)).toEqual({ user, token: "t1" });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("falls back to the stored bearer token when the session route is missing", async () => {
    localStorage.setItem(TOKEN_KEY, "stored");
    const f = vi.fn().mockResolvedValueOnce(json({ error: "not_found", message: "Route not found" }, 404)).mockResolvedValueOnce(json(user));
    expect(await restoreReal(f)).toEqual({ user, token: "stored" });
    expect(f.mock.calls[1][0]).toMatch(/\/v1\/me$/);
    expect(f.mock.calls[1][1].headers.Authorization).toBe("Bearer stored");
  });

  it("drops a stored token the server rejects", async () => {
    localStorage.setItem(TOKEN_KEY, "old");
    const f = vi.fn().mockResolvedValueOnce(json({}, 404)).mockResolvedValueOnce(json({ error: "unauthorized" }, 401));
    expect(await restoreReal(f)).toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("returns null with no session and no token", async () => {
    const f = vi.fn().mockRejectedValueOnce(new TypeError("offline"));
    expect(await restoreReal(f)).toBeNull();
  });
});
