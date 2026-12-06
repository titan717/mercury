/**
 * Connections, Discord style: link the accounts you want on your profile.
 * Spotify and GitHub are verified (OAuth); the rest are handles you type.
 * Spotify also shows what you're listening to right now.
 */
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiRaw, errorMessage } from "../lib/api";
import { HttpError } from "../lib/httpError";
import { toast } from "../stores/toast";
import { Btn, Toggle } from "./kit";
import { Px } from "./px";

export interface Connection {
  provider: string;
  handle: string | null;
  url: string | null;
  visible: boolean;
  verified: boolean;
  label: string;
}
export interface NowPlaying {
  title: string;
  artists: string[];
  album: string;
  art: string | null;
  url: string | null;
  progress_ms: number;
  duration_ms: number;
  at: string;
}

/** Brand marks drawn small and flat so they sit with Mercury's pixel icons. */
export const PROVIDERS: { id: string; label: string; color: string; hint: string; verified?: boolean; glyph: string }[] = [
  { id: "spotify", label: "Spotify", color: "#1db954", hint: "Show what you're listening to", verified: true, glyph: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.6 14.4a.62.62 0 0 1-.86.2c-2.35-1.43-5.3-1.76-8.79-.96a.62.62 0 1 1-.28-1.21c3.81-.87 7.09-.5 9.73 1.11.3.18.38.57.2.86Zm1.23-2.73a.78.78 0 0 1-1.07.26c-2.69-1.65-6.79-2.13-9.97-1.17a.78.78 0 1 1-.45-1.49c3.63-1.1 8.15-.57 11.23 1.33.37.22.48.7.26 1.07Zm.1-2.85C14.7 8.9 9.39 8.72 6.3 9.66a.94.94 0 1 1-.54-1.8c3.55-1.07 9.43-.87 13.14 1.34a.94.94 0 0 1-.97 1.62Z" },
  { id: "github", label: "GitHub", color: "#24292f", hint: "Linked from your GitHub integration", verified: true, glyph: "M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85V21c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" },
  { id: "youtube", label: "YouTube", color: "#ff0033", hint: "Your channel handle", glyph: "M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.27 5 12 5 12 5s-6.27 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.76 1.77C5.73 19 12 19 12 19s6.27 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8ZM10 15V9l5.2 3L10 15Z" },
  { id: "twitch", label: "Twitch", color: "#9146ff", hint: "Your channel name", glyph: "M4 3 3 6v13h4v2h2.5l2-2h3l4.5-4.5V3H4Zm14 10.5L15.5 16h-4l-2 2v-2H6V5h12v8.5ZM14 7.5h1.75v4.75H14V7.5Zm-4.25 0h1.75v4.75H9.75V7.5Z" },
  { id: "x", label: "X", color: "#111111", hint: "Your @handle", glyph: "M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.84-6.32L5.45 21H2.38l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58l11.09 14.47Z" },
  { id: "instagram", label: "Instagram", color: "#e1306c", hint: "Your username", glyph: "M12 7.4a4.6 4.6 0 1 0 0 9.2 4.6 4.6 0 0 0 0-9.2Zm0 7.6a3 3 0 1 1 0-6 3 3 0 0 1 0 6Zm4.8-8.9a1.08 1.08 0 1 0 0 2.16 1.08 1.08 0 0 0 0-2.16ZM12 3.6c2.73 0 3.05 0 4.13.06 2.77.13 4.07 1.45 4.2 4.2.05 1.08.06 1.4.06 4.14s0 3.05-.06 4.13c-.13 2.75-1.42 4.07-4.2 4.2-1.08.05-1.4.06-4.13.06s-3.06 0-4.14-.06c-2.78-.13-4.07-1.45-4.2-4.2C3.6 15.05 3.6 14.73 3.6 12s0-3.06.06-4.14c.13-2.75 1.42-4.07 4.2-4.2C8.94 3.6 9.27 3.6 12 3.6Z" },
  { id: "tiktok", label: "TikTok", color: "#111111", hint: "Your username", glyph: "M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-1.84-2.48V9.77a5.68 5.68 0 1 0 4.93 5.63V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" },
  { id: "reddit", label: "Reddit", color: "#ff4500", hint: "Your username", glyph: "M22 12.1a2.2 2.2 0 0 0-3.72-1.6 10.8 10.8 0 0 0-5.86-1.85l1-4.7 3.27.7a1.56 1.56 0 1 0 .16-.77l-3.65-.78a.4.4 0 0 0-.47.3l-1.11 5.25a10.8 10.8 0 0 0-5.94 1.85 2.2 2.2 0 1 0-2.42 3.6 4.3 4.3 0 0 0-.05.66c0 3.37 3.92 6.1 8.76 6.1s8.76-2.73 8.76-6.1a4.3 4.3 0 0 0-.05-.66A2.2 2.2 0 0 0 22 12.1ZM7 13.66a1.56 1.56 0 1 1 3.12 0 1.56 1.56 0 0 1-3.12 0Zm8.72 4.13a5.7 5.7 0 0 1-3.72 1.16 5.7 5.7 0 0 1-3.72-1.16.4.4 0 0 1 .57-.57 4.9 4.9 0 0 0 3.15.94 4.9 4.9 0 0 0 3.15-.94.4.4 0 0 1 .57.57Zm-.28-2.57a1.56 1.56 0 1 1 0-3.12 1.56 1.56 0 0 1 0 3.12Z" },
  { id: "steam", label: "Steam", color: "#1b2838", hint: "Your custom profile URL name", glyph: "M12 2a10 10 0 0 0-9.96 9.2l5.36 2.21a2.83 2.83 0 0 1 1.6-.5h.16l2.38-3.45v-.05a3.77 3.77 0 1 1 3.77 3.77h-.09l-3.4 2.42v.13a2.83 2.83 0 0 1-5.6.56L2.4 14.7A10 10 0 1 0 12 2Zm-4.27 15.17-1.23-.5a2.12 2.12 0 1 0 1.17-2.9l1.27.53a1.56 1.56 0 1 1-1.2 2.87Zm9.43-7.78a2.51 2.51 0 1 0-5.02 0 2.51 2.51 0 0 0 5.02 0Zm-4.4 0a1.89 1.89 0 1 1 3.78 0 1.89 1.89 0 0 1-3.78 0Z" },
  { id: "bluesky", label: "Bluesky", color: "#1185fe", hint: "Like you.bsky.social", glyph: "M6.34 4.04C8.6 5.74 11.05 9.18 12 11.07c.95-1.9 3.4-5.33 5.66-7.03 1.64-1.23 4.29-2.18 4.29.85 0 .6-.35 5.06-.55 5.78-.7 2.53-3.28 3.17-5.57 2.78 4 .68 5.02 2.94 2.82 5.2-4.17 4.28-6-1.07-6.46-2.44l-.19-.56-.19.56c-.46 1.37-2.29 6.72-6.46 2.44-2.2-2.26-1.18-4.52 2.82-5.2-2.29.39-4.87-.25-5.57-2.78C2.4 9.95 2.05 5.49 2.05 4.9c0-3.03 2.65-2.08 4.29-.85Z" },
  { id: "linkedin", label: "LinkedIn", color: "#0a66c2", hint: "The name after linkedin.com/in/", glyph: "M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05a3.75 3.75 0 0 1 3.37-1.85c3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45Z" },
  { id: "website", label: "Website", color: "#6a4cf0", hint: "A full https:// link", glyph: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.92 6h-2.95a15.7 15.7 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.92 8ZM12 4.04A14 14 0 0 1 13.91 8h-3.82A14 14 0 0 1 12 4.04ZM4.26 14a8.2 8.2 0 0 1 0-4h3.38a16.5 16.5 0 0 0 0 4H4.26Zm.82 2h2.95a15.7 15.7 0 0 0 1.38 3.56A8 8 0 0 1 5.08 16ZM8.03 8H5.08a8 8 0 0 1 4.33-3.56A15.7 15.7 0 0 0 8.03 8ZM12 19.96A14 14 0 0 1 10.09 16h3.82A14 14 0 0 1 12 19.96ZM14.34 14H9.66a14.7 14.7 0 0 1 0-4h4.68a14.7 14.7 0 0 1 0 4Zm.25 5.56A15.7 15.7 0 0 0 15.97 16h2.95a8.03 8.03 0 0 1-4.33 3.56ZM16.36 14a16.5 16.5 0 0 0 0-4h3.38a8.2 8.2 0 0 1 0 4h-3.38Z" },
];
const P = Object.fromEntries(PROVIDERS.map((p) => [p.id, p]));

export function Brand({ id, size = 18 }: { id: string; size?: number }) {
  const p = P[id];
  if (!p) return <Px name="link" size={size - 4} bevel={false} />;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden focusable="false">
      <path d={p.glyph} fill="currentColor" />
    </svg>
  );
}

const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

/** "Listening to Spotify" card with a live progress bar and a bouncing equalizer. */
export function NowPlayingCard({ np, compact }: { np: NowPlaying; compact?: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const elapsed = Math.min(np.duration_ms, np.progress_ms + (now - new Date(np.at).getTime()));
  const pct = np.duration_ms ? (elapsed / np.duration_ms) * 100 : 0;
  return (
    <a className="np" data-compact={compact || undefined} href={np.url ?? undefined} target="_blank" rel="noopener noreferrer" aria-label={`Listening to ${np.title} by ${np.artists.join(", ")} on Spotify`}>
      <span className="np-art">
        {np.art ? <img src={np.art} alt="" loading="lazy" /> : <Brand id="spotify" size={22} />}
      </span>
      <span className="np-main">
        <span className="np-kicker">
          <span className="np-eq" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </span>
          Listening on Spotify
        </span>
        <b>{np.title}</b>
        <span className="np-by">{np.artists.join(", ")}</span>
        {!compact && (
          <span className="np-bar" aria-hidden>
            <span className="np-t">{fmt(elapsed)}</span>
            <span className="np-track">
              <i style={{ width: `${pct}%` }} />
            </span>
            <span className="np-t">{fmt(np.duration_ms)}</span>
          </span>
        )}
      </span>
    </a>
  );
}

/** Connection chips for a profile (yours or someone else's). Polls now-playing every 30s. */
export function ProfileConnections({ userId }: { userId: string }) {
  const [data, setData] = useState<{ connections: Connection[]; now_playing: NowPlaying | null } | null>(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      apiRaw<{ connections: Connection[]; now_playing: NowPlaying | null }>("GET /v1/users/:id/connections", { params: { id: userId } })
        .then((d) => live && setData(d))
        .catch(() => live && setData({ connections: [], now_playing: null }));
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 30_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [userId]);
  if (!data || (!data.connections.length && !data.now_playing)) return null;
  return (
    <div className="pconn">
      {data.now_playing && <NowPlayingCard np={data.now_playing} />}
      {data.connections.length > 0 && (
        <div className="pconn-chips">
          {data.connections.map((c, i) => (
            <a
              key={c.provider}
              className="pconn-chip"
              href={c.url ?? undefined}
              target="_blank"
              rel="noopener noreferrer me"
              style={{ ["--brand" as string]: P[c.provider]?.color ?? "var(--ember)", ["--i" as string]: i }}
              title={`${c.label}${c.verified ? " · verified" : ""}`}
            >
              <span className="pconn-ic">
                <Brand id={c.provider} size={15} />
              </span>
              <span className="pconn-name">{c.provider === "website" ? (c.handle ?? "").replace(/^https:\/\//, "") : c.handle}</span>
              {c.verified && (
                <span className="pconn-ok" aria-label="Verified">
                  <Px name="check" size={9} bevel={false} />
                </span>
              )}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

/** Settings > Connections. */
export function ConnectionsSettings({ userId }: { userId: string }) {
  const [list, setList] = useState<Connection[] | null>(null);
  const [np, setNp] = useState<NowPlaying | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();

  const reload = async () => {
    try {
      const r = await apiRaw<{ connections: Connection[]; now_playing: NowPlaying | null }>("GET /v1/users/:id/connections", { params: { id: userId } });
      setList(r.connections);
      setNp(r.now_playing);
    } catch {
      setList([]);
    }
  };
  useEffect(() => {
    void reload();
    const sp = params.get("spotify");
    if (sp) {
      if (sp === "connected") toast.success("Spotify is connected. Play something to see it on your profile.");
      else if (sp === "denied") toast.error("Spotify wasn't connected. You can try again any time.");
      else toast.error("Spotify couldn't finish connecting. Try again.");
      params.delete("spotify");
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const byId = Object.fromEntries((list ?? []).map((c) => [c.provider, c]));

  const save = async (provider: string, body: { handle?: string; visible?: boolean }) => {
    setBusy(provider);
    try {
      const r = await apiRaw<{ connections: Connection[] }>("PUT /v1/me/connections/:provider", { params: { provider }, body });
      setList(r.connections);
      setEditing(null);
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    } finally {
      setBusy(null);
    }
  };
  const remove = async (provider: string) => {
    setBusy(provider);
    try {
      await apiRaw("DELETE /v1/me/connections/:provider", { params: { provider } });
      setList((l) => (l ?? []).filter((c) => c.provider !== provider));
      if (provider === "spotify") setNp(null);
      toast.success("Disconnected");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  const spotify = async () => {
    setBusy("spotify");
    try {
      const r = await apiRaw<{ url: string }>("GET /v1/connections/spotify/start");
      location.assign(r.url);
    } catch (e) {
      setBusy(null);
      if (e instanceof HttpError && e.status === 503) toast.error("Spotify isn't switched on for this server yet. Ask the admin to add a Spotify app key.");
      else toast.error(errorMessage(e));
    }
  };

  return (
    <div className="section set-stack cn">
      <p className="cn-lede">Add the accounts you want people to see on your profile. You decide which ones show.</p>
      {np && <NowPlayingCard np={np} />}
      <div className="cn-grid">
        {PROVIDERS.map((p, i) => {
          const c = byId[p.id];
          const on = !!c;
          const isEditing = editing === p.id;
          return (
            <div key={p.id} className="cn-card" data-on={on || undefined} data-editing={isEditing || undefined} style={{ ["--brand" as string]: p.color, ["--i" as string]: i }}>
              <span className="cn-logo">
                <Brand id={p.id} size={20} />
              </span>
              <div className="cn-main">
                <b>
                  {p.label}
                  {c?.verified && (
                    <span className="cn-verified">
                      <Px name="check" size={9} bevel={false} /> Verified
                    </span>
                  )}
                </b>
                {isEditing ? (
                  <form
                    className="cn-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void save(p.id, { handle: draft.trim() });
                    }}
                  >
                    <input className="m-input" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={p.hint} aria-label={`${p.label} ${p.hint}`} spellCheck={false} autoCapitalize="none" />
                    <Btn type="submit" tone="primary" className="cn-btn" busy={busy === p.id} disabled={!draft.trim()}>
                      Save
                    </Btn>
                    <Btn type="button" className="cn-btn" onClick={() => setEditing(null)}>
                      Cancel
                    </Btn>
                  </form>
                ) : (
                  <span className="cn-sub">{on ? (c.handle ?? p.label) : p.hint}</span>
                )}
              </div>
              {!isEditing && (
                <div className="cn-act">
                  {on && (
                    <Toggle label={`Show ${p.label} on profile`} on={c.visible} onChange={(v) => void save(p.id, { visible: v, ...(p.verified ? {} : { handle: c.handle ?? "" }) })} />
                  )}
                  {p.id === "github" ? (
                    !on && (
                      <Btn className="cn-btn" onClick={() => location.assign("/ai/plugins")}>
                        Link
                      </Btn>
                    )
                  ) : on ? (
                    <Btn className="cn-btn" tone="ghost" busy={busy === p.id} onClick={() => void remove(p.id)} aria-label={`Disconnect ${p.label}`}>
                      <Px name="close" size={12} bevel={false} />
                    </Btn>
                  ) : p.id === "spotify" ? (
                    <Btn className="cn-btn" tone="primary" busy={busy === p.id} onClick={() => void spotify()}>
                      Connect
                    </Btn>
                  ) : (
                    <Btn
                      className="cn-btn"
                      onClick={() => {
                        setDraft("");
                        setEditing(p.id);
                      }}
                    >
                      Add
                    </Btn>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
