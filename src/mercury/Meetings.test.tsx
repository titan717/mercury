import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { MercuryMeetings } from "./Meetings";
import { MercuryHome } from "./MercuryHome";
import { resetSettings } from "../test/utils";

function renderMeetings() {
  return render(
    <MemoryRouter initialEntries={["/meetings"]}>
      <Routes>
        <Route path="/chats" element={<MercuryHome />} />
        <Route path="/meetings" element={<MercuryMeetings />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Mercury meetings", () => {
  beforeEach(() => {
    resetSettings();
  });

  it("renders the meetings hub with the three room actions", () => {
    renderMeetings();

    expect(document.title).toBe("Meetings · Mercury");
    expect(screen.getByRole("heading", { name: "Meetings" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New meeting" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join a meeting" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Schedule a meeting" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Recent" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Missed" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Yesterday")).toBeInTheDocument();
    expect(screen.getByText("Mercury meeting")).toBeInTheDocument();
    expect(screen.getByText("Ended Fri, 27 Nov · Your room")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All call history" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Meetings" })).toHaveAttribute("aria-current", "page");
  });

  it("filters the recent list down to missed meetings", async () => {
    const user = userEvent.setup();
    renderMeetings();

    await user.click(screen.getByRole("button", { name: "Missed" }));

    expect(screen.getByRole("button", { name: "Missed" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText("Mercury meeting")).not.toBeInTheDocument();
    expect(screen.getByText("No missed meetings")).toBeInTheDocument();
    expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
  });

  it("returns to Chats from the bottom navigation", async () => {
    const user = userEvent.setup();
    renderMeetings();

    await user.click(screen.getByRole("button", { name: "Chats" }));

    expect(screen.getByRole("heading", { name: "Mercury" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chats" })).toHaveAttribute("aria-current", "page");
    expect(document.title).toBe("Mercury");
  });
});
