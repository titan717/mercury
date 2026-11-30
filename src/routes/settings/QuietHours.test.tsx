import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { NotificationsScreen } from "./Other";
import { renderAt, resetSettings, signInDemo } from "../../test/utils";
import { useSettings } from "../../stores/settings";

describe("Quiet hours settings", () => {
  beforeEach(() => {
    signInDemo();
    resetSettings();
  });

  it("toggles quiet hours and edits the window", () => {
    renderAt(<NotificationsScreen />, "/settings/notifications");
    const from = screen.getByLabelText("Quiet hours start") as HTMLInputElement;
    expect(from).toBeDisabled();
    fireEvent.click(screen.getByRole("switch", { name: "Quiet hours" }));
    expect(useSettings.getState().quietHours.enabled).toBe(true);
    expect(from).not.toBeDisabled();
    fireEvent.change(from, { target: { value: "23:30" } });
    fireEvent.change(screen.getByLabelText("Quiet hours end"), { target: { value: "06:15" } });
    expect(useSettings.getState().quietHours).toEqual({ enabled: true, from: "23:30", to: "06:15" });
  });
});
