export type ThemeMode = "system" | "light" | "dark" | "black";

export interface Accent {
  id: string;
  name: string;
  /** primary color (top stop for gradients) */
  c1: string;
  /** second stop for gradients; equals c1 for solids */
  c2: string;
  gradient?: boolean;
  /** Follows the theme: white on dark themes, black on light. */
  mono?: boolean;
  /** Readable tint for text/icons, per theme family. Falls back to an automatic AA-safe tint. */
  ink?: { dark: string; light: string };
}

/** Solid presets: warm and neutral only. The custom colour picker still allows any hue. */
export const SOLID_ACCENTS: Accent[] = [
  { id: "mono", name: "Mono", c1: "#ffffff", c2: "#444444", mono: true },
  { id: "solar", name: "Solar", c1: "#ffc040", c2: "#ffc040" },
  { id: "coral", name: "Coral", c1: "#ff5a3c", c2: "#ff5a3c" },
  { id: "orange", name: "Orange", c1: "#fe711d", c2: "#fe711d" },
  { id: "signal", name: "Signal", c1: "#1d9bf0", c2: "#1d9bf0" },
  { id: "mint", name: "Mint", c1: "#00ba7c", c2: "#00ba7c" },
];

/** Gradient presets. Ember is first so unknown ids fall back to it. */
export const GRADIENT_ACCENTS: Accent[] = [
  { id: "g-ember", name: "Ember", c1: "#ff8a2a", c2: "#fe5a1b", gradient: true, ink: { dark: "#ff8a3d", light: "#c2410c" } },
  { id: "g-sun", name: "Sun", c1: "#ffe080", c2: "#ffa040", gradient: true },
  { id: "g-sea", name: "Sea", c1: "#05e0f7", c2: "#40b2fd", gradient: true },
  { id: "g-spring", name: "Spring", c1: "#a4f125", c2: "#1ee7a5", gradient: true },
];

export const DEFAULT_ACCENT = "g-ember";
export const ALL_ACCENTS = [...SOLID_ACCENTS, ...GRADIENT_ACCENTS];
/** Ids from older builds that are no longer offered (migrated to DEFAULT_ACCENT). */
export const RETIRED_ACCENTS = ["g-midnight", "g-secrets", "periwinkle", "lavender", "orchid", "purple", "magenta", "blush", "g-candy"];

const HEX = /^#[0-9a-f]{6}$/i;
/** Custom colours ("My Colors") are stored as `custom:#rrggbb`. */
export const customAccent = (hex: string): Accent => ({ id: `custom:${hex.toLowerCase()}`, name: hex.toUpperCase(), c1: hex, c2: hex });

export const findAccent = (id: string | null | undefined): Accent => {
  if (id?.startsWith("custom:") && HEX.test(id.slice(7))) return customAccent(id.slice(7));
  return ALL_ACCENTS.find((a) => a.id === id) ?? GRADIENT_ACCENTS[0];
};

/** Swatch / fill CSS. */
export const accentCss = (a: Accent) =>
  a.mono ? `linear-gradient(90deg, ${a.c1} 50%, ${a.c2} 50%)` : a.gradient ? `linear-gradient(135deg, ${a.c1}, ${a.c2})` : a.c1;

/** Relative luminance (WCAG) of #rrggbb. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/**
 * Accent used for text, icons and tints: the accent itself when it reads at AA (4.5:1) on the
 * theme background, otherwise mixed toward white (dark themes) or black (light) until it does.
 */
export function accentInk(a: Accent, bg: string, light: boolean): string {
  if (a.ink) return light ? a.ink.light : a.ink.dark;
  const base = a.gradient ? mixHex(a.c1, a.c2, 0.5) : a.c1;
  const toward = light ? "#000000" : "#ffffff";
  for (let t = 0; t <= 1; t += 0.05) {
    const c = mixHex(base, toward, t);
    // 4.85 leaves headroom so the ink also clears AA on raised surfaces, not just the page bg.
    if (contrast(c, bg) >= 4.85) return c;
  }
  return toward;
}

/** Warm near-black used for text on bright fills (Ember: 7.1:1). */
export const ON_DARK_INK = "#120a05";
/** Text colour on top of an accent fill: warm near-black or white, whichever has more contrast. */
export const onColor = (hex: string) => (contrast(hex, ON_DARK_INK) >= contrast(hex, "#ffffff") ? ON_DARK_INK : "#ffffff");
/** Midpoint of an accent fill (gradients are judged by their middle stop). */
export const fillMid = (a: Accent) => (a.gradient ? mixHex(a.c1, a.c2, 0.5) : a.c1);

export function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

export interface Wallpaper { id: string; name: string; css: string }
/** Chat wallpapers (blueprint p6 grid). Photo tiles are drawn with CSS so no third-party photos ship. */
export const WALLPAPERS: Wallpaper[] = [
  { id: "default", name: "Default", css: "radial-gradient(circle at 1px 1px, color-mix(in oklab, var(--text) 9%, transparent) 1px, transparent 0) 0 0 / 22px 22px" },
  { id: "ember", name: "Ember", css: "radial-gradient(120% 60% at 50% 110%, rgba(254,113,29,.28), transparent 60%), #0b0a09" },
  { id: "space", name: "Space", css: "radial-gradient(1px 1px at 20px 30px, rgba(255,255,255,.55), transparent), radial-gradient(1px 1px at 120px 80px, rgba(255,255,255,.4), transparent), radial-gradient(1.5px 1.5px at 60px 150px, rgba(255,255,255,.5), transparent), radial-gradient(1px 1px at 170px 170px, rgba(255,255,255,.35), transparent) 0 0 / 200px 200px, #050507" },
  { id: "anime", name: "Anime ride", css: "linear-gradient(180deg, #8ec5ff 0%, #cfe8ff 28%, #6fae5a 30%, #3f7d3a 60%, #c99a47 61%, #8a6a32 100%)" },
  { id: "cozy", name: "Cozy night", css: "radial-gradient(60px 60px at 50% 8%, rgba(255,214,150,.55), transparent 70%), linear-gradient(180deg, #1e2a55 0%, #0e1530 55%, #070a18 100%)" },
  { id: "xmas-pink", name: "Xmas pink", css: "radial-gradient(14px 40px at 30% 60%, #f6c6d0 60%, transparent 62%), radial-gradient(14px 40px at 60% 58%, #f3b8c6 60%, transparent 62%), radial-gradient(14px 40px at 85% 62%, #f6c6d0 60%, transparent 62%), linear-gradient(180deg, #fff3f4, #fbe4e8)" },
  { id: "xmas", name: "Xmas", css: "radial-gradient(10px 10px at 20% 30%, #ffe08a, transparent 70%), radial-gradient(8px 8px at 70% 20%, #ffd36b, transparent 70%), radial-gradient(9px 9px at 50% 70%, #ffcd5c, transparent 70%), radial-gradient(40px 40px at 30% 80%, #b3131b, transparent 70%), linear-gradient(160deg, #1d3b1a, #0b1a0b)" },
  { id: "cottage", name: "Snowy cottage", css: "radial-gradient(70px 50px at 50% 60%, rgba(255,190,90,.8), transparent 70%), linear-gradient(180deg, #24324f 0%, #3b3d58 45%, #d9dce6 75%, #f4f5f9 100%)" },
  { id: "window", name: "Christmas window", css: "linear-gradient(90deg, transparent 47%, #2a1a10 47% 53%, transparent 53%), radial-gradient(60px 80px at 30% 60%, rgba(255,170,80,.6), transparent 70%), linear-gradient(180deg, #2c3d66, #6a4a32)" },
  { id: "lake", name: "Starry lake", css: "radial-gradient(1px 1px at 30px 20px, #fff, transparent), radial-gradient(1px 1px at 90px 50px, #fff, transparent) 0 0 / 120px 120px, linear-gradient(180deg, #0b0a09 0%, #3a1a0c 45%, #1a0f0a 55%, #0b0a09 100%)" },
  { id: "milky", name: "Milky Way", css: "linear-gradient(120deg, transparent 35%, rgba(200,220,255,.35) 50%, transparent 65%), linear-gradient(180deg, #071a2b, #0f3a4a 70%, #0a1d1c)" },
  { id: "moon", name: "Moon", css: "radial-gradient(26px 26px at 50% 45%, #e9ecf2 60%, #9aa2b4 75%, transparent 78%), linear-gradient(180deg, #0b1220, #111a2c)" },
];

/** Inline background for a chat body (wallpaper id, or the device photo). */
export function wallpaperStyle(id: string, photo: string | null): Record<string, string> {
  if (id === "photo" && photo) return { backgroundImage: `linear-gradient(var(--wall-dim), var(--wall-dim)), url(${photo})`, backgroundSize: "cover", backgroundPosition: "center" };
  const w = WALLPAPERS.find((x) => x.id === id) ?? WALLPAPERS[0];
  return { background: w.css };
}

export type FontChoice = "general" | "system" | "satoshi";
/** Blueprint p11: Phone's font, then the Secrets font. */
export const FONTS: { id: FontChoice; name: string; stack: string; note: string }[] = [
  { id: "system", name: "Phone's font", stack: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", note: "The font you chose in your phone settings." },
  { id: "general", name: "Secrets Sans", stack: "'Plus Jakarta Sans Variable', 'Inter', ui-sans-serif, system-ui, sans-serif", note: "The Secrets font, the same as the web app." },
];
export const fontStack = (id: FontChoice) => (FONTS.find((f) => f.id === id) ?? FONTS[1]).stack;

export function resolveTheme(mode: ThemeMode): "light" | "dark" | "black" {
  if (mode !== "system") return mode;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

/** Page background per resolved theme (mirrors tokens.css). */
export const THEME_BG = { dark: "#0b0a09", black: "#000000", light: "#fbf8f5" } as const;
/** Raised surfaces per theme, used by the contrast tests. */
export const THEME_SURFACES = {
  dark: ["#0b0a09", "#141211", "#1d1a18"],
  black: ["#000000", "#0a0908", "#141211"],
  light: ["#fbf8f5", "#ffffff", "#f5f0eb"],
} as const;

export interface AppearanceVars {
  bubbleStyle?: "round" | "soft" | "sharp" | "outline";
  density?: "compact" | "default" | "cozy";
  radiusScale?: number;
  fontScale?: number;
  navLayout?: "auto" | "bottom" | "rail";
  avatarShape?: "squircle" | "circle";
  mascotMotion?: "full" | "calm" | "off";
  reduceMotion?: boolean;
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Theme-change wipe: a radial reveal from the tap point via the View Transitions API. */
export function applyWithWipe(x: number, y: number, apply: () => void, ok: boolean) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  if (!ok || !d.startViewTransition) return apply();
  const t = d.startViewTransition(apply);
  t.ready
    .then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(150vmax at ${x}px ${y}px)`] },
        { duration: 450, easing: "cubic-bezier(.22,1,.36,1)", pseudoElement: "::view-transition-new(root)" },
      ),
    )
    .catch(() => undefined);
}

/** Accent CSS variables for one accent in one resolved theme (used on <html> and on scoped containers). */
export function accentVars(id: string | null | undefined, t: "light" | "dark" | "black"): Record<string, string> {
  const a = findAccent(id);
  let c1 = a.c1;
  let c2 = a.c2;
  if (a.mono) c1 = c2 = t === "light" ? "#111111" : "#ffffff";
  const bg = THEME_BG[t];
  return {
    "--accent": a.mono ? c1 : accentInk(a, bg, t === "light"),
    "--accent-solid": a.gradient ? mixHex(c1, c2, 0.5) : c1,
    "--accent-2": c2,
    "--accent-fill": a.gradient ? `linear-gradient(135deg, ${c1}, ${c2})` : c1,
    "--on-accent": onColor(a.gradient ? mixHex(c1, c2, 0.5) : c1),
  };
}

/**
 * Inline style for a chat / Dock container with its own theme. Derived tokens (tint, like) are
 * re-declared because custom properties computed on <html> don't re-resolve in a subtree.
 */
export function scopedAccentStyle(id: string | undefined, t: "light" | "dark" | "black"): Record<string, string> | undefined {
  if (!id) return undefined;
  return {
    ...accentVars(id, t),
    "--accent-tint": "color-mix(in oklab, var(--accent) 14%, transparent)",
    "--like": "var(--accent)",
  };
}

export function applyAppearance(opts: { theme: ThemeMode; accent: string; font: FontChoice } & AppearanceVars) {
  const root = document.documentElement;
  const t = resolveTheme(opts.theme);
  root.dataset.theme = t;
  const bg = THEME_BG[t];
  for (const [k, v] of Object.entries(accentVars(opts.accent, t))) root.style.setProperty(k, v);
  root.style.setProperty("--r-scale", String(clamp(opts.radiusScale ?? 1, 0.5, 1.5)));
  root.style.setProperty("--font-scale", String(clamp(opts.fontScale ?? 1, 0.9, 1.2)));
  root.dataset.density = opts.density ?? "default";
  root.dataset.bubble = opts.bubbleStyle ?? "round";
  root.dataset.avatar = opts.avatarShape ?? "squircle";
  root.dataset.nav = opts.navLayout ?? "auto";
  root.dataset.mascot = opts.mascotMotion ?? "full";
  if (opts.reduceMotion) root.dataset.reduceMotion = "true";
  else delete root.dataset.reduceMotion;
  root.style.setProperty("--font-body", fontStack(opts.font));
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", bg);
}
