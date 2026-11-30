import { beforeEach, describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { resolveOverride, setThemeOverride, useThemeOverride } from "./themeOverride";
import { accentVars, scopedAccentStyle } from "./theme";
import { useSettings } from "../stores/settings";
import { resetSettings } from "../test/utils";

describe("per-chat and per-Dock themes", () => {
  beforeEach(() => resetSettings({ theme: "dark" }));

  it("stores, merges and clears an override", () => {
    setThemeOverride("chat", "c1", { accent: "signal" });
    setThemeOverride("chat", "c1", { wallpaper: "space" });
    expect(useSettings.getState().chatThemes.c1).toEqual({ accent: "signal", wallpaper: "space" });
    setThemeOverride("chat", "c1", { accent: undefined });
    expect(useSettings.getState().chatThemes.c1).toEqual({ wallpaper: "space" });
    setThemeOverride("chat", "c1", null);
    expect(useSettings.getState().chatThemes).toEqual({});
  });

  it("keeps chat and Dock maps separate", () => {
    setThemeOverride("dock", "d1", { accent: "mint" });
    expect(useSettings.getState().dockThemes.d1).toEqual({ accent: "mint" });
    expect(useSettings.getState().chatThemes).toEqual({});
  });

  it("chat beats Dock, field by field", () => {
    expect(resolveOverride({ accent: "coral" }, { accent: "mint", wallpaper: "moon" })).toEqual({ accent: "coral", wallpaper: "moon" });
    expect(resolveOverride(undefined, undefined)).toEqual({ accent: undefined, wallpaper: undefined });
  });

  it("scopes accent vars to the container style", () => {
    setThemeOverride("dock", "d1", { accent: "signal" });
    const { result } = renderHook(() => useThemeOverride("c-none", "d1"));
    const st = result.current.style as Record<string, string>;
    expect(st["--accent-fill"]).toBe("#1d9bf0");
    expect(st["--on-accent"]).toBe(accentVars("signal", "dark")["--on-accent"]);
    expect(st["--accent-tint"]).toContain("var(--accent)");
    expect(result.current.active).toBe(true);
  });

  it("no override means no inline style", () => {
    const { result } = renderHook(() => useThemeOverride("c1", "d1"));
    expect(result.current.style).toBeUndefined();
    expect(result.current.active).toBe(false);
    expect(scopedAccentStyle(undefined, "dark")).toBeUndefined();
  });

  it("follows the light theme ink", () => {
    expect(accentVars("g-ember", "light")["--accent"]).toBe("#c2410c");
    expect(accentVars("g-ember", "dark")["--accent"]).toBe("#ff8a3d");
  });
});
