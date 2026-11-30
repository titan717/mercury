import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { useChat } from "../stores/chat";
import { ReconnectChip } from "./ReconnectChip";

describe("ReconnectChip", () => {
  it("shows only after the socket drops from online, then hides when back", async () => {
    useChat.setState({ status: "connecting", pending: {} });
    render(<ReconnectChip delay={10} />);
    await act(() => new Promise((r) => setTimeout(r, 30)));
    expect(screen.queryByText(/Reconnecting/)).toBeNull();
    act(() => useChat.setState({ status: "online" }));
    act(() => useChat.setState({ status: "offline" }));
    await act(() => new Promise((r) => setTimeout(r, 30)));
    expect(screen.getByText(/Reconnecting\.\.\./)).toBeInTheDocument();
    act(() => useChat.setState({ status: "online" }));
    await act(() => new Promise((r) => setTimeout(r, 300)));
    expect(screen.queryByText(/Reconnecting/)).toBeNull();
  });
});
