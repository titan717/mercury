import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("../../config", async (orig) => ({ ...(await orig<typeof import("../../config")>()), USE_MOCKS: false }));

import { Login } from "./Login";
import { Welcome } from "./Welcome";

describe("auth against a real server", () => {
  it("hides the demo Google chooser and asks for a username", () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("button", { name: /Continue with Google/ })).toBeNull();
    const box = screen.getByLabelText("Username");
    fireEvent.change(box, { target: { value: "asha@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(/Sign in with your username/)).toBeInTheDocument();
  });

  it("Welcome has no Google button in real mode", () => {
    render(
      <MemoryRouter>
        <Welcome />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("button", { name: /Continue with Google/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
  });
});
