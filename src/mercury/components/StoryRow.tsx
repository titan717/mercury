import { Plus } from "lucide-react";
import { CURRENT_USER } from "../mockData";
import { Pressable } from "./Pressable";

export function StoryRow() {
  return (
    <Pressable className="mercury-story" aria-label="Add to your story" hapticFeedback={false}>
      <span className="mercury-story-avatar" aria-hidden>
        {CURRENT_USER.initials}
        <span className="mercury-story-badge">
          <Plus size={13} strokeWidth={3} />
        </span>
      </span>
      <span className="mercury-story-label">Your story</span>
    </Pressable>
  );
}
