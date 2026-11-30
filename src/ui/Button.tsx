import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { spring, useMotionOK } from "../lib/motion";
import { haptic } from "../lib/haptics";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  icon?: ReactNode;
  block?: boolean;
}

/** Press: scale 0.97 on a spring + haptic. Primary gets the one-time hover sheen (motion.css). */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, icon, block, className = "", children, disabled, onPointerDown, ...rest },
  ref,
) {
  const ok = useMotionOK();
  const off = disabled || loading;
  return (
    <motion.button
      ref={ref}
      className={`btn btn-${variant} btn-${size} ${block ? "btn-block" : ""} ${className}`}
      disabled={off}
      aria-busy={loading || undefined}
      whileTap={ok && !off ? { scale: 0.97 } : undefined}
      transition={spring.press}
      onPointerDown={(e) => {
        if (!off) haptic();
        onPointerDown?.(e);
      }}
      {...(rest as HTMLMotionProps<"button">)}
    >
      {loading ? <Spinner size={16} /> : icon}
      {children && <span>{children}</span>}
    </motion.button>
  );
});
