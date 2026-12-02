import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import type { Variants } from "framer-motion";
import { useMotionOK } from "../../../lib/motion";

/**
 * The leo rosette (PDF p5): four interlaced ellipses around a small diamond.
 * Draws itself on mount, then turns slowly. `state="think"` speeds it up and warms the strokes.
 */
// Native pathLength="1" normalises the stroke so dashoffset 1→0 draws it on.
const DRAW: Variants = { hidden: { strokeDashoffset: 1, opacity: 0 }, shown: { strokeDashoffset: 0, opacity: 1 } };

export function Rosette({ size = 132, state = "idle" }: { size?: number; state?: "idle" | "focus" | "think" }) {
  const ok = useMotionOK();
  const angles = [0, 45, 90, 135];
  const turn = state === "think" ? 9 : 60;
  return (
    <motion.svg
      className={`leo-rosette is-${state}`}
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      aria-hidden
      animate={ok ? { rotate: 360, scale: state === "focus" ? 0.9 : 1 } : undefined}
      transition={{ rotate: { duration: turn, ease: "linear", repeat: Infinity }, scale: { type: "spring", stiffness: 160, damping: 20 } }}
    >
      {angles.map((a, i) => (
        <g key={a} transform={`rotate(${a})`}>
          <motion.path
            d="M-40 0 A40 21 0 1 0 40 0 A40 21 0 1 0 -40 0"
            fill="none"
            strokeWidth="3.4"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1 1"
            className="leo-rosette-stroke"
            variants={DRAW}
            initial={ok ? "hidden" : false}
            animate="shown"
            transition={{ strokeDashoffset: { duration: 1.1, delay: 0.12 * i, ease: [0.65, 0, 0.35, 1] }, opacity: { duration: 0.2, delay: 0.12 * i } }}
          />
        </g>
      ))}
      <motion.path
        d="M0 -6 L6 0 L0 6 L-6 0 Z"
        className="leo-rosette-core"
        initial={ok ? { scale: 0, rotate: -90 } : false}
        animate={{ scale: state === "think" ? [1, 1.35, 1] : 1, rotate: 0 }}
        transition={
          state === "think"
            ? { scale: { duration: 1.2, repeat: Infinity, ease: "easeInOut" } }
            : { type: "spring", stiffness: 260, damping: 16, delay: 0.75 }
        }
      />
    </motion.svg>
  );
}

const PETAL_SETS = [
  ["#fff3d6", "#ffd1e3", "#cfe6ff", "#ffe9c2"],
  ["#ffd9a8", "#ff9fc2", "#ffc58a", "#ffb3cf"],
  ["#dff3ff", "#bfe0ff", "#e6f0ff", "#ffffff"],
];

/** The small thinking flower beside a running step (PDF p8, p16–19). */
export function Bloom({ size = 18 }: { size?: number }) {
  const ok = useMotionOK();
  const [set, setSet] = useState(0);
  useEffect(() => {
    if (!ok) return;
    const t = setInterval(() => setSet((s) => (s + 1) % PETAL_SETS.length), 1400);
    return () => clearInterval(t);
  }, [ok]);
  const colors = PETAL_SETS[set];
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="-12 -12 24 24"
      aria-hidden
      className="leo-bloom"
      animate={ok ? { rotate: 360 } : undefined}
      transition={{ duration: 4, ease: "linear", repeat: Infinity }}
    >
      {[0, 90, 180, 270].map((a, i) => (
        <motion.ellipse
          key={a}
          cx="0"
          cy="-5.2"
          rx="4.6"
          ry="5.6"
          transform={`rotate(${a})`}
          animate={{ fill: colors[i], scale: ok ? [1, 0.82, 1] : 1 }}
          transition={{ fill: { duration: 0.6 }, scale: { duration: 1.4, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" } }}
        />
      ))}
      <circle r="2.2" fill="#fff" opacity="0.9" />
    </motion.svg>
  );
}

const DOT_SETS = [
  ["#ffb35c", "#ff5c8a", "#ff5c8a", "#ffb35c"],
  ["#c4e86b", "#7fd36b", "#7fd36b", "#c4e86b"],
  ["#ffb35c", "#ffb35c", "#6f8cff", "#6f8cff"],
  ["#6f8cff", "#ffb35c", "#ff5c8a", "#c4e86b"],
];

/** Four-dot working loader (PDF p9–12): colours hop round the square. */
export function DotLoader({ size = 16 }: { size?: number }) {
  const ok = useMotionOK();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!ok) return;
    const t = setInterval(() => setI((n) => n + 1), 520);
    return () => clearInterval(t);
  }, [ok]);
  const colors = DOT_SETS[Math.floor(i / 4) % DOT_SETS.length];
  const r = size * 0.19;
  const o = size * 0.26;
  const pos = [
    [-o, -o],
    [o, -o],
    [o, o],
    [-o, o],
  ];
  return (
    <svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} aria-hidden className="leo-dots">
      {pos.map(([x, y], k) => {
        const active = k === i % 4;
        return (
          <motion.circle
            key={k}
            cx={x}
            cy={y}
            r={r}
            animate={{ fill: colors[k], scale: ok && active ? 1.28 : 1, opacity: ok && !active ? 0.82 : 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 18 }}
            style={{ transformOrigin: `${x}px ${y}px` }}
          />
        );
      })}
    </svg>
  );
}

/** Label with a light sweep while the step runs (PDF p9: "Check rep|o exists via API"). */
export function Shimmer({ children, on = true }: { children: React.ReactNode; on?: boolean }) {
  const ok = useMotionOK();
  return <span className={`leo-shimmer ${on && ok ? "is-on" : ""}`}>{children}</span>;
}

/** Deterministic 8×8 pixel avatar (PDF p21) that assembles itself and blinks. */
export function PixelAvatar({ seed, hue, size = 48 }: { seed: string; hue: number; size?: number }) {
  const ok = useMotionOK();
  const cells = useMemo(() => {
    let h = 2166136261;
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
    const out: { x: number; y: number; l: number; d: number }[] = [];
    // round blob mask, mirrored left/right
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 4; x++) {
        const dx = 3.5 - x;
        const dy = y - 3.5;
        if (dx * dx + dy * dy > 15.5) continue;
        const l = 62 + Math.floor(rnd() * 4) * 8;
        const d = rnd();
        out.push({ x, y, l, d }, { x: 7 - x, y, l: l + (rnd() > 0.6 ? 8 : 0), d: rnd() });
      }
    return out;
  }, [seed]);
  const px = size / 8;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="leo-pixel" aria-hidden>
      {cells.map((c, k) => (
        <motion.rect
          key={k}
          x={c.x * px}
          y={c.y * px}
          width={px + 0.4}
          height={px + 0.4}
          fill={`hsl(${hue} 78% ${c.l}%)`}
          initial={ok ? { opacity: 0, scale: 0.2 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.05 + c.d * 0.35, type: "spring", stiffness: 500, damping: 24 }}
          style={{ transformOrigin: `${c.x * px + px / 2}px ${c.y * px + px / 2}px` }}
        />
      ))}
      {[2.6, 4.8].map((ex) => (
        <motion.rect
          key={ex}
          x={ex * px}
          y={3 * px}
          width={px * 0.7}
          height={px * 1.4}
          rx={px * 0.2}
          fill="#fff"
          animate={ok ? { scaleY: [1, 1, 0.1, 1] } : undefined}
          transition={{ duration: 3.8, times: [0, 0.9, 0.95, 1], repeat: Infinity, delay: 0.8 }}
          style={{ transformOrigin: `${ex * px}px ${3.7 * px}px` }}
        />
      ))}
    </svg>
  );
}

/** Soft gradient orb used in the agent chat header (PDF p22). */
export function AgentDot({ hue, size = 28 }: { hue: number; size?: number }) {
  return (
    <span
      className="leo-agent-dot"
      aria-hidden
      style={{ width: size, height: size, background: `radial-gradient(circle at 35% 30%, hsl(${hue} 100% 88%), hsl(${hue} 85% 66%) 55%, hsl(${hue} 70% 52%))` }}
    />
  );
}
