/* The one profile card. The person screen shows it full size; Settings → Profile shows
   the same card as a live preview while you type, so what you see is what others see. */
import type { ReactNode } from "react";
import type { User } from "@shared";
import { toneFromAccent, type Tone } from "../lib/onboarding";
import { Avatar } from "./kit";
import { Px } from "./px";
import { resolveApiUrl } from "../config";

const AV_ORDER: Tone[] = [
  "lilac",
  "sky",
  "mint",
  "peach",
  "rose",
  "lilac",
  "sky",
];

export function personTone(
  u: Pick<User, "id"> & { accent?: string | null },
): Tone {
  const picked = toneFromAccent(u.accent);
  if (picked) return picked;
  // Same pick as the avatar fallback in kit.tsx, so the cover matches the face.
  let h = 0;
  for (let i = 0; i < u.id.length; i++) h = (h * 31 + u.id.charCodeAt(i)) | 0;
  return AV_ORDER[Math.abs(h) % AV_ORDER.length];
}

/** Banner presets. Each is the same block cover drawn with a different rhythm. */
export const BANNERS = [
  { id: "blocks", name: "Blocks" },
  { id: "skyline", name: "Skyline" },
  { id: "steps", name: "Steps" },
  { id: "wave", name: "Wave" },
  { id: "dusk", name: "Dusk" },
  { id: "confetti", name: "Confetti" },
  { id: "plain", name: "Plain" },
] as const;
export type BannerId = (typeof BANNERS)[number]["id"];

/** "preset:wave" → { preset: "wave" }; a URL → { image }; nothing → the default blocks. */
export function parseBanner(b?: string | null): { preset: BannerId; image?: string } {
  if (!b) return { preset: "blocks" };
  if (b.startsWith("preset:")) {
    const id = b.slice(7) as BannerId;
    return { preset: BANNERS.some((x) => x.id === id) ? id : "blocks" };
  }
  return { preset: "blocks", image: resolveApiUrl(b) };
}

function heights(preset: BannerId, seed: string, count: number) {
  let h = 7;
  for (const c of seed) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: count }, (_, i) => {
    h = (h * 1103515245 + 12345) >>> 0;
    const r = h % 3;
    const lit = (h >> 4) % 4 === 0;
    switch (preset) {
      case "skyline":
        return { rise: 1 + ((h >> 3) % 5), lit: (h >> 6) % 3 === 0 };
      case "steps":
        return { rise: 1 + Math.floor((i / Math.max(1, count - 1)) * 4), lit: i === count - 1 };
      case "wave":
        return { rise: 2 + Math.round(Math.sin((i / count) * Math.PI * 2) * 1.5), lit: i % 4 === 1 };
      case "confetti":
        return { rise: 1 + r, lit: (h >> 5) % 2 === 0, scatter: true };
      case "plain":
        return { rise: 0, lit: false };
      default:
        return { rise: 1 + r, lit };
    }
  });
}

/** A row of soft blocks across the cover, seeded by the user so each cover is theirs. */
export function Cover({ seed, count, banner }: { seed: string; count: number; banner?: string | null }) {
  const { preset, image } = parseBanner(banner);
  // Small covers fit three blocks; the full card has room for five.
  const cap = count <= 9 ? 3 : 5;
  const cols = image ? [] : heights(preset, seed, count).map((c) => ({ ...c, rise: Math.min(c.rise, cap) }));
  return (
    <div className="pc-cover" data-banner={image ? "image" : preset} aria-hidden>
      {image ? <img className="pc-cover-img" src={image} alt="" decoding="async" /> : null}
      {cols.map((c, i) => (
        <span key={`${preset}-${i}`} className="pc-col" style={{ ["--i" as string]: i }} data-scatter={"scatter" in c || undefined}>
          {Array.from({ length: c.rise }, (_, k) => (
            <i key={k} data-lit={c.lit && k === c.rise - 1 ? "" : undefined} />
          ))}
        </span>
      ))}
    </div>
  );
}

export function ProfileCard({
  user,
  online,
  actions,
  facts,
  compact,
}: {
  user: Pick<
    User,
    | "id"
    | "display_name"
    | "username"
    | "avatar_url"
    | "banner"
    | "status"
    | "about"
    | "created_at"
  > & {
    accent?: string | null;
  };
  online?: boolean;
  actions?: ReactNode;
  facts?: ReactNode;
  compact?: boolean;
}) {
  const tone = personTone(user);
  const joined = new Date(user.created_at).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  return (
    <article
      className="pc"
      data-tone={tone}
      data-compact={compact || undefined}
    >
      <Cover seed={user.id} count={compact ? 9 : 14} banner={user.banner} />
      <div className="pc-body">
        <div className="pc-av">
          <Avatar user={user} size={compact ? 72 : 96} square />
          {online && <span className="pc-led" aria-label="Online" />}
        </div>
        <div className="pc-id">
          <h1 className="pc-name">{user.display_name || user.username}</h1>
          <p className="pc-handle m-mono">
            @{user.username}
            {online ? <span className="pc-on">online</span> : null}
          </p>
        </div>
        {actions && <div className="pc-actions">{actions}</div>}
        {user.status ? (
          <p className="pc-status">
            <span className="pc-status-dot" aria-hidden />
            {user.status}
          </p>
        ) : null}
        {user.about ? <p className="pc-about">{user.about}</p> : null}
        <div className="pc-facts">
          <span>
            <Px name="clock" size={11} bevel={false} /> Joined {joined}
          </span>
          {facts}
        </div>
      </div>
    </article>
  );
}
