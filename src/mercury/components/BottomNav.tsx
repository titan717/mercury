import { motion } from "framer-motion";
import { MessageCircle, SquarePen, Users, Video } from "lucide-react";
import { spring, useMotionOK } from "../../lib/motion";
import { Pressable } from "./Pressable";

export const TABS = [
  { id: "chats", label: "Chats", icon: MessageCircle },
  { id: "docks", label: "Docks", icon: Users },
  { id: "workspace", label: "Workspace", icon: SquarePen },
  { id: "meetings", label: "Meetings", icon: Video },
] as const;

export type TabId = (typeof TABS)[number]["id"];

export function BottomNav({ active, onChange }: { active: TabId; onChange: (id: TabId) => void }) {
  const motionOK = useMotionOK();

  return (
    <nav className="mercury-nav" aria-label="Primary">
      {TABS.map(({ id, label, icon: Icon }) => {
        const isActive = active === id;

        return (
          <Pressable
            key={id}
            className={`mercury-tab ${isActive ? "is-active" : ""}`}
            onClick={() => onChange(id)}
            aria-label={label}
            aria-current={isActive ? "page" : undefined}
            hapticFeedback={false}
          >
            {isActive && (
              <motion.span
                layoutId="mercury-tab-pill"
                className="mercury-tab-pill"
                transition={motionOK ? spring.pop : { duration: 0 }}
                aria-hidden
              />
            )}
            <span className="mercury-tab-inner">
              <Icon size={22} strokeWidth={2} aria-hidden />
              <span className="mercury-tab-label">{label}</span>
            </span>
          </Pressable>
        );
      })}
    </nav>
  );
}
