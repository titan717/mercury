import { Bookmark, Check, MessageSquare } from "lucide-react";
import { AI_NAME } from "../mockData";
import { Pressable } from "./Pressable";

function VerifiedBadge() {
  return (
    <span className="mercury-verified" role="img" aria-label="Verified">
      <Check size={11} strokeWidth={3.5} aria-hidden />
    </span>
  );
}

export function SavedMessagesRow() {
  return (
    <Pressable className="mercury-saved" hapticFeedback={false}>
      <span className="mercury-saved-icon" aria-hidden>
        <MessageSquare size={36} strokeWidth={1.7} />
        <Bookmark size={13} strokeWidth={2.4} />
      </span>

      <span className="mercury-saved-text">
        <span className="mercury-saved-title">
          Saved Messages
          <VerifiedBadge />
        </span>
        <span className="mercury-saved-sub">Supercharged by {AI_NAME}</span>
      </span>
    </Pressable>
  );
}
