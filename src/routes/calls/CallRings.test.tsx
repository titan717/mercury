import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useCalls } from "../../stores/calls";
import { IncomingCallHost } from "./CallRings";
import { resetSettings } from "../../test/utils";

describe("incoming call", () => {
  beforeEach(() => {
    resetSettings();
    useCalls.setState({ active: null, incoming: null, history: [], starting: false });
  });
  it("rings, then decline records a missed call", () => {
    render(<IncomingCallHost />);
    useCalls.getState().ring({ conversation_id: "c1", kind: "voice", title: "Maya" });
    return screen.findByRole("alertdialog", { name: /incoming voice call from maya/i }).then(() => {
      fireEvent.click(screen.getByLabelText("Decline"));
      expect(useCalls.getState().incoming).toBeNull();
      expect(useCalls.getState().history[0]).toMatchObject({ conversation_id: "c1", outcome: "missed" });
    });
  });
  it("accept starts the call for that conversation", async () => {
    const start = vi.fn().mockResolvedValue(undefined);
    useCalls.setState({ start });
    useCalls.getState().ring({ conversation_id: "c2", kind: "video", title: "Noah" });
    await useCalls.getState().accept();
    // Without a caller peer (dev ring / demo) accepting simply opens a call to that conversation.
    expect(start).toHaveBeenCalledWith({ conversation_id: "c2", kind: "video", title: "Noah" });
    expect(useCalls.getState().incoming).toBeNull();
  });
  it("does not ring while already in a call", () => {
    useCalls.setState({ active: { id: "a" } as never });
    useCalls.getState().ring({ conversation_id: "c3", kind: "voice", title: "Iris" });
    expect(useCalls.getState().incoming).toBeNull();
  });
});
