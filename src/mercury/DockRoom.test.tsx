import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitForElementToBeRemoved } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { MercuryDockRoom } from "./DockRoom";
import { MercuryHome } from "./MercuryHome";
import { resetSettings } from "../test/utils";

function renderMercury(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/chats" element={<MercuryHome />} />
        <Route path="/mercury/docks/test-ui" element={<MercuryDockRoom />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Mercury dock room", () => {
  beforeEach(() => {
    resetSettings();
  });

  it("renders the dock room with the settings tip", () => {
    const { container } = renderMercury("/mercury/docks/test-ui");

    expect(document.title).toBe("Test ui · Mercury");
    expect(screen.getByRole("heading", { name: "Test ui" })).toBeInTheDocument();
    expect(screen.getByText("1 member")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Invite" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start a call" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search messages" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dock options" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("dialog", { name: "Dock settings" })).toBeInTheDocument();
    expect(
      screen.getByText("Manage your dock here: immersive videos, who can join, moderation and more."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Got it" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Message...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Record a voice message" })).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("dismisses the tip and focuses the composer", async () => {
    const user = userEvent.setup();
    renderMercury("/mercury/docks/test-ui");

    await user.click(screen.getByRole("button", { name: "Got it" }));

    await waitForElementToBeRemoved(() => screen.queryByRole("dialog", { name: "Dock settings" }));
    expect(screen.getByPlaceholderText("Message...")).toHaveFocus();
    expect(screen.getByRole("button", { name: "Dock options" })).toHaveAttribute("aria-expanded", "false");
  });

  it("sends a message and returns to the empty composer", async () => {
    const user = userEvent.setup();
    renderMercury("/mercury/docks/test-ui");

    await user.click(screen.getByRole("button", { name: "Got it" }));
    const input = screen.getByPlaceholderText("Message...");
    await user.type(input, "Hey");

    expect(screen.getByRole("button", { name: "Send message" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "AI tools" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record a voice message" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Send message" }));

    expect(screen.getByText("Hey")).toBeInTheDocument();
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("7:16 AM")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Read" })).toBeInTheDocument();
    expect(input).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Send message" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Record a voice message" })).toBeInTheDocument();
  });

  it("reopens the settings tip from the dock options", async () => {
    const user = userEvent.setup();
    renderMercury("/mercury/docks/test-ui");

    await user.click(screen.getByRole("button", { name: "Got it" }));
    await waitForElementToBeRemoved(() => screen.queryByRole("dialog", { name: "Dock settings" }));
    await user.click(screen.getByRole("button", { name: "Dock options" }));

    expect(screen.getByRole("dialog", { name: "Dock settings" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dock options" })).toHaveAttribute("aria-expanded", "true");
  });

  it("opens from the Docks tab and returns to Chats", async () => {
    const user = userEvent.setup();
    renderMercury("/chats");

    await user.click(screen.getByRole("button", { name: "Docks" }));

    expect(screen.getByRole("heading", { name: "Test ui" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back to chats" }));

    expect(screen.getByRole("heading", { name: "Mercury" })).toBeInTheDocument();
  });
});
