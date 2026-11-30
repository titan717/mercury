import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALL_ACCENTS,
  DEFAULT_ACCENT,
  GRADIENT_ACCENTS,
  ON_DARK_INK,
  RETIRED_ACCENTS,
  SOLID_ACCENTS,
  THEME_SURFACES,
  accentCss,
  accentInk,
  contrast,
  customAccent,
  fillMid,
  findAccent,
  mixHex,
  onColor,
} from "./theme";
import { migrateSettings } from "../stores/settings";

describe("accents", () => {
  it("defaults to Ember, listed first among gradients", () => {
    expect(DEFAULT_ACCENT).toBe("g-ember");
    expect(GRADIENT_ACCENTS[0].id).toBe("g-ember");
    expect(findAccent(DEFAULT_ACCENT).name).toBe("Ember");
    expect(SOLID_ACCENTS.map((a) => a.name)).toEqual(["Mono", "Solar", "Coral", "Orange", "Signal", "Mint"]);
  });

  it("offers no retired / purple presets", () => {
    for (const id of RETIRED_ACCENTS) expect(ALL_ACCENTS.find((a) => a.id === id)).toBeUndefined();
  });

  it("keeps ink-on-surface at AA (4.5:1) for every accent x theme", () => {
    for (const a of ALL_ACCENTS.filter((x) => !x.mono)) {
      for (const [theme, surfaces] of Object.entries(THEME_SURFACES)) {
        const light = theme === "light";
        const ink = accentInk(a, surfaces[0], light);
        for (const s of surfaces) expect(contrast(ink, s), `${a.id} on ${theme} ${s}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps text-on-fill at AA (4.5:1) for every accent", () => {
    for (const a of ALL_ACCENTS.filter((x) => !x.mono)) {
      const mid = fillMid(a);
      expect(contrast(onColor(mid), mid), a.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("puts warm near-black on Ember, never white", () => {
    const e = findAccent("g-ember");
    expect(onColor(fillMid(e))).toBe(ON_DARK_INK);
    expect(contrast("#ffffff", e.c2)).toBeLessThan(4.5);
    expect(onColor("#1d9bf0")).toBe(ON_DARK_INK);
  });

  it("falls back to Ember for unknown ids and parses custom colours", () => {
    expect(findAccent("nope").id).toBe(DEFAULT_ACCENT);
    expect(findAccent("g-midnight").id).toBe(DEFAULT_ACCENT);
    expect(findAccent("custom:#ff0000").c1).toBe("#ff0000");
    expect(customAccent("#ABCDEF").id).toBe("custom:#abcdef");
  });

  it("renders gradients as CSS gradients", () => {
    expect(accentCss(findAccent("g-ember"))).toContain("gradient");
  });

  it("mixes hex colours", () => {
    expect(mixHex("#000000", "#ffffff", 0.5).toLowerCase()).toMatch(/^#(7f|80){3}$/);
  });
});

describe("settings migration v4", () => {
  it("moves retired accents to Ember", () => {
    for (const accent of ["g-midnight", "g-secrets", "lavender", "purple", "nonsense"]) {
      expect(migrateSettings({ accent }, 3).accent).toBe(DEFAULT_ACCENT);
    }
  });
  it("keeps offered and custom accents", () => {
    expect(migrateSettings({ accent: "mint" }, 3).accent).toBe("mint");
    expect(migrateSettings({ accent: "custom:#8f86ff" }, 3).accent).toBe("custom:#8f86ff");
  });
  it("maps app icons and fills new appearance defaults", () => {
    const s = migrateSettings({ appIcon: "ghost" }, 3);
    expect(s.appIcon).toBe("mascot");
    expect(migrateSettings({ appIcon: "default" }, 3).appIcon).toBe("knot");
    expect(s.bubbleStyle).toBe("round");
    expect(s.radiusScale).toBe(1);
    expect(s.quietHours).toEqual({ enabled: false, from: "22:00", to: "07:00" });
  });
});

describe("palette purge", () => {
  const PURPLE = /purple|violet|lavender|orchid|periwinkle|magenta|indigo|#8f86ff|#d56fff|#b417c0|aurora/i;
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : p.endsWith(".css") ? [p] : [];
    });
  it("leaves no purple names or hex in src/styles and route CSS", () => {
    for (const f of walk(join(__dirname, ".."))) expect(PURPLE.test(readFileSync(f, "utf8")), f).toBe(false);
  });
  it("leaves no purple-hued hex in stylesheets", () => {
    const hue = (hex: string) => {
      const n = parseInt(hex, 16);
      const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      if (d < 0.15) return -1;
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h * 60 + 360) % 360;
    };
    for (const f of walk(join(__dirname, ".."))) {
      for (const m of readFileSync(f, "utf8").matchAll(/#([0-9a-f]{6})\b/gi)) {
        const h = hue(m[1]);
        expect(h >= 250 && h <= 320, `${f} ${m[0]}`).toBe(false);
      }
    }
  });
});
