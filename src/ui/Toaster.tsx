import { AnimatePresence, motion } from "framer-motion";
import { useToasts } from "../stores/toast";
import { useNotifications } from "../stores/notifications";
import { dur, ease, spring, useMotionOK } from "../lib/motion";
import { haptic } from "../lib/haptics";

/** Horizontal drag past this many px dismisses a toast. */
export const SWIPE_DISMISS_PX = 80;

/**
 * One quiet line, top-center pill with a status dot. No icon, no close button:
 * toasts leave after 3s or with a sideways swipe. Also hosts the ember glow band
 * that marks loud arrivals (calls and mentions).
 */
export function Toaster() {
  const { toasts, dismiss } = useToasts();
  const ok = useMotionOK();
  return (
    <>
      <GlowBand />
      <div className="toaster" aria-live="polite" aria-atomic="false">
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout={ok ? "position" : false}
              className={`toast toast-${t.kind}`}
              role={t.kind === "error" ? "alert" : "status"}
              data-testid="toast"
              initial={ok ? { y: -12, opacity: 0, scale: 0.98 } : { opacity: 0 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={ok ? { opacity: 0, scale: 0.98 } : { opacity: 0 }}
              transition={ok ? spring.pop : { duration: dur.fast }}
              drag={ok ? "x" : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.6}
              onDragEnd={(_, i) => {
                if (Math.abs(i.offset.x) > SWIPE_DISMISS_PX) {
                  haptic();
                  dismiss(t.id);
                }
              }}
              onKeyDown={(e) => e.key === "Escape" && dismiss(t.id)}
            >
              <span className="toast-dot" aria-hidden />
              <span className="toast-text">{t.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}

/** Soft ember band across the top edge; only calls and mentions earn it. */
function GlowBand() {
  const glow = useNotifications((s) => s.glow);
  const ok = useMotionOK();
  return (
    <AnimatePresence>
      {glow && (
        <motion.div
          key={glow.id}
          className={`notif-glow notif-glow-${glow.kind}`}
          data-testid="notif-glow"
          aria-hidden
          initial={ok ? { opacity: 0, scaleY: 0.6 } : { opacity: 0 }}
          animate={{ opacity: 1, scaleY: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: dur.slow, ease: ease.out }}
        />
      )}
    </AnimatePresence>
  );
}
