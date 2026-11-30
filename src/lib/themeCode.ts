/**
 * Shareable appearance presets: a short code (base64url of compact JSON) that carries the look,
 * never personal data. Photo wallpapers stay on the device, so they are not part of a code.
 */
import { ALL_ACCENTS, WALLPAPERS, type FontChoice, type ThemeMode } from "./theme";
import type { AvatarShape, BubbleStyle, Density, MascotMotion, NavLayout, SettingsState } from "../stores/settings";

export interface ThemePreset {
  theme: ThemeMode;
  accent: string;
  bubbleStyle: BubbleStyle;
  density: Density;
  radiusScale: number;
  fontScale: number;
  avatarShape: AvatarShape;
  navLayout: NavLayout;
  mascotMotion: MascotMotion;
  font: FontChoice;
  wallpaper: string;
}

export const PRESET_PREFIX = "S1";
const THEMES: ThemeMode[] = ["system", "light", "dark", "black"];
const BUBBLES: BubbleStyle[] = ["round", "soft", "sharp", "outline"];
const DENSITIES: Density[] = ["compact", "default", "cozy"];
const AVATARS: AvatarShape[] = ["squircle", "circle"];
const NAVS: NavLayout[] = ["auto", "bottom", "rail"];
const MASCOT: MascotMotion[] = ["full", "calm", "off"];
const FONTS: FontChoice[] = ["system", "general"];

export const presetFrom = (s: Pick<SettingsState, keyof ThemePreset>): ThemePreset => ({
  theme: s.theme,
  accent: s.accent,
  bubbleStyle: s.bubbleStyle,
  density: s.density,
  radiusScale: s.radiusScale,
  fontScale: s.fontScale,
  avatarShape: s.avatarShape,
  navLayout: s.navLayout,
  mascotMotion: s.mascotMotion,
  font: s.font,
  wallpaper: s.wallpaper === "photo" ? "default" : s.wallpaper,
});

const toB64url = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => {
  const b = s.replace(/-/g, "+").replace(/_/g, "/");
  return decodeURIComponent(escape(atob(b + "===".slice((b.length + 3) % 4))));
};
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Encode a preset: `S1.<base64url json>` with one-letter keys and enum indexes to stay short. */
export function encodePreset(p: ThemePreset): string {
  const accent = p.accent.startsWith("custom:") ? p.accent.slice(7) : p.accent;
  const j = [
    THEMES.indexOf(p.theme),
    accent,
    BUBBLES.indexOf(p.bubbleStyle),
    DENSITIES.indexOf(p.density),
    round2(p.radiusScale),
    round2(p.fontScale),
    AVATARS.indexOf(p.avatarShape),
    NAVS.indexOf(p.navLayout),
    MASCOT.indexOf(p.mascotMotion),
    FONTS.indexOf(p.font),
    p.wallpaper,
  ];
  return `${PRESET_PREFIX}.${toB64url(JSON.stringify(j))}`;
}

export type DecodeResult = { ok: true; preset: ThemePreset } | { ok: false; error: string };

const pick = <T>(list: T[], i: unknown): T | undefined => (Number.isInteger(i) ? list[i as number] : undefined);
const inRange = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

/** Decode and validate a code. Never throws; unknown or malformed input gives a one-line error. */
export function decodePreset(code: string): DecodeResult {
  const bad = { ok: false as const, error: "That code doesn’t look like a Secrets theme" };
  const raw = code.trim().replace(/\s+/g, "");
  const [prefix, body, ...rest] = raw.split(".");
  if (prefix !== PRESET_PREFIX || !body || rest.length || body.length > 400) return bad;
  let j: unknown;
  try {
    j = JSON.parse(fromB64url(body));
  } catch {
    return bad;
  }
  if (!Array.isArray(j) || j.length !== 11) return bad;
  const [t, acc, b, d, r, f, av, nav, m, fo, w] = j as unknown[];
  const theme = pick(THEMES, t);
  const bubbleStyle = pick(BUBBLES, b);
  const density = pick(DENSITIES, d);
  const avatarShape = pick(AVATARS, av);
  const navLayout = pick(NAVS, nav);
  const mascotMotion = pick(MASCOT, m);
  const font = pick(FONTS, fo);
  if (!theme || !bubbleStyle || !density || !avatarShape || !navLayout || !mascotMotion || !font) return bad;
  if (!inRange(r, 0.5, 1.5) || !inRange(f, 0.9, 1.2)) return bad;
  if (typeof acc !== "string" || typeof w !== "string") return bad;
  let accent: string;
  if (/^#[0-9a-f]{6}$/i.test(acc)) accent = `custom:${acc.toLowerCase()}`;
  else if (ALL_ACCENTS.some((a) => a.id === acc)) accent = acc;
  else return { ok: false, error: "That theme uses a colour this version doesn’t have" };
  const wallpaper = WALLPAPERS.some((x) => x.id === w) ? w : "default";
  return { ok: true, preset: { theme, accent, bubbleStyle, density, radiusScale: r as number, fontScale: f as number, avatarShape, navLayout, mascotMotion, font, wallpaper } };
}
