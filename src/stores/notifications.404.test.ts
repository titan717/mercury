import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../lib/httpError";

// Real-mode backend without the endpoints yet: every call answers 404.
vi.mock("../lib/api", async (orig) => {
  const real = await orig<typeof import("../lib/api")>();
  return { ...real, apiRaw: vi.fn(() => Promise.reject(new HttpError(404, "not_found", "Not found"))) };
});

describe("notifications on a backend without the endpoints", () => {
  it("degrades to an empty, unavailable feed instead of throwing", async () => {
    const { useNotifications } = await import("./notifications");
    await expect(useNotifications.getState().load()).resolves.toBeUndefined();
    const s = useNotifications.getState();
    expect(s.items).toEqual([]);
    expect(s.unavailable).toBe(true);
    expect(s.error).toBeNull();
    await expect(useNotifications.getState().markRead()).resolves.toBeUndefined();
    await expect(useNotifications.getState().remove("x")).resolves.toBeUndefined();
    await useNotifications.getState().refreshCount();
    expect(useNotifications.getState().unread).toBe(0);
  });
});
