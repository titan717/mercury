import { describe, expect, it } from "vitest";
import { decodePreset, encodePreset, presetFrom, PRESET_PREFIX, type ThemePreset } from "./themeCode";
import { SETTINGS_DEFAULTS } from "../stores/settings";

const base: ThemePreset = presetFrom(SETTINGS_DEFAULTS);

describe("shareable theme codes", () => {
  it("round-trips the defaults and stays short", () => {
    const code = encodePreset(base);
    expect(code.startsWith(`${PRESET_PREFIX}.`)).toBe(true);
    expect(code.length).toBeLessThan(90);
    expect(code).toMatch(/^S1\.[A-Za-z0-9_-]+$/);
    expect(decodePreset(code)).toEqual({ ok: true, preset: base });
  });

  it("round-trips a fully customised look with a custom colour", () => {
    const p: ThemePreset = { ...base, theme: "black", accent: "custom:#12ab34", bubbleStyle: "outline", density: "compact", radiusScale: 0.5, fontScale: 1.2, avatarShape: "circle", navLayout: "rail", mascotMotion: "calm", font: "general", wallpaper: "space" };
    const r = decodePreset(encodePreset(p));
    expect(r).toEqual({ ok: true, preset: p });
  });

  it("drops device-only photo wallpapers", () => {
    expect(presetFrom({ ...SETTINGS_DEFAULTS, wallpaper: "photo" }).wallpaper).toBe("default");
  });

  it("tolerates surrounding whitespace and line breaks", () => {
    const code = encodePreset(base);
    expect(decodePreset(`  ${code.slice(0, 10)}\n${code.slice(10)} `).ok).toBe(true);
  });

  const enc = (arr: unknown) => `S1.${btoa(JSON.stringify(arr)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
  const good = [0, "g-ember", 0, 1, 1, 1, 0, 0, 0, 0, "default"];

  it.each([
    ["empty", ""],
    ["wrong prefix", "S2.abc"],
    ["not base64 json", "S1.%%%"],
    ["garbage json", "S1.bm90IGpzb24"],
    ["object instead of array", enc({ a: 1 })],
    ["too few fields", enc(good.slice(0, 5))],
    ["radius out of range", enc(Object.assign([...good], { 4: 3 }))],
    ["font scale out of range", enc(Object.assign([...good], { 5: 0.5 }))],
    ["bad enum", enc(Object.assign([...good], { 2: 9 }))],
    ["non-integer enum", enc(Object.assign([...good], { 0: 0.5 }))],
    ["extra dot", `${enc(good)}.x`],
  ])("rejects %s", (_, code) => {
    const r = decodePreset(code);
    expect(r.ok).toBe(false);
  });

  it("rejects retired accents with a specific message", () => {
    const r = decodePreset(enc(Object.assign([...good], { 1: "g-midnight" })));
    expect(r).toEqual({ ok: false, error: expect.stringMatching(/colour/) });
  });

  it("falls back to the default wallpaper for unknown ids", () => {
    const r = decodePreset(enc(Object.assign([...good], { 10: "nope" })));
    expect(r.ok && r.preset.wallpaper).toBe("default");
  });
});
