import { beforeEach, describe, expect, it } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderAt, resetSettings, signInDemo } from "../../test/utils";
import { useChat } from "../../stores/chat";
import { useUi } from "../../stores/ui";
import { useSettings } from "../../stores/settings";
import { QuickSwitcher, buildSwitcherItems } from "./QuickSwitcher";
import { useLocation } from "react-router-dom";

function Where() {
  const l = useLocation();
  return <div data-testid="where">{l.pathname + l.search}</div>;
}

const ui = (
  <>
    <QuickSwitcher />
    <Where />
  </>
);

describe("Quick switcher (Cmd/Ctrl+K)", () => {
  beforeEach(async () => {
    signInDemo();
    resetSettings();
    useUi.setState({ switcherOpen: false, newChat: null });
    await useChat.getState().loadConversations();
  });

  it("opens with Ctrl+K and Cmd+K, closes with Escape", async () => {
    renderAt(ui);
    expect(screen.queryByRole("dialog", { name: "Quick switcher" })).toBeNull();
    await userEvent.keyboard("{Control>}k{/Control}");
    expect(await screen.findByRole("dialog", { name: "Quick switcher" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Quick switcher" })).toBeNull());
    await userEvent.keyboard("{Meta>}k{/Meta}");
    expect(await screen.findByRole("dialog", { name: "Quick switcher" })).toBeInTheDocument();
  });

  it("fuzzy-finds a page command and navigates on Enter", async () => {
    renderAt(ui, "/home");
    act(() => useUi.getState().setSwitcherOpen(true));
    const input = await screen.findByRole("combobox");
    await userEvent.type(input, "vlt");
    expect(screen.getAllByRole("option")[0]).toHaveTextContent("Go to Vault");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("where")).toHaveTextContent("/vault");
  });

  it("jumps to a chat with arrows + Enter", async () => {
    renderAt(ui, "/home");
    act(() => useUi.getState().setSwitcherOpen(true));
    const options = await screen.findAllByRole("option");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowUp}{Enter}");
    expect(screen.getByTestId("where").textContent).toMatch(/^\/chats\//);
  });

  it("runs commands: new message and toggle theme", async () => {
    renderAt(ui);
    act(() => useUi.getState().setSwitcherOpen(true));
    await userEvent.type(await screen.findByRole("combobox"), "new message{Enter}");
    expect(useUi.getState().newChat).toBe("dm");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Quick switcher" })).toBeNull());

    document.documentElement.dataset.theme = "dark";
    act(() => useUi.getState().setSwitcherOpen(true));
    await userEvent.type(await screen.findByRole("combobox"), "toggle theme{Enter}");
    expect(useSettings.getState().theme).toBe("light");
  });

  it("shows an empty line when nothing matches", async () => {
    renderAt(ui);
    act(() => useUi.getState().setSwitcherOpen(true));
    await userEvent.type(await screen.findByRole("combobox"), "qqqqzzzz");
    expect(screen.getByText(/No matches/)).toBeInTheDocument();
  });

  it("indexes chats, people, docks and commands", () => {
    const items = buildSwitcherItems({ conversations: useChat.getState().conversations, users: useChat.getState().users, docks: [], meId: "x" });
    const kinds = new Set(items.map((i) => i.kind));
    expect(kinds.has("chat")).toBe(true);
    expect(kinds.has("command")).toBe(true);
    expect(items.some((i) => i.label === "Toggle theme")).toBe(true);
  });
});
