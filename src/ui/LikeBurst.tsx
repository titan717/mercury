import { AnimatePresence, motion } from "framer-motion";
import { ease, useMotionOK } from "../lib/motion";

/** Amber diamond burst for likes / reactions. Increment `fire` to trigger. */
export function LikeBurst({ fire, count = 6, radius = 28 }: { fire: number; count?: number; radius?: number }) {
  const ok = useMotionOK();
  if (!fire || !ok) return null;
  return (
    <span className="burst" aria-hidden>
      <AnimatePresence>
        {Array.from({ length: count }, (_, i) => {
          const a = (i / count) * Math.PI * 2;
          return (
            <motion.span
              key={`${fire}-${i}`}
              className="burst-dot"
              initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: 45 }}
              animate={{ x: Math.cos(a) * radius, y: Math.sin(a) * radius, scale: 1, opacity: 0 }}
              transition={{ duration: 0.45, ease: ease.out }}
            />
          );
        })}
      </AnimatePresence>
    </span>
  );
}
