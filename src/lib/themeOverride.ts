/** Per-chat and per-Dock theme overrides (settings.chatThemes / dockThemes), scoped via CSS vars. */
import type { CSSProperties } from "react";
import { useSettings, type ThemeOverride } from "../stores/settings";
import { resolveTheme, scopedAccentStyle } from "./theme";

export type OverrideScope = "chat" | "dock";
const key = (scope: OverrideScope) => (scope === "chat" ? "chatThemes" : "dockThemes");

/** Merge a patch into one override; empty fields are dropped and an empty override is removed. */
export function setThemeOverride(scope: OverrideScope, id: string, patch: ThemeOverride | null) {
  const s = useSettings.getState();
  const all = { ...s[key(scope)] };
  const next: ThemeOverride = patch === null ? {} : { ...all[id], ...patch };
  for (const k of Object.keys(next) as (keyof ThemeOverride)[]) if (!next[k]) delete next[k];
  if (Object.keys(next).length) all[id] = next;
  else delete all[id];
  s.set({ [key(scope)]: all } as Partial<typeof s>);
}

/** The override in effect: chat beats Dock beats nothing. */
export function resolveOverride(chat?: ThemeOverride, dock?: ThemeOverride): ThemeOverride {
  return { accent: chat?.accent ?? dock?.accent, wallpaper: chat?.wallpaper ?? dock?.wallpaper };
}

/** Style + wallpaper id for a chat/Dock container. Style is undefined without an accent override. */
export function useThemeOverride(chatId?: string, dockId?: string): { style: CSSProperties | undefined; wallpaper: string | undefined; active: boolean } {
  const chat = useSettings((s) => (chatId ? s.chatThemes[chatId] : undefined));
  const dock = useSettings((s) => (dockId ? s.dockThemes[dockId] : undefined));
  const theme = useSettings((s) => s.theme);
  const o = resolveOverride(chat, dock);
  const style = scopedAccentStyle(o.accent, resolveTheme(theme)) as CSSProperties | undefined;
  return { style, wallpaper: o.wallpaper, active: !!(o.accent || o.wallpaper) };
}
