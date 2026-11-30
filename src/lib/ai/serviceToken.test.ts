import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../httpError";

const apiMock = vi.fn();
vi.mock("../api", () => ({ api: (...a: unknown[]) => apiMock(...a) }));

import { getServiceToken, resetServiceToken } from "./serviceToken";
import { useSession } from "../../stores/session";

describe("getServiceToken", () => {
  beforeEach(() => {
    apiMock.mockReset();
    resetServiceToken();
    useSession.setState({ token: "t", user: { id: "u1" } as never, ready: true });
  });

  it("fetches once and caches until shortly before expiry", async () => {
    apiMock.mockResolvedValue({ token: "svc", expires_in: 300 });
    expect(await getServiceToken(0)).toBe("svc");
    expect(await getServiceToken(200_000)).toBe("svc");
    expect(apiMock).toHaveBeenCalledTimes(1);
    expect(apiMock).toHaveBeenCalledWith("POST /v1/auth/service-token");
    await getServiceToken(280_000);
    expect(apiMock).toHaveBeenCalledTimes(2);
  });

  it("is gracefully absent when the route is missing, and stops asking", async () => {
    apiMock.mockRejectedValue(new HttpError(404, "not_found", "Route not found"));
    expect(await getServiceToken()).toBeNull();
    expect(await getServiceToken()).toBeNull();
    expect(apiMock).toHaveBeenCalledTimes(1);
  });

  it("returns null when signed out", async () => {
    useSession.setState({ token: null });
    expect(await getServiceToken()).toBeNull();
    expect(apiMock).not.toHaveBeenCalled();
  });
});
