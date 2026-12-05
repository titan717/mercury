import { describe, expect, it, vi } from "vitest";
import { HttpError } from "./httpError";
import { isMissingRoute } from "./missing";
import { authError, NOT_ON_SERVER } from "./authErrors";
import { pingHealth } from "../stores/server";
import { applyDevSettings, SETTINGS_KEY } from "../config";

describe("isMissingRoute", () => {
  it("detects a backend route 404, not a missing record", () => {
    expect(isMissingRoute(new HttpError(404, "not_found", "Route not found"))).toBe(true);
    expect(isMissingRoute(new HttpError(404, "not_found", "Route POST:/v1/x not found"))).toBe(true);
    expect(isMissingRoute(new HttpError(404, "not_found", "User not found"))).toBe(false);
    expect(isMissingRoute(new HttpError(400, "bad_request", "Route not found"))).toBe(false);
  });
});

describe("authError", () => {
  it("maps backend codes to one friendly line", () => {
    expect(authError(new HttpError(409, "username_taken", "That username is taken"))).toMatch(/taken/);
    expect(authError(new HttpError(400, "weak_password", "x"))).toMatch(/8 characters/);
    expect(authError(new HttpError(400, "invalid_username", "x"))).toMatch(/3 to 24/);
    expect(authError(new HttpError(401, "invalid_credentials", "x"), "login")).toBe("Wrong username, email or password.");
    expect(authError(new HttpError(429, "rate_limited", "x", 30))).toBe("Too many tries. Try again in 30 seconds.");
    expect(authError(new HttpError(401, "unauthorized", "x"), "change-password")).toMatch(/current password/);
    expect(authError(new HttpError(0, "network", "x"))).toMatch(/reach the server/);
    expect(authError(new HttpError(404, "not_found", "Route not found"))).toBe(NOT_ON_SERVER);
    expect(authError(new HttpError(502, "boom", "x"))).toMatch(/server/);
    expect(authError(new HttpError(400, "other", "Plain server text"))).toBe("Plain server text");
  });
});

describe("pingHealth", () => {
  it("reports ok, bad status and network failure", async () => {
    const ok = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    expect(await pingHealth("http://x", 1000, ok)).toEqual({ ok: true, detail: null });
    expect(ok).toHaveBeenCalledWith("http://x/health", expect.anything());
    const bad = vi.fn().mockResolvedValue(new Response("", { status: 503 }));
    expect((await pingHealth("http://x", 1000, bad)).detail).toMatch(/503/);
    const down = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    expect(await pingHealth("http://x", 1000, down)).toEqual({ ok: false, detail: "Can't connect to http://x" });
  });
});

describe("applyDevSettings", () => {
  it("writes URLs into persisted settings and reloads", () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ state: { theme: "dark" }, version: 4 }));
    const reload = vi.fn();
    applyDevSettings({ devUrls: { api: "http://api", ai: "", voice: "" } }, reload);
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY)!);
    expect(s.state).toMatchObject({ theme: "dark", devUrls: { api: "http://api" } });
    expect(s.version).toBe(4);
    expect(reload).toHaveBeenCalled();
  });
});
