import { motion } from "framer-motion";
import { spring, useMotionOK } from "../lib/motion";
import { haptic } from "../lib/haptics";

export interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}

/** Thumb travels on spring.pop and squashes/stretches along the way; a still swap under reduced motion. */
export function Toggle({ checked, onChange, label, disabled }: ToggleProps) {
  const ok = useMotionOK();
  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`toggle ${checked ? "is-on" : ""}`}
      whileTap={ok && !disabled ? "press" : undefined}
      onClick={(e) => {
        e.stopPropagation();
        haptic();
        onChange(!checked);
      }}
    >
      <motion.span
        className="toggle-thumb"
        initial={false}
        animate={ok ? { x: checked ? 18 : 0, scaleX: [1, 1.32, 1], scaleY: [1, 0.86, 1] } : { x: checked ? 18 : 0, scaleX: 1, scaleY: 1 }}
        variants={{ press: { scaleX: 1.18, scaleY: 0.92 } }}
        transition={ok ? { x: spring.pop, scaleX: { duration: 0.26, times: [0, 0.4, 1] }, scaleY: { duration: 0.26, times: [0, 0.4, 1] } } : { duration: 0 }}
        style={{ originX: checked ? 1 : 0 }}
      />
    </motion.button>
  );
}
