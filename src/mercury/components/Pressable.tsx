import { forwardRef } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { spring, useMotionOK } from "../../lib/motion";
import { haptic } from "../../lib/haptics";

type PressableProps = HTMLMotionProps<"button"> & {
  /** Haptic tap feedback. On by default for primary actions. */
  hapticFeedback?: boolean;
  /** Pressed scale. The spec default is 0.97; the FAB uses a softer press. */
  pressScale?: number;
};

/** A button with the shared press response (scale + optional haptic). */
export const Pressable = forwardRef<HTMLButtonElement, PressableProps>(function Pressable(
  { hapticFeedback = true, pressScale = 0.97, onPointerDown, type = "button", ...props },
  ref,
) {
  const motionOK = useMotionOK();

  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={motionOK ? { scale: pressScale } : undefined}
      transition={spring.press}
      onPointerDown={(event) => {
        if (hapticFeedback) haptic();
        onPointerDown?.(event);
      }}
      {...props}
    />
  );
});
