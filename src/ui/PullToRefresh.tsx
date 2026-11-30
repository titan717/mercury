import { useEffect, useRef, useState, type RefObject } from "react";
import { motion } from "framer-motion";
import { spring, useMotionOK } from "../lib/motion";
import { haptic } from "../lib/haptics";
import { pullDistance, pullProgress, pullReady, ringStretch, PULL_TRIGGER } from "../lib/pull";
import { MascotFace } from "./Mascot";

type PullState = "idle" | "pulling" | "refreshing";

/**
 * Touch pull-to-refresh on a scroll container. Only engages at scrollTop 0 with a downward drag
 * from a touch pointer; desktop is untouched. Returns the damped distance and state for <PullIndicator>.
 */
export function usePullToRefresh(ref: RefObject<HTMLElement | null>, onRefresh: () => Promise<unknown> | void, enabled = true) {
  const [dist, setDist] = useState(0);
  const [state, setState] = useState<PullState>("idle");
  const cb = useRef(onRefresh);
  cb.current = onRefresh;
  const busy = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let startY: number | null = null;
    let d = 0;
    let armed = false;
    const start = (e: TouchEvent) => {
      if (busy.current || el.scrollTop > 0 || e.touches.length !== 1) return (startY = null);
      startY = e.touches[0].clientY;
    };
    const move = (e: TouchEvent) => {
      if (startY === null || busy.current) return;
      const raw = e.touches[0].clientY - startY;
      if (raw <= 0 || el.scrollTop > 0) {
        if (d) setDist((d = 0));
        setState("idle");
        return;
      }
      if (e.cancelable) e.preventDefault();
      d = pullDistance(raw);
      const ready = pullReady(d);
      if (ready && !armed) haptic(8);
      armed = ready;
      setDist(d);
      setState("pulling");
    };
    const end = async () => {
      if (startY === null) return;
      startY = null;
      if (!pullReady(d)) {
        setDist((d = 0));
        setState("idle");
        return;
      }
      busy.current = true;
      setState("refreshing");
      setDist(PULL_TRIGGER * 0.8);
      try {
        await cb.current();
      } catch {
        /* the list shows its own error state */
      } finally {
        busy.current = false;
        armed = false;
        setDist((d = 0));
        setState("idle");
      }
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, [ref, enabled]);

  return { dist, state };
}

/** Mascot rings that stretch as you pull and spin while refreshing. Sits at the top of the scroller. */
export function PullIndicator({ dist, state }: { dist: number; state: PullState }) {
  const ok = useMotionOK();
  const p = pullProgress(dist);
  const s = ringStretch(p);
  const on = state !== "idle" || dist > 0;
  return (
    <div className="ptr" aria-hidden={!on} role="status" aria-label={state === "refreshing" ? "Refreshing" : undefined}>
      <motion.div
        className={`ptr-mark ${state === "refreshing" ? "is-spinning" : ""} ${p >= 1 ? "is-ready" : ""}`}
        initial={false}
        animate={{ y: on ? dist - 44 : -56, opacity: on ? Math.min(1, 0.25 + p) : 0 }}
        transition={state === "pulling" || !ok ? { duration: 0 } : spring.soft}
      >
        <motion.span className="ptr-ring" animate={ok && state !== "refreshing" ? s : { scaleX: 1, scaleY: 1, rotate: 0 }} transition={{ duration: 0 }}>
          <span className="ptr-ring-a" />
          <span className="ptr-ring-b" />
        </motion.span>
        <MascotFace size={22} className="ptr-face" />
      </motion.div>
    </div>
  );
}
