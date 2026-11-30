import { useState } from "react";
import { resolveApiUrl } from "../config";

/**
 * Generated avatar hues: warm, teal and blue only. The purple/magenta band (roughly
 * 250-330deg) is never used, including the gradient's second stop (hue + AVATAR_HUE_SHIFT).
 */
export const AVATAR_HUES = [4, 14, 24, 34, 168, 182, 196, 206] as const;
export const AVATAR_HUE_SHIFT = 22;
/** Saturation/lightness of the two gradient stops; dark enough for white initials at AA (4.5:1). */
export const AVATAR_STOPS = [
  { s: 58, l: 32 },
  { s: 54, l: 28 },
] as const;
const HUES = AVATAR_HUES;
export function avatarGradient(hue: number) {
  const [a, b] = AVATAR_STOPS;
  return `linear-gradient(140deg, hsl(${hue} ${a.s}% ${a.l}%), hsl(${hue + AVATAR_HUE_SHIFT} ${b.s}% ${b.l}%))`;
}
export function hueFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return HUES[h % HUES.length];
}
export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: number;
  online?: boolean;
  seed?: string;
  /** Omit to follow the Appearance setting (--r-avatar: squircle or circle). */
  shape?: "circle" | "squircle";
  /** Separator ring in the surface colour (stacks). */
  ring?: boolean;
  /** Signature orbit ring: "new" = ember ring (unseen story / new), "online" = presence ring. */
  orbit?: "new" | "online";
  className?: string;
}

export function Avatar({ name, src, size = 40, online, seed, shape, ring, orbit, className = "" }: AvatarProps) {
  const [broken, setBroken] = useState(false);
  const url = resolveApiUrl(src);
  const hue = hueFor(seed ?? name);
  return (
    <span
      className={`avatar avatar-${shape ?? "auto"} ${ring ? "avatar-ring" : ""} ${orbit ? `avatar-orbit is-${orbit}` : ""} ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.38), ["--hue" as string]: hue }}
      aria-hidden={false}
      role="img"
      aria-label={name}
    >
      {url && !broken ? <img src={url} alt="" onError={() => setBroken(true)} draggable={false} /> : <span>{initials(name)}</span>}
      {online !== undefined && <span className={`presence ${online ? "is-online presence-dot" : ""}`} style={{ width: Math.max(9, size * 0.26), height: Math.max(9, size * 0.26) }} />}
    </span>
  );
}

export function AvatarStack({ people, size = 28, max = 4 }: { people: { id: string; name: string; src?: string | null }[]; size?: number; max?: number }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <span className="avatar-stack">
      {shown.map((p) => (
        <Avatar key={p.id} name={p.name} src={p.src} seed={p.id} size={size} ring />
      ))}
      {extra > 0 && (
        <span className="avatar avatar-auto avatar-ring avatar-more" style={{ width: size, height: size, fontSize: size * 0.36 }}>
          +{extra}
        </span>
      )}
    </span>
  );
}

/** Stacked avatar for group conversations without an image. */
export function GroupAvatar({ names, size = 44, src, seed }: { names: string[]; size?: number; src?: string | null; seed: string }) {
  if (src || names.length < 2) return <Avatar name={names[0] ?? "Group"} src={src} size={size} seed={seed} />;
  const s = Math.round(size * 0.68);
  return (
    <span className="group-avatar" style={{ width: size, height: size }}>
      <Avatar name={names[0]} size={s} seed={names[0]} className="ga-a" />
      <Avatar name={names[1]} size={s} seed={names[1]} className="ga-b" ring />
    </span>
  );
}
