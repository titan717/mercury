import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { Toaster } from "./Toaster";
import { TOAST_MS, toast, useToasts } from "../stores/toast";
import { resetSettings } from "../test/utils";

describe("Toaster", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetSettings({ reduceMotion: true });
    useToasts.setState({ toasts: [] });
  });
  afterEach(() => vi.useRealTimers());

  it("shows one quiet line with a status dot, no icon and no close button", () => {
    render(<Toaster />);
    act(() => void toast.success("Saved\n  for later"));
    const t = screen.getByTestId("toast");
    expect(t).toHaveTextContent("Saved for later");
    expect(t).toHaveClass("toast-success");
    expect(t.querySelector(".toast-dot")).not.toBeNull();
    expect(t.querySelector("svg")).toBeNull();
    expect(t.querySelector("button")).toBeNull();
    expect(t).toHaveAttribute("role", "status");
  });

  it("maps kinds to dots and errors to alerts", () => {
    render(<Toaster />);
    act(() => {
      toast.warn("Heads up");
      toast.error("Nope");
    });
    const [w, e] = screen.getAllByTestId("toast");
    expect(w).toHaveClass("toast-warning");
    expect(e).toHaveClass("toast-error");
    expect(e).toHaveAttribute("role", "alert");
  });

  it("auto-dismisses after 3s and keeps at most three", () => {
    act(() => {
      for (const s of ["a", "b", "c", "d"]) toast.info(s);
    });
    expect(useToasts.getState().toasts.map((t) => t.text)).toEqual(["b", "c", "d"]);
    act(() => void vi.advanceTimersByTime(TOAST_MS - 10));
    expect(useToasts.getState().toasts).toHaveLength(3);
    act(() => void vi.advanceTimersByTime(20));
    expect(useToasts.getState().toasts).toHaveLength(0);
    expect(TOAST_MS).toBe(3000);
  });

  it("does not stack duplicates", () => {
    act(() => {
      toast.info("Copied");
      toast.info("Copied");
    });
    expect(useToasts.getState().toasts).toHaveLength(1);
  });

  it("keeps the toast() API shape", () => {
    expect(Object.keys(toast).sort()).toEqual(["error", "info", "success", "warn"]);
  });
});
