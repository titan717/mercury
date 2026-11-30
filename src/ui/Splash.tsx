import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ease, useMotionOK } from "../lib/motion";
import { Mascot } from "./Mascot";

const KEY = "secrets.splash";

/**
 * Cold-start splash, once per session, under 1.4s, skippable. Mascot rises from black, the floor
 * glow pulses in, the wordmark fades, then the splash fades to the app.
 */
export function Splash() {
  const ok = useMotionOK();
  const [show, setShow] = useState(() => {
    try {
      return typeof window !== "undefined" && !sessionStorage.getItem(KEY) && !navigator.webdriver;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!show) return;
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* private mode */
    }
    if (!ok) return setShow(false);
    const t = window.setTimeout(() => setShow(false), 1300);
    return () => clearTimeout(t);
  }, [show, ok]);

  return (
    <AnimatePresence>
      {show && ok && (
        <motion.div
          className="splash"
          role="presentation"
          onPointerDown={() => setShow(false)}
          onKeyDown={() => setShow(false)}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: ease.out }}
        >
          <motion.div className="splash-glow" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25, duration: 0.6, ease: ease.out }} />
          <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6, ease: ease.out }}>
            <Mascot size={148} state="idle" glow={false} />
          </motion.div>
          <motion.span className="splash-word" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55, duration: 0.4, ease: ease.out }}>
            Secrets
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
