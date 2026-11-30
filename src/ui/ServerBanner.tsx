import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloudOff } from "lucide-react";
import { USE_MOCKS, applyDevSettings } from "../config";
import { useServer } from "../stores/server";
import { dur, ease, useMotionOK } from "../lib/motion";

/**
 * Real mode only: one calm line when api.secrets doesn't answer GET /health,
 * with Retry and a way into the in-memory demo.
 */
export function ServerBanner() {
  const status = useServer((s) => s.status);
  const wasDown = useServer((s) => s.detail !== null);
  const check = useServer((s) => s.check);
  const ok = useMotionOK();

  useEffect(() => {
    if (!USE_MOCKS) void check();
  }, [check]);

  // Stay up while a retry is in flight so the line doesn't flicker.
  const show = !USE_MOCKS && (status === "down" || (status === "checking" && wasDown));
  const busy = status === "checking";
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="server-banner"
          role="alert"
          initial={ok ? { opacity: 0, y: -8 } : { opacity: 0 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: dur.fast, ease: ease.out }}
        >
          <CloudOff size={15} strokeWidth={1.75} aria-hidden />
          <span className="server-banner-text">Can&apos;t reach the server</span>
          <button type="button" className="server-banner-btn" disabled={busy} onClick={() => void check()}>
            {busy ? "Checking..." : "Retry"}
          </button>
          <button type="button" className="server-banner-btn is-quiet" onClick={() => applyDevSettings({ demoMode: true })}>
            Use demo mode
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
