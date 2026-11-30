import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Phone, PhoneOff, Video } from "lucide-react";
import { Avatar, Mascot } from "../../ui";
import { useCalls, type IncomingCall } from "../../stores/calls";
import { dur, ease, spring, stagger, useMotionOK } from "../../lib/motion";
import { haptic } from "../../lib/haptics";
import "../../styles/calls.css";

/** Connecting: rings orbit the mascot (static rings under reduced motion). */
export function CallConnecting({ label = "Connecting" }: { label?: string }) {
  return (
    <div className="call-connecting" role="status" aria-label={label}>
      <div className="call-orbit" aria-hidden>
        <span className="co-ring co-a" />
        <span className="co-ring co-b" />
        <span className="co-ring co-c">
          <i className="co-diamond" />
        </span>
      </div>
      <Mascot size={112} state="think" glow />
    </div>
  );
}

/** Incoming call: the loudest moment in the app. Ripple rings + ember glow + pulsing accept. */
export function IncomingCallScreen({ call, onAccept, onDecline }: { call: IncomingCall; onAccept: () => void; onDecline: () => void }) {
  const ok = useMotionOK();
  useEffect(() => {
    haptic(30);
    if (!ok) return;
    const t = window.setInterval(() => haptic(30), 2200);
    return () => clearInterval(t);
  }, [ok]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onDecline();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onDecline]);
  const video = call.kind === "video";
  return (
    <motion.div
      className="call-incoming"
      role="alertdialog"
      aria-modal="true"
      aria-label={`Incoming ${video ? "video" : "voice"} call from ${call.title}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: dur.base, ease: ease.out }}
    >
      <div className="ci-glow" aria-hidden />
      <motion.div className="ci-who" {...(ok ? { initial: { y: 24, scale: 0.92 }, animate: { y: 0, scale: 1 }, transition: spring.soft } : {})}>
        <span className="call-ripple ci-ripple">
          <span />
          <span />
          <span />
          <div className="ci-avatar">
            <Avatar name={call.title} src={call.avatar_url} seed={call.from_id ?? call.conversation_id} size={112} />
          </div>
        </span>
        <h2 className="ci-name">{call.title}</h2>
        <p className="ci-kind">Incoming {video ? "video" : "voice"} call</p>
      </motion.div>
      <div className="ci-actions">
        {[
          { key: "decline", label: "Decline", cls: "ci-decline", icon: <PhoneOff size={26} strokeWidth={1.75} />, on: onDecline },
          { key: "accept", label: "Accept", cls: "ci-accept", icon: video ? <Video size={26} strokeWidth={1.75} /> : <Phone size={26} strokeWidth={1.75} />, on: onAccept },
        ].map((b, i) => (
          <motion.div
            key={b.key}
            className="ci-action"
            initial={ok ? { opacity: 0, y: 20 } : { opacity: 0 }}
            animate={{ opacity: 1, y: 0 }}
            transition={ok ? { ...spring.pop, ...stagger(i + 2, 0.06) } : { duration: dur.fast }}
          >
            <motion.button
              type="button"
              className={`ci-btn ${b.cls}`}
              aria-label={b.label}
              whileTap={ok ? { scale: 0.92 } : undefined}
              onClick={() => {
                haptic(12);
                b.on();
              }}
            >
              {b.icon}
            </motion.button>
            <span className="ci-label">{b.label}</span>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

/** Mounted globally (inside CallOverlay): shows the ringing screen when a call comes in. */
export function IncomingCallHost() {
  const incoming = useCalls((s) => s.incoming);
  const accept = useCalls((s) => s.accept);
  const decline = useCalls((s) => s.decline);
  // Dev/QA hook: window.__secretsRing({ conversation_id, kind, title }) rings without a backend.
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
  return createPortal(
    <AnimatePresence>{incoming && <IncomingCallScreen key={incoming.id} call={incoming} onAccept={() => void accept()} onDecline={decline} />}</AnimatePresence>,
    document.body,
  );
}
