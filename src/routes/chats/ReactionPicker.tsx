import { motion } from "framer-motion";
import { spring, stagger, useMotionOK, dur } from "../../lib/motion";
import { haptic } from "../../lib/haptics";
import { QUICK_REACTIONS } from "./emoji";

/** Reaction picker: each option pops in staggered 30ms (fades only under reduced motion). */
export function ReactionPicker({ onPick, options = QUICK_REACTIONS, mine = [] }: { onPick: (emoji: string) => void; options?: readonly string[]; mine?: string[] }) {
  const ok = useMotionOK();
  return (
    <motion.div
      className="quick-react"
      role="menu"
      aria-label="Reactions"
      initial={ok ? { opacity: 0, scale: 0.9, y: 6 } : { opacity: 0 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={ok ? spring.pop : { duration: dur.fast }}
    >
      {options.map((e, i) => (
        <motion.button
          key={e}
          type="button"
          role="menuitem"
          aria-label={`React ${e}`}
          data-stagger={i}
          className={mine.includes(e) ? "is-mine" : undefined}
          initial={ok ? { opacity: 0, scale: 0.4, y: 8 } : { opacity: 0 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={ok ? { ...spring.pop, ...stagger(i) } : { duration: dur.fast, ...stagger(i) }}
          whileHover={ok ? { scale: 1.22, y: -2 } : undefined}
          whileTap={ok ? { scale: 0.9 } : undefined}
          onClick={() => {
            haptic();
            onPick(e);
          }}
        >
          {e}
        </motion.button>
      ))}
    </motion.div>
  );
}
