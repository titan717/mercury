import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { AI_NAME } from "../mockData";
import { ease, spring, useMotionOK } from "../../lib/motion";
import { Pressable } from "./Pressable";

export function AskPill({ hidden }: { hidden: boolean }) {
  const motionOK = useMotionOK();
  const navigate = useNavigate();

  return (
    <motion.div
      initial={false}
      animate={{ opacity: hidden ? 0 : 1, y: hidden ? 8 : 0 }}
      transition={{ duration: motionOK ? 0.18 : 0, ease: ease.out }}
      style={{ pointerEvents: hidden ? "none" : "auto" }}
      aria-hidden={hidden || undefined}
    >
      <Pressable
        className="mercury-ask-btn"
        aria-label={`Ask ${AI_NAME}`}
        tabIndex={hidden ? -1 : undefined}
        pressScale={0.96}
        transition={spring.soft}
        hapticFeedback={false}
        onClick={() => navigate("/leo")}
      >
        Ask {AI_NAME}
      </Pressable>
    </motion.div>
  );
}
