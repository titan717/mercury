import { useId, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Bell, Check, ChevronRight, Clock, Copy, Grip, Image as ImageIcon, Plus, Vibrate } from "lucide-react";
import { Link } from "react-router-dom";
import { useSettings, type AvatarShape, type BubbleStyle, type Density, type MascotMotion, type NavLayout } from "../../stores/settings";
import { GRADIENT_ACCENTS, SOLID_ACCENTS, accentCss, applyAppearance, applyWithWipe, customAccent, findAccent, wallpaperStyle, type ThemeMode } from "../../lib/theme";
import { decodePreset, encodePreset, presetFrom } from "../../lib/themeCode";
import { spring, useMotionOK } from "../../lib/motion";
import { haptic } from "../../lib/haptics";
import { toast } from "../../stores/toast";
import { Avatar, Mascot, Pressable, Screen, ScreenBody, ScreenHeader, Switch } from "../../ui";
import { copyText } from "./shared";
import "../../styles/studio.css";

type Opt<T> = { id: T; label: string; sub?: string };

/** Segmented control with a sliding pill (spring.pop); fades under reduced motion. */
function Seg<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: Opt<T>[]; onPick: (v: T, e: MouseEvent) => void }) {
  const ok = useMotionOK();
  const lid = useId();
  return (
    <div className="st-seg" role="radiogroup" aria-label={label} style={{ "--n": options.length } as CSSProperties}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} role="radio" aria-checked={on} className={`st-seg-opt ${on ? "is-on" : ""}`} onClick={(e) => onPick(o.id, e)}>
            {on && <motion.span layoutId={`seg-${lid}`} className="st-seg-pill" transition={ok ? spring.pop : { duration: 0 }} />}
            <span className="st-seg-label">{o.label}</span>
            {o.sub && <span className="st-seg-sub">{o.sub}</span>}
          </Pressable>
        );
      })}
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section className="st-sec" aria-labelledby={id}>
      <div className="st-sec-head">
        <h2 id={id}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Slider({ label, value, min, max, step, onChange, format, lo, hi }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string; lo: ReactNode; hi: ReactNode }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="st-slider">
      <span className="st-slider-end" aria-hidden>
        {lo}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={format(value)}
        style={{ "--pct": `${pct}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="st-slider-end" aria-hidden>
        {hi}
      </span>
      <output className="st-slider-val">{format(value)}</output>
    </div>
  );
}

/** Live preview: a mini chat built from the real bubble classes, so every setting shows up as-is. */
export function StudioPreview() {
  const wallpaper = useSettings((s) => s.wallpaper);
  const photo = useSettings((s) => s.wallpaperPhoto);
  const avatarShape = useSettings((s) => s.avatarShape);
  return (
    <div className="st-preview" aria-label="Live preview" role="img">
      <div className="st-pv-head">
        <Avatar name="Maya Ortiz" seed="preview-maya" size={34} online shape={avatarShape} />
        <span className="st-pv-id">
          <strong>Maya Ortiz</strong>
          <span className="online-text">Online</span>
        </span>
      </div>
      <div className="st-pv-body chat-body" style={wallpaperStyle(wallpaper, photo)} aria-hidden>
        <div className="msg-list">
          <div className="msg-row g-start">
            <div className="msg-stack">
              <div className="bubble bubble-in">
                <span className="msg-text">Still on for Saturday?</span>
              </div>
            </div>
          </div>
          <div className="msg-row g-end st-pv-extra">
            <div className="msg-stack">
              <div className="bubble bubble-in">
                <span className="msg-text">Bring the good speaker</span>
              </div>
            </div>
          </div>
          <div className="msg-row is-mine g-start">
            <div className="msg-stack">
              <div className="bubble bubble-out">
                <span className="msg-text">Obviously</span>
              </div>
            </div>
          </div>
          <div className="msg-row is-mine g-end">
            <div className="msg-stack">
              <div className="bubble bubble-out">
                <div className="msg-text">
                  See you at 8
                  <span className="meta-spacer" />
                </div>
                <span className="meta">
                  <time>7:41 PM</time>
                </span>
              </div>
            </div>
          </div>
          <div className="msg-row g-start g-end st-pv-extra">
            <div className="msg-stack">
              <div className="bubble bubble-in st-pv-typing">
                <span className="typing">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const THEMES: Opt<ThemeMode>[] = [
  { id: "system", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "black", label: "Black" },
];
const BUBBLES: Opt<BubbleStyle>[] = [
  { id: "round", label: "Round" },
  { id: "soft", label: "Soft" },
  { id: "sharp", label: "Sharp" },
  { id: "outline", label: "Outline" },
];
const DENSITY: Opt<Density>[] = [
  { id: "compact", label: "Compact" },
  { id: "default", label: "Default" },
  { id: "cozy", label: "Cozy" },
];
const AVATAR: Opt<AvatarShape>[] = [
  { id: "squircle", label: "Squircle" },
  { id: "circle", label: "Circle" },
];
const NAV: Opt<NavLayout>[] = [
  { id: "auto", label: "Auto", sub: "Fits the screen" },
  { id: "bottom", label: "Bottom bar", sub: "Always tabs" },
  { id: "rail", label: "Rail", sub: "Always side" },
];
const MASCOT: Opt<MascotMotion>[] = [
  { id: "full", label: "Full" },
  { id: "calm", label: "Calm" },
  { id: "off", label: "Off" },
];

/** Run a settings change with the radial wipe from the tap point. */
function useWipe() {
  const ok = useMotionOK();
  return (e: MouseEvent | null, patch: Parameters<ReturnType<typeof useSettings.getState>["set"]>[0]) => {
    haptic();
    const x = e?.clientX ?? window.innerWidth / 2;
    const y = e?.clientY ?? window.innerHeight / 2;
    applyWithWipe(
      x,
      y,
      () => {
        const s = useSettings.getState();
        s.set(patch);
        // Apply synchronously so the view transition snapshots the new look.
        const n = useSettings.getState();
        applyAppearance({ ...n });
      },
      ok,
    );
  };
}

function ShareCode() {
  const s = useSettings();
  const code = encodePreset(presetFrom(s));
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const wipe = useWipe();
  const copy = async () => {
    haptic();
    if (await copyText(code)) toast.success("Theme code copied");
    else toast.error("Couldn’t copy. Select the code and copy it instead");
  };
  const apply = (e: MouseEvent) => {
    const r = decodePreset(input);
    if (!r.ok) return setError(r.error);
    setError(null);
    setInput("");
    wipe(e, r.preset);
    toast.success("Theme applied");
  };
  return (
    <>
      <div className="st-code">
        <code className="st-code-text" aria-label="Your theme code">
          {code}
        </code>
        <Pressable className="st-btn" onClick={() => void copy()}>
          <Copy size={16} strokeWidth={1.75} aria-hidden /> Copy
        </Pressable>
      </div>
      <div className="st-import">
        <div className={`field st-field ${error ? "has-error" : ""}`}>
          <input
            className="st-input"
            value={input}
            placeholder="Paste a theme code"
            aria-label="Theme code to import"
            aria-invalid={!!error || undefined}
            spellCheck={false}
            autoCapitalize="off"
            onChange={(e) => (setInput(e.target.value), setError(null))}
          />
        </div>
        <Pressable className="st-btn is-primary" disabled={!input.trim()} onClick={apply}>
          Apply
        </Pressable>
      </div>
      {error && (
        <p className="st-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function AccentPicker() {
  const accent = useSettings((s) => s.accent);
  const myColors = useSettings((s) => s.myColors);
  const picker = useRef<HTMLInputElement>(null);
  const wipe = useWipe();
  const pick = (id: string, e: MouseEvent | null) => wipe(e, { accent: id });
  const addCustom = (hex: string) => {
    const h = hex.toLowerCase();
    const s = useSettings.getState();
    if (!s.myColors.includes(h)) s.set({ myColors: [...s.myColors, h].slice(-12) });
    pick(`custom:${h}`, null);
  };
  const sw = (id: string, css: string, name: string) => (
    <Pressable key={id} role="radio" aria-checked={accent === id} aria-label={name} title={name} className={`st-sw ${accent === id ? "is-on" : ""}`} style={{ background: css }} onClick={(e) => pick(id, e)}>
      {accent === id && <Check size={16} strokeWidth={2.5} aria-hidden />}
    </Pressable>
  );
  return (
    <>
      <div className="st-sw-row" role="radiogroup" aria-label="Accent presets">
        {GRADIENT_ACCENTS.map((a) => sw(a.id, accentCss(a), a.name))}
        {SOLID_ACCENTS.map((a) => sw(a.id, accentCss(a), a.name))}
      </div>
      <h3 className="st-sub-h">My Colors</h3>
      <div className="st-sw-row" role="radiogroup" aria-label="My Colors">
        {myColors.map((hex) => sw(customAccent(hex).id, hex, `Custom ${hex.toUpperCase()}`))}
        <Pressable className="st-sw st-sw-add" aria-label="Add a color" onClick={() => picker.current?.click()}>
          <Plus size={18} strokeWidth={1.75} aria-hidden />
        </Pressable>
        <input ref={picker} type="color" className="sr-only" tabIndex={-1} aria-hidden defaultValue="#ff8a3d" onChange={(e) => addCustom(e.target.value)} />
      </div>
    </>
  );
}

function LinkRow({ to, icon, title, value }: { to: string; icon: ReactNode; title: string; value?: ReactNode }) {
  return (
    <Link to={to} className="st-link">
      <span className="st-link-ic" aria-hidden>
        {icon}
      </span>
      <span className="st-link-title">{title}</span>
      {value !== undefined && <span className="st-link-val">{value}</span>}
      <ChevronRight size={18} strokeWidth={1.75} className="st-link-chev" aria-hidden />
    </Link>
  );
}

/** Settings > Appearance: the customization studio (brief section 10). Everything applies instantly. */
export function AppearanceScreen() {
  const s = useSettings();
  const wipe = useWipe();
  const a = findAccent(s.accent);
  return (
    <Screen label="Appearance" className="studio">
      <ScreenHeader title="Appearance" back="/settings" />
      <ScreenBody className="st-body">
        <div className="st-preview-wrap">
          <StudioPreview />
        </div>

        <Section title="Theme">
          <Seg label="Theme" value={s.theme} options={THEMES} onPick={(t, e) => wipe(e, { theme: t })} />
        </Section>

        <Section title="Accent" aside={<span className="st-aside">{a.name}</span>}>
          <AccentPicker />
        </Section>

        <Section title="Bubbles">
          <div className="st-bubbles" role="radiogroup" aria-label="Bubbles">
            {BUBBLES.map((b) => (
              <Pressable key={b.id} role="radio" aria-checked={s.bubbleStyle === b.id} className={`st-bopt ${s.bubbleStyle === b.id ? "is-on" : ""}`} onClick={() => (haptic(), s.set({ bubbleStyle: b.id }))}>
                <span className={`st-bshape is-${b.id}`} aria-hidden>
                  <i />
                  <i />
                </span>
                <span>{b.label}</span>
              </Pressable>
            ))}
          </div>
        </Section>

        <Section title="Density">
          <Seg label="Density" value={s.density} options={DENSITY} onPick={(v) => (haptic(), s.set({ density: v }))} />
        </Section>

        <Section title="Shape">
          <Slider label="Corner roundness" value={s.radiusScale} min={0.5} max={1.5} step={0.05} onChange={(v) => s.set({ radiusScale: v })} format={(v) => `${Math.round(v * 100)}%`} lo={<span className="st-corner is-lo" />} hi={<span className="st-corner is-hi" />} />
          <Seg label="Avatar shape" value={s.avatarShape} options={AVATAR} onPick={(v) => (haptic(), s.set({ avatarShape: v }))} />
        </Section>

        <Section title="Text size">
          <Slider label="Text size" value={s.fontScale} min={0.9} max={1.2} step={0.05} onChange={(v) => s.set({ fontScale: v })} format={(v) => `${Math.round(v * 100)}%`} lo={<span className="st-aa is-lo">A</span>} hi={<span className="st-aa is-hi">A</span>} />
        </Section>

        <Section title="Navigation">
          <Seg label="Navigation" value={s.navLayout} options={NAV} onPick={(v) => (haptic(), s.set({ navLayout: v }))} />
        </Section>

        <Section title="Mascot">
          <div className="st-mascot">
            <span className="st-mascot-stage">
              <Mascot size={76} state={s.mascotMotion === "off" ? "idle" : "happy"} label="Mascot preview" />
            </span>
            <div className="st-mascot-ctl">
              <Seg label="Mascot motion" value={s.mascotMotion} options={MASCOT} onPick={(v) => (haptic(), s.set({ mascotMotion: v }))} />
              <p className="st-hint">{s.mascotMotion === "full" ? "Floats, blinks and follows your pointer." : s.mascotMotion === "calm" ? "Blinks now and then, otherwise still." : "A still image everywhere."}</p>
            </div>
          </div>
        </Section>

        <Section title="Share your look">
          <p className="st-hint">A short code with these settings. Paste a friend’s code to try theirs. Photo wallpapers stay on this device.</p>
          <ShareCode />
        </Section>

        <Section title="More">
          <div className="st-links">
            <LinkRow to="/settings/appearance/wallpaper" icon={<ImageIcon />} title="Chat wallpaper" />
            <LinkRow to="/settings/notifications" icon={<Bell />} title="Notifications" />
            <LinkRow to="/settings/appearance/clock" icon={<Clock />} title="Clock format" value={s.clock24 ? "24-hour" : "12-hour"} />
            <LinkRow to="/settings/appearance/haptics" icon={<Vibrate />} title="Haptics" value={s.haptics ? "On" : "Off"} />
            <LinkRow to="/settings/appearance/app-icon" icon={<Grip />} title="App icon" value={s.appIcon === "mascot" ? "Mascot" : "Knot"} />
            <div className="st-link is-switch" onClick={() => s.set({ newChatScreen: !s.newChatScreen })}>
              <span className="st-link-main">
                <span className="st-link-title">New chat screen</span>
                <span className="st-hint">Chats and Docks open at your first unread message.</span>
              </span>
              <Switch checked={s.newChatScreen} onChange={(v) => s.set({ newChatScreen: v })} label="New chat screen" />
            </div>
          </div>
        </Section>
      </ScreenBody>
    </Screen>
  );
}
