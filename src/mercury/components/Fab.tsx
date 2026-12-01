import { Plus } from "lucide-react";
import { spring } from "../../lib/motion";
import { Pressable } from "./Pressable";

export function Fab() {
  return (
    <Pressable
      className="mercury-fab"
      aria-label="Start a new chat"
      pressScale={0.94}
      transition={spring.soft}
      hapticFeedback={false}
    >
      <Plus size={28} strokeWidth={2.2} aria-hidden />
    </Pressable>
  );
}
