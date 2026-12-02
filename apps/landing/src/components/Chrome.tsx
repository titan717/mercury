import { useEffect, useRef, useState } from "react";
import { hhmmss, useClock, useKey } from "../lib/hooks";
import { sound } from "../lib/sound";

export const APP_URL = "https://github.com/titan717/mercury";

export const SECTIONS = [
  { id: "seal", n: "01", label: "Seal" },
  { id: "index", n: "02", label: "Index" },
  { id: "agents", n: "03", label: "Agents" },
  { id: "plug", n: "04", label: "Plug in" },
  { id: "spec", n: "05", label: "Spec" },
  { id: "faq", n: "06", label: "FAQ" },
];

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const lenis = (window as unknown as { __lenis?: { scrollTo(t: Element, o?: object): void } }).__lenis;
  if (lenis) lenis.scrollTo(el, { offset: -8 });
  else el.scrollIntoView({ behavior: "smooth" });
}

/** Mercury knot mark — the supplied logo file, never redrawn. */
export function Mark({ size = 28 }: { size?: number }) {
  return <img className="mark" src="./logo-mark.webp" width={size} height={size} alt="" aria-hidden="true" />;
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
  useEffect(() => sound.subscribe(setSnd), []);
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
            <span className="nav-n">{s.n}</span>
            {s.label}
          </a>
        ))}
      </nav>
      <div className="nav-end">
        <button type="button" className="nav-sound" onClick={() => sound.toggle()} aria-pressed={snd}>
          <span className={`led ${snd ? "is-on" : ""}`} />
          SOUND {snd ? "ON" : "OFF"} <kbd>M</kbd>
        </button>
        <Btn href="#open" onClick={() => scrollToId("open")} kbd="↵">
          Open Mercury
        </Btn>
      </div>
    </header>
  );
}

/** Fixed side rail: section tape + scroll odometer. Desktop only. */
export function Rail() {
  const bar = useRef<HTMLSpanElement>(null);
  const num = useRef<HTMLSpanElement>(null);
  const now = useClock();
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight;
        const p = max > 0 ? scrollY / max : 0;
        if (bar.current) bar.current.style.transform = `scaleY(${p})`;
        if (num.current) num.current.textContent = String(Math.round(p * 100)).padStart(3, "0");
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
      <span className="rail-pct">
        <span ref={num}>000</span>%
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
