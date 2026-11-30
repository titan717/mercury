import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

vi.mock("../config", async (orig) => ({ ...(await orig<typeof import("../config")>()), USE_MOCKS: false, API_URL: "http://api.test" }));

import { ServerBanner } from "./ServerBanner";
import { useServer } from "../stores/server";
import { useSession } from "../stores/session";

const user = { id: "u1", username: "asha", display_name: "Asha" };

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("ServerBanner (real mode)", () => {
  it("shows one calm line when /health fails, and Retry restores the saved sign-in", async () => {
    localStorage.setItem("secrets.token", "tok");
    useSession.setState({ token: null, user: null, ready: true });
    let up = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (!up) throw new TypeError("Failed to fetch");
        if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true }), { status: 200 });
        if (url.endsWith("/v1/auth/session")) return new Response("{}", { status: 404 });
        if (url.endsWith("/v1/me")) return new Response(JSON.stringify(user), { status: 200 });
        return new Response("{}", { status: 404 });
      }),
    );
    useServer.setState({ status: "unknown", detail: null });
    render(<ServerBanner />);
    expect(await screen.findByText("Can't reach the server")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use demo mode" })).toBeInTheDocument();

    up = true;
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Retry" }));
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(useServer.getState().status).toBe("ok");
    expect(useSession.getState().token).toBe("tok");
    expect(useSession.getState().user?.username).toBe("asha");
  });
});
