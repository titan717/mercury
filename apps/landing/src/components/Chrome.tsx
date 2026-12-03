import { useEffect, useRef, useState } from "react";
import { hhmmss, prefersReducedMotion, useClock, useInView, useKey } from "../lib/hooks";
import { sound } from "../lib/sound";

export const APP_URL = "https://github.com/titan717/mercury";

/** True when the app serves this page at /welcome/ to first-time visitors. */
export const IN_APP = typeof location !== "undefined" && /\/welcome\/?/.test(location.pathname);

/** Leave the welcome page for the app and never show it again on this device. */
export function enterApp() {
  try {
    localStorage.setItem("mercury.welcomed", "1");
  } catch {
    /* storage blocked: the app gate fails open anyway */
  }
  location.href = location.pathname.replace(/welcome\/?.*$/, "");
}

export const SECTIONS = [
  { id: "seal", label: "Seal" },
  { id: "index", label: "Index" },
  { id: "agents", label: "Agents" },
  { id: "plug", label: "Plug in" },
  { id: "spec", label: "Spec" },
  { id: "faq", label: "FAQ" },
];

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const lenis = (window as unknown as { __lenis?: { scrollTo(t: Element, o?: object): void } }).__lenis;
  if (lenis) lenis.scrollTo(el, { offset: -8 });
  else el.scrollIntoView({ behavior: "smooth" });
}

/** Mercury mark — three orbits around a core. Faceless by design: no mascots. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g fill="none" stroke="#FE711D" strokeWidth="5" strokeLinecap="round">
        <ellipse cx="32" cy="32" rx="27" ry="10.5" />
        <ellipse cx="32" cy="32" rx="27" ry="10.5" transform="rotate(60 32 32)" />
        <ellipse cx="32" cy="32" rx="27" ry="10.5" transform="rotate(120 32 32)" />
      </g>
      <circle cx="32" cy="32" r="6.5" fill="#FFB27A" />
    </svg>
  );
}

/** Ember block cursor: the page's single emphasis device. */
export const Cur = () => <span className="cur" aria-hidden="true" />;

/** Label swap button: the label exits up, the same label rises from below. */
export function Btn({
  children,
  kbd,
  variant = "solid",
  href,
  onClick,
  className = "",
}: {
  children: string;
  kbd?: string;
  variant?: "solid" | "ghost" | "line";
  href?: string;
  onClick?: () => void;
  className?: string;
}) {
  const inner = (
    <>
      <span className="btn-roll" data-label={children}>
        <span>{children}</span>
      </span>
      {kbd && <kbd className="btn-kbd">{kbd}</kbd>}
    </>
  );
  const cls = `btn btn-${variant} ${className}`;
  const onEnter = () => sound.blip(2400, 0.01, 0.015);
  return href ? (
    <a className={cls} href={href} onMouseEnter={onEnter} onClick={onClick} data-magnetic>
      {inner}
    </a>
  ) : (
    <button type="button" className={cls} onMouseEnter={onEnter} onClick={onClick} data-magnetic>
      {inner}
    </button>
  );
}

export function Nav() {
  const [active, setActive] = useState<string>("");
  const [snd, setSnd] = useState(sound.enabled);
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => sound.subscribe(setSnd), []);
  useEffect(() => {
    if (!menu) return;
    const lenis = (window as unknown as { __lenis?: { stop(): void; start(): void } }).__lenis;
    lenis?.stop();
    document.body.style.overflow = "hidden";
    const on = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    addEventListener("keydown", on);
    return () => {
      lenis?.start();
      document.body.style.overflow = "";
      removeEventListener("keydown", on);
    };
  }, [menu]);
  useKey("m", () => sound.toggle());
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    const hero = document.getElementById("top");
    if (hero) io.observe(hero);
    return () => {
      window.removeEventListener("scroll", on);
      io.disconnect();
    };
  }, []);
  return (
    <header className={`nav ${scrolled ? "is-scrolled" : ""}`}>
      <a className="nav-brand" href="#top" onClick={(e) => (e.preventDefault(), window.scrollTo({ top: 0, behavior: "smooth" }))} aria-label="Mercury, back to top">
        <Mark size={26} />
        <span className="nav-word">Mercury</span>
      </a>
      <nav className="nav-links" aria-label="Sections">
        {SECTIONS.slice(0, 5).map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className={active === s.id ? "is-on" : ""}
            onClick={(e) => {
              e.preventDefault();
              scrollToId(s.id);
            }}
          >
            {s.label}
          </a>
        ))}
      </nav>
      <div className="nav-end">
        <button type="button" className="nav-sound" onClick={() => sound.toggle()} aria-pressed={snd}>
          <span className={`led ${snd ? "is-on" : ""}`} />
          SOUND {snd ? "ON" : "OFF"} <kbd>M</kbd>
        </button>
        <Btn href="#open" onClick={() => (IN_APP ? enterApp() : scrollToId("open"))} kbd="↵">
          Open Mercury
        </Btn>
        <button type="button" className="nav-menu mono" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu((v) => !v)}>
          {menu ? "[ CLOSE ]" : "[ MENU ]"}
        </button>
      </div>
      {menu && (
        <nav id="menu" className="menu" aria-label="Sections">
          <ul>
            {SECTIONS.map((x, i) => (
              <li key={x.id} style={{ ["--i" as string]: i }}>
                <a
                  href={`#${x.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setMenu(false);
                    setTimeout(() => scrollToId(x.id), 60);
                  }}
                >
                  <span className="menu-l">{x.label}</span>
                  <span className="leader" />
                  <span className="mono">→</span>
                </a>
              </li>
            ))}
          </ul>
          <div className="menu-cta">
            <Btn
              onClick={() => {
                setMenu(false);
                if (IN_APP) return enterApp();
                setTimeout(() => scrollToId("open"), 60);
              }}
              kbd="↵"
            >
              Open Mercury
            </Btn>
          </div>
          <button type="button" className="menu-sound mono" onClick={() => sound.toggle()} aria-pressed={snd}>
            <span className={`led ${snd ? "is-on" : ""}`} /> SOUND {snd ? "ON" : "OFF"}
          </button>
        </nav>
      )}
    </header>
  );
}

/** Fixed side rail: section tape + scroll odometer. Desktop only. */
export function Rail() {
  const bar = useRef<HTMLSpanElement>(null);
  const now = useClock();
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight;
        const p = max > 0 ? scrollY / max : 0;
        if (bar.current) bar.current.style.transform = `scaleY(${p})`;
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <aside className="rail" aria-hidden="true">
      <span className="rail-clock">{hhmmss(now)}</span>
      <span className="rail-track">
        <span ref={bar} className="rail-fill" />
      </span>
    </aside>
  );
}

/** Crosshair cursor with a label that swaps over interactive zones. */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches) return;
    document.documentElement.classList.add("has-cursor");
    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, raf = 0;
    const move = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-cursor]");
      setLabel(t?.dataset.cursor ?? "");
      // magnetic CTAs
      document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((b) => {
        const r = b.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = e.clientX - cx, dy = e.clientY - cy;
        const d = Math.hypot(dx, dy);
        const R = Math.max(r.width, r.height) * 0.9;
        if (d < R) b.style.transform = `translate(${(dx / R) * 8}px, ${(dy / R) * 6}px)`;
        else if (b.style.transform) b.style.transform = "";
      });
    };
    const loop = () => {
      x += (tx - x) * 0.32;
      y += (ty - y) * 0.32;
      if (dot.current) dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    loop();
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.documentElement.classList.remove("has-cursor");
    };
  }, []);
  return (
    <div ref={dot} className={`cursor ${label ? "has-label" : ""}`} aria-hidden="true">
      <span className="cursor-x" />
      <span className="cursor-y" />
      {label && <span className="cursor-label">{label}</span>}
    </div>
  );
}

/** Quick boot sequence, once per session. Any key or click skips it. */
export function Boot({ onDone }: { onDone(): void }) {
  const [lines, setLines] = useState<string[]>(["MERCURY BIOS 0.2 · (C) 2026 MERCURY LABS"]);
  const [out, setOut] = useState(false);
  useEffect(() => {
    const seq = [
      "MEM CHECK ................. OK",
      "LOADING ENGINE.WASM ....... OK",
      "GENERATING SESSION KEYS ... OK",
      "OPENING CHANNEL ........... OK",
    ];
    let i = 0;
    const timers: number[] = [];
    const finish = () => {
      setOut(true);
      timers.push(window.setTimeout(onDone, 420));
    };
    const step = () => {
      if (i < seq.length) {
        const l = seq[i++];
        setLines((x) => (x.includes(l) ? x : [...x, l]));
        sound.key();
        timers.push(window.setTimeout(step, 150));
      } else timers.push(window.setTimeout(finish, 260));
    };
    timers.push(window.setTimeout(step, 120));
    const skip = () => finish();
    window.addEventListener("keydown", skip, { once: true });
    window.addEventListener("pointerdown", skip, { once: true });
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
    };
  }, [onDone]);
  return (
    <div className={`boot ${out ? "is-out" : ""}`} role="status" aria-label="Loading Mercury">
      <div className="boot-inner">
        {lines.map((l, i) => (
          <div key={i} className={i === 0 ? "boot-head" : ""}>
            {l}
          </div>
        ))}
        <div className="boot-cur">
          <Cur />
        </div>
      </div>
      <button type="button" className="boot-skip" onClick={() => onDone()}>
        SKIP <kbd>ANY KEY</kbd>
      </button>
    </div>
  );
}

const KEYMAP: [string, string][] = [
  ["P", "Next phosphor"],
  ["1 – 4", "Ember · Amber · Pearl · Signal"],
  ["M", "Sound on / off"],
  ["C D V O W K", "Open a folder in the index"],
  ["R", "Run the agent demo"],
  ["Y / N", "Approve or deny an edit"],
  ["?", "This panel"],
  ["ESC", "Close"],
];

/** Keyboard map, opened with "?". */
export function Keys() {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useKey("?", () => setOpen((v) => !v));
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const on = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", on);
    sound.blip(880, 0.03);
    return () => {
      removeEventListener("keydown", on);
      prev?.focus?.();
    };
  }, [open]);
  return (
    <>
      <button type="button" className="keys-fab mono" onClick={() => setOpen(true)} aria-label="Keyboard shortcuts">
        <kbd>?</kbd>
        <span>KEYS</span>
      </button>
      {open && (
        <div className="keys" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onClick={() => setOpen(false)}>
          <div ref={panel} className="keys-panel" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
            <div className="keys-top mono">
              <span>KEYMAP</span>
              <span className="leader" />
              <button type="button" onClick={() => setOpen(false)}>[ ESC ]</button>
            </div>
            <dl>
              {KEYMAP.map(([k, v]) => (
                <div key={k}>
                  <dt><kbd>{k}</kbd></dt>
                  <span className="leader" aria-hidden="true" />
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </>
  );
}

/** Section label as a shell command that types itself once it scrolls into view. */
export function Prompt({ cmd, className = "" }: { cmd: string; className?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>({ margin: "0px 0px -18% 0px" });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (prefersReducedMotion()) return setN(cmd.length);
    let i = 0;
    let t = 0;
    const step = () => {
      i += 1;
      setN(i);
      if (i < cmd.length) t = window.setTimeout(step, 28 + Math.random() * 46);
    };
    t = window.setTimeout(step, 180);
    return () => clearTimeout(t);
  }, [inView, cmd]);
  const done = n >= cmd.length;
  return (
    <div ref={ref} className={`eyebrow prompt ${done ? "is-done" : ""} ${className}`}>
      <span className="pr-sign" aria-hidden="true">$</span>
      <span className="sr-only">{cmd}</span>
      <span className="pr-cmd" aria-hidden="true">
        {cmd.slice(0, n)}
        <span className="pr-caret" />
      </span>
    </div>
  );
}
