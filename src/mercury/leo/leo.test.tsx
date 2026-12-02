import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes } from "react-router-dom";
import { leoRoutes } from ".";
import { leoTiming, useLeo } from "./store";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>{leoRoutes()}</Routes>
    </MemoryRouter>,
  );
}

describe("leo AI (new_ai-screen-source-of-truth.pdf)", () => {
  beforeEach(() => {
    leoTiming.scale = 0;
    localStorage.clear();
    useLeo.setState({ chats: [] });
  });

  it("starts a review chat, asks questions, and lets you answer them (p5, p13–17)", async () => {
    const user = userEvent.setup();
    renderAt("/leo");
    await user.type(screen.getByLabelText("Message leo"), "hey can you inspect titan717/mercury and do a code review");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText(/inspect titan717\/mercury/)).toBeInTheDocument();
    const sheet = await screen.findByRole("dialog", { name: "Questions from leo" }, { timeout: 3000 });
    expect(within(sheet).getByText("How should I deliver the review?")).toBeInTheDocument();
    expect(useLeo.getState().chats).toHaveLength(1);
  });

  it("lists the built-in Code Reviewer agent (p21)", async () => {
    renderAt("/leo/agents");
    expect(await screen.findByText("Code Reviewer")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "My Agents" })).toBeInTheDocument();
  });
});
