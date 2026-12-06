import { useEffect, useRef, useState } from "react";
import { Avatar } from "../../m/kit";
import { Px } from "../../m/px";
import { getEngine, useCalls, type ActiveCall } from "../../stores/calls";
import { useChat } from "../../stores/chat";
import { useSession } from "../../stores/session";
import { formatDuration } from "../../lib/voice/format";
import { haptic } from "../../lib/haptics";
import "../../m/call.css";

function useNow(on: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

function Video({ stream, mirror, contain }: { stream: MediaStream; mirror?: boolean; contain?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && el.srcObject !== stream) el.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted className={`cs-video${mirror ? " is-mirror" : ""}${contain ? " is-contain" : ""}`} />;
}

const hasLiveVideo = (s: MediaStream | null | undefined) => !!s?.getVideoTracks().some((t) => t.readyState === "live" && t.enabled && !t.muted);

interface TileProps {
  name: string;
  userId?: string;
  avatarUrl?: string | null;
  stream: MediaStream | null;
  showVideo: boolean;
  speaking: boolean;
  mic: boolean;
  local?: boolean;
  screen?: boolean;
  state?: string;
}

function Tile({ name, userId, avatarUrl, stream, showVideo, speaking, mic, local, screen, state }: TileProps) {
  const video = showVideo && stream && hasLiveVideo(stream);
  return (
    <div className={`cs-tile${speaking ? " is-speaking" : ""}${video ? " has-video" : ""}${screen ? " is-screen" : ""}`} data-state={state}>
      {video ? (
        <Video stream={stream!} mirror={local && !screen} contain={screen} />
      ) : (
        <div className="cs-tile-face">
          <span className="cs-halo" aria-hidden />
          <Avatar user={userId ? { id: userId, display_name: name, username: name, avatar_url: avatarUrl ?? null } : undefined} name={name} url={avatarUrl} size={92} />
        </div>
      )}
      <div className="cs-tile-label">
        {!mic && (
          <span className="cs-muted" aria-label="Muted">
            <Px name="micOff" size={11} bevel={false} />
          </span>
        )}
        <span className="truncate">{screen ? `${name}'s screen` : name}</span>
        {state === "connecting" || state === "new" ? <span className="cs-spark" aria-hidden /> : null}
      </div>
    </div>
  );
}

function statusLine(a: ActiveCall, elapsed: number) {
  switch (a.phase) {
    case "calling":
      return "Calling";
    case "ringing":
      return "Ringing";
    case "connecting":
      return "Connecting";
    case "reconnecting":
      return "Reconnecting";
    case "ended":
    case "failed":
      return a.reason ?? "Call ended";
    default:
      return formatDuration(elapsed);
  }
}

export function CallStage() {
  const a = useCalls((s) => s.active)!;
  useCalls((s) => s.version);
  const end = useCalls((s) => s.end);
  const start = useCalls((s) => s.start);
  const minimized = useCalls((s) => s.minimized);
  const setMinimized = useCalls((s) => s.setMinimized);
  const me = useSession((s) => s.user);
  const users = useChat((s) => s.users);
  const conv = useChat((s) => s.conversations[a.conversation_id]);
  const [, force] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const live = a.phase === "connected" || a.phase === "reconnecting";
  const now = useNow(live);
  const elapsed = a.connectedAt ? (now - a.connectedAt) / 1000 : 0;
  const e = getEngine();
  const video = a.kind === "video";
  const over = a.phase === "ended" || a.phase === "failed";
  const status = statusLine(a, elapsed);

  // Demo calls have no engine; keep local toggles in component state.
  const [demoMic, setDemoMic] = useState(true);
  const [demoCam, setDemoCam] = useState(video);
  const mic = e ? e.mic : demoMic;
  const camera = e ? e.camera : demoCam;
  const screen = e?.screen ?? false;

  const other = conv?.members.find((m) => m.id !== me?.id);
  const otherUser = (other && (users[other.id] ?? other)) || (a.peer_user_id ? users[a.peer_user_id] : undefined);

  const toggle = async (what: "mic" | "camera" | "screen") => {
    haptic(10);
    setNotice(null);
    if (!e) {
      if (what === "mic") setDemoMic((v) => !v);
      if (what === "camera") setDemoCam((v) => !v);
      return;
    }
    let err: string | null = null;
    if (what === "mic") e.setMic(!e.mic);
    if (what === "camera") err = await e.setCamera(!e.camera);
    if (what === "screen") err = await e.setScreen(!e.screen);
    if (err) setNotice(err);
    force((x) => x + 1);
  };

  const leave = () => {
    haptic(16);
    end();
  };
  const again = () => {
    const { conversation_id, kind, title } = a;
    end();
    void start({ conversation_id, kind, title });
  };

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable]") || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.key === "m" || ev.key === "M") void toggle("mic");
      if ((ev.key === "v" || ev.key === "V") && video) void toggle("camera");
      if (ev.key === "Escape" && !minimized && !over) setMinimized(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const message = notice ?? a.notice ?? null;
  const blocked = e?.audioBlocked;
  const canShare = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia && !a.demo;

  const controls = (
    <div className="cs-controls" role="toolbar" aria-label="Call controls">
      <button type="button" className={`cs-btn${mic ? "" : " is-off"}`} onClick={() => void toggle("mic")} aria-pressed={!mic} aria-label={mic ? "Mute microphone" : "Unmute microphone"} title={mic ? "Mute (M)" : "Unmute (M)"} disabled={over}>
        <Px name={mic ? "mic" : "micOff"} size={18} bevel={false} />
        <span className="cs-btn-tip">{mic ? "Mute" : "Unmute"}</span>
      </button>
      {video && (
        <button type="button" className={`cs-btn${camera ? "" : " is-off"}`} onClick={() => void toggle("camera")} aria-pressed={!camera} aria-label={camera ? "Turn camera off" : "Turn camera on"} title="Camera (V)" disabled={over}>
          <Px name={camera ? "video" : "videoOff"} size={18} bevel={false} />
          <span className="cs-btn-tip">Camera</span>
        </button>
      )}
      {canShare && !minimized && (
        <button type="button" className={`cs-btn${screen ? " is-on" : ""}`} onClick={() => void toggle("screen")} aria-pressed={screen} aria-label={screen ? "Stop sharing your screen" : "Share your screen"} disabled={a.phase !== "connected"}>
          <Px name="screen" size={18} bevel={false} />
          <span className="cs-btn-tip">{screen ? "Stop sharing" : "Share screen"}</span>
        </button>
      )}
      <button type="button" className="cs-btn cs-leave" onClick={leave} aria-label={over ? "Close" : a.phase === "calling" || a.phase === "ringing" ? "Cancel call" : "Leave call"}>
        <Px name={over ? "close" : "hangup"} size={18} bevel={false} />
        <span className="cs-btn-tip">{over ? "Close" : a.phase === "calling" || a.phase === "ringing" ? "Cancel" : "Leave"}</span>
      </button>
    </div>
  );

  if (minimized) {
    return (
      <div className="cs-pill" role="region" aria-label={`Call with ${a.title}`}>
        <button type="button" className="cs-pill-info" onClick={() => setMinimized(false)} title="Back to call">
          <span className={`cs-dot is-${a.phase}`} aria-hidden />
          <span className="cs-pill-text">
            <strong className="truncate">{a.title}</strong>
            <span>{status}</span>
          </span>
        </button>
        {controls}
      </div>
    );
  }

  const peers = e ? Array.from(e.peers.values()) : [];
  const remoteTiles: TileProps[] = a.demo
    ? live
      ? [{ name: otherUser?.display_name ?? a.title, userId: otherUser?.id, avatarUrl: otherUser?.avatar_url, stream: null, showVideo: false, speaking: Math.floor(elapsed / 3) % 2 === 0, mic: true }]
      : []
    : peers.map((p) => {
        const u = users[p.userId];
        return { name: u?.display_name ?? "Guest", userId: p.userId, avatarUrl: u?.avatar_url, stream: p.stream, showVideo: p.camera || p.screen, speaking: p.speaking, mic: p.mic, screen: p.screen, state: p.state };
      });
  const localTile: TileProps = {
    name: "You",
    userId: me?.id,
    avatarUrl: me?.avatar_url,
    stream: screen ? (e?.screenStream ?? null) : (e?.local ?? null),
    showVideo: camera || screen,
    speaking: e?.localSpeaking ?? false,
    mic,
    local: true,
    screen,
  };
  const connectedView = live && remoteTiles.length > 0;
  const pip = video && connectedView && remoteTiles.length === 1;

  return (
    <div className={`cs ${video ? "is-video" : "is-voice"} is-${a.phase}`} role="dialog" aria-modal="true" aria-label={`${video ? "Video" : "Voice"} call with ${a.title}`}>
      <div className="cs-sky" aria-hidden>
        <span className="cs-cloud c1" />
        <span className="cs-cloud c2" />
        <span className="cs-cube k1" />
        <span className="cs-cube k2" />
        <span className="cs-cube k3" />
      </div>
      <header className="cs-top">
        <div className="cs-top-main">
          <h2 className="truncate">{a.title}</h2>
          <p className="cs-status" aria-live="polite">
            <span className={`cs-dot is-${a.phase}`} aria-hidden />
            {status}
            {(a.phase === "calling" || a.phase === "ringing" || a.phase === "connecting" || a.phase === "reconnecting") && <span className="cs-ellipsis" aria-hidden><i /><i /><i /></span>}
          </p>
        </div>
        {a.demo && <span className="cs-chip">Demo call</span>}
        {!over && (
          <button type="button" className="cs-icon" onClick={() => setMinimized(true)} aria-label="Minimize call" title="Minimize (Esc)">
            <Px name="chevDown" size={14} bevel={false} />
          </button>
        )}
      </header>

      {connectedView ? (
        <div className={`cs-grid n-${Math.min(remoteTiles.length + (pip ? 0 : 1), 9)}`}>
          {remoteTiles.map((t, i) => (
            <Tile key={`${t.userId}-${i}`} {...t} />
          ))}
          {!pip && <Tile {...localTile} />}
        </div>
      ) : (
        <div className="cs-center">
          <div className={`cs-hero${over ? " is-over" : ""}`}>
            <span className="cs-wave w1" aria-hidden />
            <span className="cs-wave w2" aria-hidden />
            <span className="cs-wave w3" aria-hidden />
            <Avatar user={otherUser ?? undefined} name={a.title} url={otherUser?.avatar_url} size={128} />
          </div>
          <p className="cs-hero-name">{a.title}</p>
          <p className="cs-hero-line">
            {over
              ? a.phase === "failed"
                ? "Nothing was sent. You can try again."
                : a.reason === "No answer"
                  ? "They might be away. Leave a message, or try again later."
                  : "Call ended"
              : a.phase === "calling"
                ? `Starting your ${video ? "camera and microphone" : "microphone"}`
                : a.phase === "ringing"
                  ? `${a.title.split(" ")[0]}'s device is ringing`
                  : "Finding the fastest path between you"}
          </p>
          {over && (
            <div className="cs-over-actions">
              <button type="button" className="cs-pillbtn primary" onClick={again}>
                <Px name="phone" size={13} bevel={false} /> Call again
              </button>
              <button type="button" className="cs-pillbtn" onClick={leave}>
                Close
              </button>
            </div>
          )}
        </div>
      )}

      {pip && (
        <div className="cs-pip">
          <Tile {...localTile} />
        </div>
      )}

      {(message || blocked) && (
        <div className="cs-banner" role="status">
          <Px name={blocked ? "volume" : "info"} size={14} bevel={false} />
          <span>{blocked ? "Your browser paused the call audio." : message}</span>
          {blocked ? (
            <button type="button" className="cs-pillbtn sm" onClick={() => void e?.resumeAudio()}>
              Play audio
            </button>
          ) : (
            <button type="button" className="cs-icon sm" onClick={() => {
                setNotice(null);
                useCalls.setState({ active: { ...a, notice: null } });
              }}
              aria-label="Dismiss">
              <Px name="close" size={10} bevel={false} />
            </button>
          )}
        </div>
      )}

      <footer className="cs-bottom">{controls}</footer>
    </div>
  );
}
