import { motion } from "framer-motion";
import { AlertCircle, Check } from "lucide-react";
import { ease, dur, spring, useMotionOK } from "../../lib/motion";
import type { MsgStatus } from "./Bubble";
import { tickProgress } from "./msgActions";

const LABEL: Record<MsgStatus, string> = { queued: "Waiting to send", sending: "Sending", failed: "Failed to send", sent: "Sent", read: "Read" };

/**
 * Delivery state for outgoing messages. Pending = a faint ring that spins, sent = a check,
 * read = the check morphs into a ring that fills (stroke draw), with a pop.
 */
export function TickRing({ status }: { status: MsgStatus }) {
  const ok = useMotionOK();
  if (status === "failed") return <AlertCircle size={13} strokeWidth={1.75} className="tick tick-failed" aria-label={LABEL.failed} />;
  const p = tickProgress(status);
  const read = status === "read";
  const pending = status === "queued" || status === "sending";
  const C = 2 * Math.PI * 5.25;
  return (
    <span className={`tick-ring ${read ? "is-read" : ""} ${pending ? "is-pending" : ""}`} role="img" aria-label={LABEL[status]} data-progress={p}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
        <circle cx="7" cy="7" r="5.25" className="tr-track" />
        <motion.circle
          cx="7"
          cy="7"
          r="5.25"
          className="tr-fill"
          strokeDasharray={C}
          initial={false}
          animate={{ strokeDashoffset: C * (1 - (read ? 1 : pending ? 0.28 : 0)), opacity: read || pending ? 1 : 0 }}
          transition={ok ? { duration: dur.slow, ease: ease.out } : { duration: 0 }}
        />
      </svg>
      {!pending && (
        <motion.span
          className="tr-check"
          key={read ? "r" : "s"}
          initial={ok ? { scale: read ? 0.4 : 0.7, opacity: 0 } : false}
          animate={{ scale: 1, opacity: 1 }}
          transition={ok ? spring.pop : { duration: 0 }}
        >
          <Check size={read ? 8 : 12} strokeWidth={read ? 3 : 2.25} />
        </motion.span>
      )}
    </span>
  );
}
