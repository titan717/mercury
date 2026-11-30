import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsPage } from "./SettingsPage";
import { renderAt, resetSettings, signInDemo } from "../../test/utils";
import { useSettings } from "../../stores/settings";
import { encodePreset, presetFrom } from "../../lib/themeCode";
import { SETTINGS_DEFAULTS } from "../../stores/settings";

const open = () => renderAt(<SettingsPage />, "/settings/appearance", "/settings/*");

describe("Appearance studio", () => {
  beforeEach(() => {
    signInDemo();
    resetSettings();
  });

  it("shows the live preview with real bubbles", () => {
    const { container } = open();
    const pv = container.querySelector(".st-preview")!;
    expect(pv).toBeTruthy();
    expect(pv.querySelectorAll(".bubble.bubble-in").length).toBeGreaterThan(0);
    expect(pv.querySelectorAll(".bubble.bubble-out").length).toBeGreaterThan(0);
    expect(within(pv as HTMLElement).getByText("Obviously")).toBeInTheDocument();
  });

  it("theme applies instantly (wipe falls back without view transitions)", async () => {
    open();
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Theme" })).getByRole("radio", { name: "Light" }));
    expect(useSettings.getState().theme).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("accent preset writes the accent vars on <html>", async () => {
    open();
    await userEvent.click(screen.getByRole("radio", { name: "Signal" }));
    expect(useSettings.getState().accent).toBe("signal");
    expect(document.documentElement.style.getPropertyValue("--accent-fill")).toBe("#1d9bf0");
  });

  it("bubbles, density, avatar, navigation and mascot update the store", async () => {
    open();
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Bubbles" })).getByRole("radio", { name: /Outline/ }));
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Density" })).getByRole("radio", { name: "Cozy" }));
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Avatar shape" })).getByRole("radio", { name: "Circle" }));
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Navigation" })).getByRole("radio", { name: /Rail/ }));
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Mascot motion" })).getByRole("radio", { name: "Calm" }));
    const s = useSettings.getState();
    expect([s.bubbleStyle, s.density, s.avatarShape, s.navLayout, s.mascotMotion]).toEqual(["outline", "cozy", "circle", "rail", "calm"]);
  });

  it("sliders set radius and text scale", () => {
    open();
    fireEvent.change(screen.getByRole("slider", { name: "Corner roundness" }), { target: { value: "1.5" } });
    fireEvent.change(screen.getByRole("slider", { name: "Text size" }), { target: { value: "0.9" } });
    expect(useSettings.getState().radiusScale).toBe(1.5);
    expect(useSettings.getState().fontScale).toBe(0.9);
  });

  it("shows the current theme code and imports a friend's", async () => {
    open();
    expect(screen.getByLabelText("Your theme code").textContent).toBe(encodePreset(presetFrom(SETTINGS_DEFAULTS)));
    const friend = encodePreset({ ...presetFrom(SETTINGS_DEFAULTS), theme: "black", accent: "mint", bubbleStyle: "sharp", radiusScale: 0.6 });
    await userEvent.type(screen.getByLabelText("Theme code to import"), friend);
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    const s = useSettings.getState();
    expect([s.theme, s.accent, s.bubbleStyle, s.radiusScale]).toEqual(["black", "mint", "sharp", 0.6]);
  });

  it("rejects a bad code with a one-line error and changes nothing", async () => {
    open();
    await userEvent.type(screen.getByLabelText("Theme code to import"), "S1.nope");
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/doesn’t look like/);
    expect(useSettings.getState().accent).toBe(SETTINGS_DEFAULTS.accent);
  });

  it("links to the notification settings", () => {
    const { container } = open();
    expect(container.querySelector('.studio a.st-link[href="/settings/notifications"]')).toHaveTextContent("Notifications");
  });
});
