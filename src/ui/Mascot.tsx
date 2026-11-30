import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { useMascotMotion } from "../lib/motion";
import { caretPoint, lookOffset } from "./mascotLook";

export type MascotState = "idle" | "happy" | "wave" | "think" | "sleep" | "celebrate";
const src = (n: string) => `/mascot/${n}.webp`;

/**
 * The Secrets mascot, stacked from transparent WebP layers on one square canvas.
 * Blinks every 4-7s, eyes can follow the pointer, floats gently. Degrades to hero.webp if a
 * layer fails, and to a still image when motion is off.
 */
export function Mascot({
  state = "idle",
  size = 160,
  track = false,
  glow = true,
  className = "",
  label,
}: {
  state?: MascotState;
  size?: number;
  track?: boolean;
  glow?: boolean;
  className?: string;
  /** Accessible name; decorative (aria-hidden) when omitted. */
  label?: string;
}) {
  const level = useMascotMotion();
  const ok = level !== "off";
  const full = level === "full";
  const [blink, setBlink] = useState(false);
  const [broken, setBroken] = useState(false);
  const [visible, setVisible] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const ex = useSpring(mx, { stiffness: 200, damping: 20 });
  const ey = useSpring(my, { stiffness: 200, damping: 20 });

  // Pause offscreen animation.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Random blink every 4-7s.
  useEffect(() => {
    if (!ok || !visible || state === "sleep") return;
    let t = 0;
    let alive = true;
    const loop = () => {
      t = window.setTimeout(() => {
        if (!alive) return;
        setBlink(true);
        window.setTimeout(() => alive && setBlink(false), 110);
        loop();
      }, 4000 + Math.random() * 3000);
    };
    loop();
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [ok, visible, state]);

  // Eyes follow the pointer (desktop).
  useEffect(() => {
    if (!track || !ok) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      mx.set((e.clientX / innerWidth - 0.5) * 8);
      my.set((e.clientY / innerHeight - 0.5) * 6);
    };
    // ...and the focused field: eyes glance at it and follow the caret as you type.
    const look = (e: Event) => {
      const el = e.target as HTMLElement | null;
      const me = ref.current;
      if (!el || !me || !(el instanceof HTMLElement) || !el.matches("input, textarea, select, button, [contenteditable]")) return;
      const r = el.getBoundingClientRect();
      const m = me.getBoundingClientRect();
      const caret = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? (el.selectionEnd ?? el.value.length) : r.width / 18;
      const font = parseFloat(getComputedStyle(el).fontSize) || 16;
      const o = lookOffset({ x: m.left + m.width / 2, y: m.top + m.height / 2 }, caretPoint(r, caret, font));
      mx.set(o.x);
      my.set(o.y);
    };
    const blur = () => {
      mx.set(0);
      my.set(0);
    };
    addEventListener("pointermove", move);
    addEventListener("focusin", look);
    addEventListener("input", look);
    addEventListener("keyup", look);
    addEventListener("focusout", blur);
    return () => {
      removeEventListener("pointermove", move);
      removeEventListener("focusin", look);
      removeEventListener("input", look);
      removeEventListener("keyup", look);
      removeEventListener("focusout", blur);
    };
  }, [track, ok, mx, my]);

  const eyes = state === "happy" || state === "celebrate" || state === "wave" ? "eyes-happy" : blink || state === "sleep" ? "eyes-blink" : "eyes-open";
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  const anim = ok && visible;

  if (broken)
    return (
      <div ref={ref} className={`mascot ${className}`} style={{ width: size, height: size }} {...a11y}>
        {glow && <div className="mascot-glow" />}
        <img src={src("hero")} width={size} height={size} alt="" draggable={false} style={{ position: "relative" }} />
      </div>
    );

  const layer = { position: "absolute", inset: 0, width: "100%", height: "100%" } as const;
  const float = state === "sleep" ? { y: [0, 2, 0] } : state === "think" ? { y: [0, -3, 0] } : { y: [0, -6, 0] };
  const body =
    state === "wave" ? { rotate: [0, -6, 5, -4, 0] } : state === "celebrate" ? { y: [0, -14, 0], scale: [1, 1.04, 1] } : undefined;
  return (
    <motion.div
      ref={ref}
      className={`mascot mascot-${state} ${className}`}
      data-state={state}
      style={{ width: size, height: size, position: "relative" }}
      animate={anim ? float : undefined}
      transition={{ duration: state === "think" ? 1.6 : 4, repeat: Infinity, ease: "easeInOut" }}
      {...a11y}
    >
      {glow && <div className="mascot-glow" />}
      <motion.div style={layer} animate={anim && body ? body : undefined} transition={{ duration: state === "celebrate" ? 0.7 : 1.2, repeat: state === "wave" ? 1 : 0 }}>
        <motion.img
          src={src("ring-back")}
          style={layer}
          alt=""
          draggable={false}
          onError={() => setBroken(true)}
          animate={anim && full ? { rotate: state === "think" ? 360 : [-2, 2, -2] } : undefined}
          transition={state === "think" ? { duration: 2.4, repeat: Infinity, ease: "linear" } : { duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />
        <img src={src("body")} style={layer} alt="" draggable={false} onError={() => setBroken(true)} />
        <img src={src("legs-ring")} style={layer} alt="" draggable={false} onError={() => setBroken(true)} />
        <motion.img src={src(eyes)} style={{ ...layer, x: ex, y: ey }} alt="" draggable={false} onError={() => setBroken(true)} />
        <motion.img
          src={src("diamonds")}
          style={layer}
          alt=""
          draggable={false}
          animate={anim && state === "celebrate" ? { rotate: [0, 12, -12, 0], scale: [1, 1.1, 1] } : undefined}
          transition={{ duration: 0.7 }}
        />
      </motion.div>
    </motion.div>
  );
}

/** Mini mascot face (Grace avatar, small icons). */
export function MascotFace({ size = 24, className = "" }: { size?: number; className?: string }) {
  return <img src="/mascot/face.svg" width={size} height={size} alt="" aria-hidden className={`mascot-face ${className}`} draggable={false} />;
}
