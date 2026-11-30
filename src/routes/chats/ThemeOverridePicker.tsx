import "../../styles/studio.css";
import { Check } from "lucide-react";
import { useSettings } from "../../stores/settings";
import { GRADIENT_ACCENTS, SOLID_ACCENTS, WALLPAPERS, accentCss, customAccent, findAccent } from "../../lib/theme";
import { setThemeOverride, type OverrideScope } from "../../lib/themeOverride";
import { haptic } from "../../lib/haptics";
import { Pressable } from "../../ui";

/**
 * Accent + wallpaper for one chat or Dock, on this device only. "Default" follows Appearance.
 * Rendered in the conversation info panel and the Dock members panel.
 */
export function ThemeOverridePicker({ scope, id, name }: { scope: OverrideScope; id: string; name: string }) {
  const o = useSettings((s) => (scope === "chat" ? s.chatThemes[id] : s.dockThemes[id]));
  const globalAccent = useSettings((s) => s.accent);
  const myColors = useSettings((s) => s.myColors);
  const accents = [...GRADIENT_ACCENTS, ...SOLID_ACCENTS, ...myColors.map(customAccent)];
  const set = (patch: Parameters<typeof setThemeOverride>[2]) => (haptic(), setThemeOverride(scope, id, patch));
  const label = scope === "chat" ? "Chat theme" : "Dock theme";
  return (
    <section className="tov" aria-label={label}>
      <div className="tov-head">
        <h3 className="list-group-title">{label}</h3>
        {(o?.accent || o?.wallpaper) && (
          <button type="button" className="tov-reset" onClick={() => set(null)}>
            Reset
          </button>
        )}
      </div>
      <p className="tov-note">Only you see this, on this device. {name} keeps its own look while the rest of Secrets follows Appearance.</p>
      <div className="tov-row" role="radiogroup" aria-label={`${label} accent`}>
        <Pressable
          role="radio"
          aria-checked={!o?.accent}
          aria-label="Default accent"
          className={`tov-sw is-default ${!o?.accent ? "is-on" : ""}`}
          style={{ background: accentCss(findAccent(globalAccent)) }}
          onClick={() => set({ accent: undefined })}
        />
        {accents.map((a) => (
          <Pressable key={a.id} role="radio" aria-checked={o?.accent === a.id} aria-label={a.name} className={`tov-sw ${o?.accent === a.id ? "is-on" : ""}`} style={{ background: accentCss(a) }} onClick={() => set({ accent: a.id })} />
        ))}
      </div>
      <div className="tov-row tov-walls" role="radiogroup" aria-label={`${label} wallpaper`}>
        <Pressable role="radio" aria-checked={!o?.wallpaper} aria-label="Default wallpaper" className={`tov-wp is-default ${!o?.wallpaper ? "is-on" : ""}`} onClick={() => set({ wallpaper: undefined })}>
          Auto
        </Pressable>
        {WALLPAPERS.map((w) => (
          <Pressable key={w.id} role="radio" aria-checked={o?.wallpaper === w.id} aria-label={`${w.name} wallpaper`} className={`tov-wp ${o?.wallpaper === w.id ? "is-on" : ""}`} style={{ background: w.css + (w.id === "default" ? ", var(--surface-2)" : "") }} onClick={() => set({ wallpaper: w.id })}>
            {o?.wallpaper === w.id && <Check size={14} strokeWidth={2.5} aria-hidden />}
          </Pressable>
        ))}
      </div>
    </section>
  );
}
