import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_ACCENT, RETIRED_ACCENTS, findAccent, type FontChoice, type ThemeMode } from "../lib/theme";

export type StoryAudience = "all_friends" | "public" | "only" | "except";
export type NameColorMode = "none" | "solid" | "gradient";

export interface NameStyle {
  font: string;
  color: NameColorMode;
  /** Solid colour or first gradient stop. */
  c1: string;
  c2: string;
}
export const DEFAULT_NAME_STYLE: NameStyle = { font: "inter", color: "none", c1: "#ff8a2a", c2: "#fe5a1b" };

export type AppIcon = "knot" | "mascot";
export type BubbleStyle = "round" | "soft" | "sharp" | "outline";
export type Density = "compact" | "default" | "cozy";
export type NavLayout = "auto" | "bottom" | "rail";
export type AvatarShape = "squircle" | "circle";
export type MascotMotion = "full" | "calm" | "off";
export interface QuietHours { enabled: boolean; from: string; to: string }
export interface ThemeOverride { accent?: string; wallpaper?: string }

export type MxTheme = "light" | "dark" | "system";

export interface SettingsState {
  theme: ThemeMode;
  /** Mercury app look: the lavender day theme, the night theme, or follow the device. */
  mxTheme: MxTheme;
  accent: string;
  /** Custom colours added under "My Colors" (#rrggbb). */
  myColors: string[];
  font: FontChoice;
  wallpaper: string; // wallpaper id or "photo"
  wallpaperPhoto: string | null; // data URL, device only
  clock24: boolean;
  haptics: boolean;
  /** "knot" = the logo (default), "mascot" = the ghost. */
  appIcon: AppIcon;
  bubbleStyle: BubbleStyle;
  density: Density;
  /** 0.5-1.5, written to --r-scale. */
  radiusScale: number;
  /** 0.9-1.2, written to --font-scale. */
  fontScale: number;
  navLayout: NavLayout;
  avatarShape: AvatarShape;
  mascotMotion: MascotMotion;
  quietHours: QuietHours;
  /** Per-conversation theme overrides, keyed by conversation id. */
  chatThemes: Record<string, ThemeOverride>;
  /** Per-Dock theme overrides, keyed by Dock id. */
  dockThemes: Record<string, ThemeOverride>;
  /** Developer: force the in-memory demo API even when VITE_USE_MOCKS=false. */
  demoMode: boolean | null;
  /** Developer: API URL overrides (empty = build-time default). */
  devUrls: { api: string; ai: string; voice: string };
  language: string;
  /** Experimental "New chat screen" (Appearance, blueprint p10). */
  newChatScreen: boolean;
  enterToSend: boolean;
  reduceMotion: boolean;
  storiesEnabled: boolean;
  /** Share-profile card colour id (blueprint p1). */
  shareColor: string;
  nameStyle: NameStyle;
  nameBanner: string | null;
  /** Last "What's new" version the user has dismissed. */
  whatsNewSeen: string | null;
  notif: { messages: boolean; docks: boolean; calls: boolean; previews: boolean; sounds: boolean };
  privacy: { readReceipts: boolean; typing: boolean; onlineStatus: boolean; profilePreview: boolean; screenshots: boolean };
  coachSeen: Record<string, boolean>;
  set: (p: Partial<Omit<SettingsState, "set" | "setNotif" | "setPrivacy" | "markCoach" | "resetCoach">>) => void;
  setNotif: (p: Partial<SettingsState["notif"]>) => void;
  setPrivacy: (p: Partial<SettingsState["privacy"]>) => void;
  markCoach: (id: string) => void;
  resetCoach: () => void;
}

export const SETTINGS_DEFAULTS = {
  theme: "system" as ThemeMode,
  mxTheme: "light" as MxTheme,
  accent: DEFAULT_ACCENT,
  myColors: [] as string[],
  font: "system" as FontChoice,
  wallpaper: "default",
  wallpaperPhoto: null as string | null,
  clock24: false,
  haptics: true,
  appIcon: "knot" as AppIcon,
  bubbleStyle: "round" as BubbleStyle,
  density: "default" as Density,
  radiusScale: 1,
  fontScale: 1,
  navLayout: "auto" as NavLayout,
  avatarShape: "squircle" as AvatarShape,
  mascotMotion: "full" as MascotMotion,
  quietHours: { enabled: false, from: "22:00", to: "07:00" } as QuietHours,
  chatThemes: {} as Record<string, ThemeOverride>,
  dockThemes: {} as Record<string, ThemeOverride>,
  demoMode: null as boolean | null,
  devUrls: { api: "", ai: "", voice: "" },
  language: "en",
  newChatScreen: true,
  enterToSend: true,
  reduceMotion: false,
  storiesEnabled: true,
  shareColor: "ember",
  nameStyle: DEFAULT_NAME_STYLE,
  nameBanner: null as string | null,
  whatsNewSeen: null as string | null,
  notif: { messages: true, docks: true, calls: true, previews: true, sounds: true },
  privacy: { readReceipts: true, typing: true, onlineStatus: true, profilePreview: true, screenshots: true },
  coachSeen: {} as Record<string, boolean>,
};

export const SETTINGS_VERSION = 4;

/** Versioned migration for persisted settings. Exported for tests. */
export function migrateSettings(persisted: unknown, version: number): SettingsState {
  const p = (persisted ?? {}) as Omit<Partial<SettingsState>, "appIcon"> & { appIcon?: string };
  // v3: Midnight blue replaced the original Secrets gradient as the default accent (and blue the share card).
  if (version < 3) {
    if (p.accent === "g-secrets") p.accent = DEFAULT_ACCENT;
    if (p.shareColor === "pink") p.shareColor = "blue";
  }
  // v4: Ember redesign. Any accent no longer offered (incl. Midnight / Secrets) becomes Ember; custom colours stay.
  if (version < 4) {
    const ok = p.accent?.startsWith("custom:") || findAccent(p.accent).id === p.accent;
    if (!ok || p.accent === "g-midnight" || p.accent === "g-secrets" || RETIRED_ACCENTS.includes(p.accent ?? "")) p.accent = DEFAULT_ACCENT;
    if (p.appIcon === "default") p.appIcon = "knot";
    if (p.appIcon === "ghost") p.appIcon = "mascot";
    if (p.wallpaper === "lake") p.wallpaper = "default";
    if (!p.shareColor || p.shareColor === "blue") p.shareColor = "ember";
  }
  const accent = p.accent && findAccent(p.accent).id === p.accent ? p.accent : DEFAULT_ACCENT;
  let storiesEnabled = p.storiesEnabled;
  try {
    if (storiesEnabled === undefined) storiesEnabled = localStorage.getItem("secrets.moments.enabled") !== "0";
  } catch {
    /* ignore */
  }
  return {
    ...SETTINGS_DEFAULTS,
    ...p,
    accent,
    appIcon: p.appIcon === "mascot" ? "mascot" : "knot",
    storiesEnabled: storiesEnabled ?? true,
    font: p.font === "system" ? "system" : "general",
    notif: { ...SETTINGS_DEFAULTS.notif, ...(p.notif ?? {}) },
    privacy: { ...SETTINGS_DEFAULTS.privacy, ...(p.privacy ?? {}) },
    nameStyle: { ...DEFAULT_NAME_STYLE, ...(p.nameStyle ?? {}) },
    quietHours: { ...SETTINGS_DEFAULTS.quietHours, ...(p.quietHours ?? {}) },
    devUrls: { ...SETTINGS_DEFAULTS.devUrls, ...(p.devUrls ?? {}) },
  } as SettingsState;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...SETTINGS_DEFAULTS,
      set: (p) => set(p),
      setNotif: (p) => set({ notif: { ...get().notif, ...p } }),
      setPrivacy: (p) => set({ privacy: { ...get().privacy, ...p } }),
      markCoach: (id) => set({ coachSeen: { ...get().coachSeen, [id]: true } }),
      resetCoach: () => set({ coachSeen: {} }),
    }),
    {
      name: "secrets.settings",
      version: SETTINGS_VERSION,
      // Older builds stored accent ids that no longer exist, fewer privacy keys, etc.
      migrate: migrateSettings,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SettingsState>;
        return {
          ...current,
          ...p,
          notif: { ...current.notif, ...(p.notif ?? {}) },
          privacy: { ...current.privacy, ...(p.privacy ?? {}) },
          nameStyle: { ...current.nameStyle, ...(p.nameStyle ?? {}) },
          quietHours: { ...current.quietHours, ...(p.quietHours ?? {}) },
          devUrls: { ...current.devUrls, ...(p.devUrls ?? {}) },
        };
      },
    },
  ),
);
