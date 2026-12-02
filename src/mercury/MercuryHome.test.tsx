import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { MercuryHome } from "./MercuryHome";
import { resetSettings } from "../test/utils";

describe("Mercury home", () => {
  beforeEach(() => {
    resetSettings();
  });

  it("renders the empty Chats tab without mascot artwork", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/chats"]}>
        <MercuryHome />
      </MemoryRouter>,
    );

    expect(document.title).toBe("Mercury");
    expect(screen.getByRole("heading", { name: "Mercury" })).toBeInTheDocument();
    expect(screen.getByText("Your story")).toBeInTheDocument();
    expect(screen.getByText("Saved Messages")).toBeInTheDocument();
    expect(screen.getByText("Supercharged by leo")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your chats start here" })).toBeInTheDocument();
    expect(screen.getByText("New messages will appear here.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add friends" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share profile" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ask leo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chats" })).toHaveAttribute("aria-current", "page");
    expect(container.querySelector("img")).toBeNull();
  });

  it("moves the active state between bottom tabs without leaving the screen", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/chats"]}>
        <MercuryHome />
      </MemoryRouter>,
    );

    const chats = screen.getByRole("button", { name: "Chats" });
    const workspace = screen.getByRole("button", { name: "Workspace" });

    await user.click(workspace);

    expect(workspace).toHaveAttribute("aria-current", "page");
    expect(chats).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("heading", { name: "Mercury" })).toBeInTheDocument();
  });
});
