import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { MercuryNotifications } from "./Notifications";
import { MercuryHome } from "./MercuryHome";
import { resetSettings } from "../test/utils";

function renderMercury(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/chats" element={<MercuryHome />} />
        <Route path="/mercury/notifications" element={<MercuryNotifications />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Mercury notifications", () => {
  beforeEach(() => {
    resetSettings();
  });

  it("renders the notification feed without mascot artwork", () => {
    const { container } = renderMercury("/mercury/notifications");

    expect(document.title).toBe("Notifications · Mercury");
    expect(screen.getByRole("heading", { name: "Notifications" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Follow requests/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Featured" })).toBeInTheDocument();
    expect(screen.getByText("_iyvviz_")).toBeInTheDocument();
    expect(screen.getByText("_.aarav._0513")).toBeInTheDocument();
    expect(screen.getByText("swan.7355726")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reply" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Message" })).toHaveLength(3);
    expect(screen.getByRole("img", { name: "Verified" })).toBeInTheDocument();
    expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /See new activity for nijithsudheesh/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Last 7 days" })).toBeInTheDocument();
    expect(screen.getByText("gaurinandan_rashmi_sumesh kumar")).toBeInTheDocument();
    expect(screen.getByText("claudeai")).toBeInTheDocument();
    expect(screen.getByText("spoowhooo")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unmute notifications" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector("img")).toBeNull();
  });

  it("toggles the mute control", async () => {
    const user = userEvent.setup();
    renderMercury("/mercury/notifications");

    await user.click(screen.getByRole("button", { name: "Unmute notifications" }));

    expect(screen.getByRole("button", { name: "Mute notifications" })).toHaveAttribute("aria-pressed", "false");
  });

  it("returns to Chats with the back control", async () => {
    const user = userEvent.setup();
    renderMercury("/mercury/notifications");

    await user.click(screen.getByRole("button", { name: "Back to chats" }));

    expect(screen.getByRole("heading", { name: "Mercury" })).toBeInTheDocument();
    expect(document.title).toBe("Mercury");
  });

  it("opens from the bell on the Chats header", async () => {
    const user = userEvent.setup();
    renderMercury("/chats");

    await user.click(screen.getByRole("button", { name: "Notifications" }));

    expect(screen.getByRole("heading", { name: "Notifications" })).toBeInTheDocument();
    expect(document.title).toBe("Notifications · Mercury");
  });
});
