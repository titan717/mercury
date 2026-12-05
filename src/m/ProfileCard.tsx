/* The one profile card. The person screen shows it full size; Settings → Profile shows
   the same card as a live preview while you type, so what you see is what others see. */
import type { ReactNode } from "react";
import type { User } from "@shared";
import { toneFromAccent, type Tone } from "../lib/onboarding";
import { Avatar } from "./kit";
import { Px } from "./px";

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

/** A row of soft blocks across the cover, seeded by the user so each cover is theirs. */
function Cover({ seed, count }: { seed: string; count: number }) {
  let h = 7;
  for (const c of seed) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  const cols = Array.from({ length: count }, (_, i) => {
    h = (h * 1103515245 + 12345) >>> 0;
    return { i, rise: 1 + (h % 3), lit: (h >> 4) % 4 === 0 };
  });
  return (
    <div className="pc-cover" aria-hidden>
      {cols.map((c) => (
        <span key={c.i} className="pc-col" style={{ ["--i" as string]: c.i }}>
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
      <Cover seed={user.id} count={compact ? 9 : 14} />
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
