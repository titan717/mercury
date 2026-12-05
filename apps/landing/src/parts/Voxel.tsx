/* Isometric voxel blocks drawn as SVG. One cube is three faces on a 100x100 box;
   islands place cubes on an (x, y, z) grid and paint them back to front. */
import { useState, type CSSProperties } from "react";

export type Tone = "lilac" | "sky" | "mint" | "peach" | "rose" | "cloud";

/** top, left, right face colours per tone (light from the upper left). */
const FACES: Record<Tone, [string, string, string]> = {
  lilac: ["#ece6ff", "#cfc3fb", "#b6a6f4"],
  sky: ["#e3efff", "#c2d8fb", "#a6c2f1"],
  mint: ["#e0f7ec", "#b9e8d2", "#99d6bb"],
  peach: ["#ffeedd", "#fbd3ad", "#f2bb8c"],
  rose: ["#ffe6ee", "#f9c4d4", "#efa7bd"],
  cloud: ["#ffffff", "#e9e8f5", "#d8d6ea"],
};

export function Cube({ tone = "lilac", size = 48, style, className = "" }: { tone?: Tone; size?: number; style?: CSSProperties; className?: string }) {
  const [t, l, r] = FACES[tone];
  return (
    <svg className={`vox ${className}`} viewBox="0 0 100 100" width={size} height={size} style={style} aria-hidden>
      <path d="M50 6 92 28 50 50 8 28Z" fill={t} />
      <path d="M8 28 50 50 50 96 8 74Z" fill={l} />
      <path d="M92 28 50 50 50 96 92 74Z" fill={r} />
      <path d="M50 8.5 88 28.4" stroke="#fff" strokeOpacity=".9" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 28.4 50 8.5" stroke="#fff" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export type Block = [x: number, y: number, z: number, tone: Tone];

/** A little island of blocks. Every block can be poked: it hops and settles. */
export function Island({ blocks, unit = 56, className = "", label }: { blocks: Block[]; unit?: number; className?: string; label?: string }) {
  const [hop, setHop] = useState<string | null>(null);
  const half = unit * 0.42;
  const quarter = unit * 0.22;
  const rise = unit * 0.46;
  const sorted = [...blocks].sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[2] - b[2]);
  const xs = sorted.map(([x, y]) => (x - y) * half);
  const ys = sorted.map(([x, y, z]) => (x + y) * quarter - z * rise);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(...xs) - minX + unit;
  const h = Math.max(...ys) - minY + unit;
  return (
    <div className={`island ${className}`} style={{ width: w, height: h }} role={label ? "img" : undefined} aria-label={label}>
      {sorted.map((b, i) => {
        const key = b.join(".");
        return (
          <button
            key={key}
            type="button"
            tabIndex={-1}
            aria-hidden
            className="island-block"
            data-hop={hop === key || undefined}
            style={{ left: xs[i] - minX, top: ys[i] - minY, ["--d" as string]: `${i * 45}ms`, zIndex: i }}
            onPointerDown={() => {
              setHop(null);
              requestAnimationFrame(() => setHop(key));
            }}
            onAnimationEnd={(e) => e.animationName.startsWith("vx-hop") && setHop(null)}
          >
            <Cube tone={b[3]} size={unit} />
          </button>
        );
      })}
    </div>
  );
}
