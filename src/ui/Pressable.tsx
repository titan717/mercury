import { forwardRef } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { spring, useMotionOK } from "../lib/motion";
import { haptic } from "../lib/haptics";

/** Every tappable thing: scale 0.97 on press, spring release, optional haptic. */
export const Pressable = forwardRef<HTMLButtonElement, HTMLMotionProps<"button"> & { haptic?: boolean }>(
  ({ haptic: h = true, onPointerDown, type = "button", ...p }, ref) => {
    const ok = useMotionOK();
    return (
      <motion.button
        ref={ref}
        type={type}
        whileTap={ok ? { scale: 0.97 } : undefined}
        transition={spring.press}
        onPointerDown={(e) => {
          if (h) haptic();
          onPointerDown?.(e);
        }}
        {...p}
      />
    );
  },
);
Pressable.displayName = "Pressable";
