import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useChat } from "../stores/chat";
import { dur, ease, useMotionOK } from "../lib/motion";
import { RingLoader } from "./RingLoader";

/**
 * Subtle "Reconnecting..." chip while the realtime socket is down after having been up.
 * Waits a beat before showing so quick blips (tab switch, network handover) stay invisible.
 */
export function ReconnectChip({ delay = 900 }: { delay?: number }) {
  const status = useChat((s) => s.status);
  const pending = useChat((s) => Object.keys(s.pending).length);
  const wasOnline = useRef(false);
  const [show, setShow] = useState(false);
  const ok = useMotionOK();

  if (status === "online") wasOnline.current = true;
  if (status === "idle") wasOnline.current = false;
  const down = wasOnline.current && (status === "offline" || status === "connecting");

  useEffect(() => {
    if (!down) return setShow(false);
    const t = window.setTimeout(() => setShow(true), delay);
    return () => clearTimeout(t);
  }, [down, delay]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="reconnect-chip"
          role="status"
          initial={ok ? { opacity: 0, y: -6 } : { opacity: 0 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: dur.fast, ease: ease.out }}
        >
          <span aria-hidden style={{ display: "inline-flex" }}>
            <RingLoader size={12} label="" />
          </span>
          Reconnecting...{pending ? ` ${pending} to send` : ""}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
