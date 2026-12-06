import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Avatar } from "../../m/kit";
import { Px } from "../../m/px";
import { useCalls, type IncomingCall } from "../../stores/calls";
import { useSettings } from "../../stores/settings";
import { haptic } from "../../lib/haptics";
import "../../m/call.css";

/** Shown while the call chunk loads: the same waves as "Calling". */
export function CallConnecting({ label = "Connecting" }: { label?: string }) {
  return (
    <div className="cs-hero" role="status" aria-label={label}>
      <span className="cs-wave w1" aria-hidden />
      <span className="cs-wave w2" aria-hidden />
      <span className="cs-wave w3" aria-hidden />
      <span style={{ width: 96, height: 96, borderRadius: 30, background: "rgba(255,255,255,.14)" }} />
    </div>
  );
}

/**
 * A soft two-note chime, made on the fly so there is no audio file to load. Plays every 2.4s
 * while ringing, quietly, and never when the tab is muted by the user's sound setting.
 */
function useRingtone(on: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (!on) return;
    let ctx: AudioContext;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    } catch {
      return;
    }
    ctxRef.current = ctx;
    const chime = () => {
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
      const t0 = ctx.currentTime + 0.02;
      [
        [659.25, 0],
        [880, 0.18],
        [783.99, 0.36],
      ].forEach(([f, d]) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + d);
        g.gain.linearRampToValueAtTime(0.09, t0 + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.7);
        o.connect(g).connect(ctx.destination);
        o.start(t0 + d);
        o.stop(t0 + d + 0.75);
      });
    };
    chime();
    const t = window.setInterval(chime, 2400);
    return () => {
      clearInterval(t);
      void ctx.close().catch(() => {});
      ctxRef.current = null;
    };
  }, [on]);
}

export function IncomingCallScreen({ call, onAccept, onDecline }: { call: IncomingCall; onAccept: () => void; onDecline: () => void }) {
  const sounds = useSettings((s) => s.notif?.sounds ?? true);
  const accept = useRef<HTMLButtonElement>(null);
  useRingtone(sounds);
  useEffect(() => {
    haptic(30);
    const t = window.setInterval(() => haptic(30), 2400);
    accept.current?.focus();
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDecline();
      if (e.key === "Enter" && document.activeElement === document.body) onAccept();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onAccept, onDecline]);
  const video = call.kind === "video";
  return (
    <div className="ci2" role="alertdialog" aria-modal="true" aria-label={`Incoming ${video ? "video" : "voice"} call from ${call.title}`}>
      <div className="cs-sky" aria-hidden>
        <span className="cs-cloud c1" />
        <span className="cs-cloud c2" />
        <span className="cs-cube k1" />
        <span className="cs-cube k2" />
        <span className="cs-cube k3" />
      </div>
      <div className="ci2-who">
        <div className="ci2-face">
          <span className="cs-wave w1" aria-hidden />
          <span className="cs-wave w2" aria-hidden style={{ animationDelay: "0.6s" }} />
          <span className="cs-wave w3" aria-hidden style={{ animationDelay: "1.2s" }} />
          <Avatar user={call.from_id ? { id: call.from_id, display_name: call.title, username: call.title, avatar_url: call.avatar_url ?? null } : undefined} name={call.title} url={call.avatar_url} size={136} />
        </div>
        <h2 className="ci2-name">{call.title}</h2>
        <p className="ci2-kind">{video ? "Video call" : "Voice call"} for you</p>
      </div>
      <div className="ci2-actions">
        <div className="ci2-action">
          <button
            type="button"
            className="ci2-btn ci2-decline"
            aria-label="Decline"
            onClick={() => {
              haptic(12);
              onDecline();
            }}
          >
            <Px name="hangup" size={24} bevel={false} />
          </button>
          Decline
        </div>
        <div className="ci2-action">
          <button
            ref={accept}
            type="button"
            className="ci2-btn ci2-accept"
            aria-label="Accept"
            onClick={() => {
              haptic(12);
              onAccept();
            }}
          >
            <Px name={video ? "video" : "phone"} size={24} bevel={false} />
          </button>
          Accept
        </div>
      </div>
      <p className="ci2-hint">Enter to answer · Esc to decline</p>
    </div>
  );
}

/** Mounted globally (inside CallOverlay): shows the ringing screen when a call comes in. */
export function IncomingCallHost() {
  const incoming = useCalls((s) => s.incoming);
  const accept = useCalls((s) => s.accept);
  const decline = useCalls((s) => s.decline);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __secretsRing?: unknown; __secretsCalls?: unknown };
    w.__secretsRing = useCalls.getState().ring;
    w.__secretsCalls = useCalls;
    return () => {
      delete w.__secretsRing;
      delete w.__secretsCalls;
    };
  }, []);
  return createPortal(incoming ? <IncomingCallScreen key={incoming.id} call={incoming} onAccept={() => void accept()} onDecline={decline} /> : null, document.body);
}
