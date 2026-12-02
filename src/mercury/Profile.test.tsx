import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitForElementToBeRemoved } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { MercuryDockRoom } from "./DockRoom";
import { MercuryProfile } from "./Profile";
import { resetSettings } from "../test/utils";

function renderMercury(initialEntries: string[], initialIndex = initialEntries.length - 1) {
  return render(
    <MemoryRouter initialEntries={initialEntries} initialIndex={initialIndex}>
      <Routes>
        <Route path="/mercury/docks/test-ui" element={<MercuryDockRoom />} />
        <Route path="/mercury/profile/:handle" element={<MercuryProfile />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Mercury profile", () => {
  beforeEach(() => {
    resetSettings();
  });

  it("renders the public profile", () => {
    const { container } = renderMercury(["/mercury/profile/aryankaushik"]);

    expect(document.title).toBe("Aryan Kaushik · Mercury");
    expect(screen.getByRole("heading", { name: /Aryan Kaushik/ })).toBeInTheDocument();
    expect(screen.getByText("@aryankaushik")).toBeInTheDocument();
    expect(screen.getByText("Lord is the only truth")).toBeInTheDocument();
    expect(screen.getByText("India")).toBeInTheDocument();
    expect(screen.getByText("Joined Sep 2025")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Friend" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Media, files and links" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share profile" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Verified" })).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("sends a friend request and returns to the dock", async () => {
    const user = userEvent.setup();
    renderMercury(["/mercury/docks/test-ui", "/mercury/profile/aryankaushik"]);

    const add = screen.getByRole("button", { name: "Add Friend" });
    expect(add).toHaveAttribute("aria-pressed", "false");

    await user.click(add);

    expect(screen.getByRole("button", { name: "Request sent" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByRole("heading", { name: "Test ui" })).toBeInTheDocument();
  });

  it("opens the preview sheet from the dock and closes on Escape", async () => {
    const user = userEvent.setup();
    renderMercury(["/mercury/docks/test-ui"]);

    await user.click(screen.getByRole("button", { name: "View Aryan Kaushik's profile" }));

    expect(screen.getByRole("dialog", { name: "Aryan Kaushik's profile" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Aryan Kaushik/ })).toBeInTheDocument();
    expect(screen.getByText("@aryankaushik")).toBeInTheDocument();
    expect(screen.getByText("Lord is the only truth")).toBeInTheDocument();

    await user.keyboard("{Escape}");

    await waitForElementToBeRemoved(() => screen.queryByRole("dialog", { name: "Aryan Kaushik's profile" }));
  });

  it("opens the full profile from the preview sheet", async () => {
    const user = userEvent.setup();
    renderMercury(["/mercury/docks/test-ui"]);

    await user.click(screen.getByRole("button", { name: "View Aryan Kaushik's profile" }));
    await user.click(screen.getByRole("button", { name: "View Full Profile" }));

    expect(document.title).toBe("Aryan Kaushik · Mercury");
    expect(screen.getByRole("button", { name: "Add Friend" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Media, files and links" })).toBeInTheDocument();
  });
});
