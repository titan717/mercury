import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { Btn, useAction } from "./kit";

describe("Btn", () => {
  it("states why it is disabled and ignores clicks, but stays focusable", () => {
    const onClick = vi.fn();
    render(
      <Btn onClick={onClick} disabledReason="Enter a username first">
        Continue
      </Btn>,
    );
    const b = screen.getByRole("button", { name: "Continue" });
    expect(b).toHaveAttribute("aria-disabled", "true");
    expect(b).not.toBeDisabled();
    expect(b).toHaveAccessibleDescription("Enter a username first");
    fireEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps the label in the DOM while busy so the width holds", () => {
    render(<Btn busy>Save changes</Btn>);
    const b = screen.getByRole("button", { name: "Save changes" });
    expect(b).toHaveAttribute("data-state", "busy");
    expect(b).toHaveAttribute("aria-busy", "true");
    expect(b.querySelector(".m-spin")).not.toBeNull();
  });
});

describe("useAction", () => {
  it("goes busy, then success, and reports errors with a fresh shake", async () => {
    const { result } = renderHook(() => useAction());
    await act(async () => {
      await result.current.run(async () => 1);
    });
    expect(result.current.status).toBe("success");
    await act(async () => {
      await result.current.run(async () => {
        throw new Error("No network");
      });
    });
    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("No network");
    const k = result.current.btn.shakeKey;
    act(() => result.current.fail("Again"));
    expect(result.current.btn.shakeKey).toBe(k + 1);
  });
});
