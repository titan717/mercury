import { MessagesSquare, QrCode, UserPlus } from "lucide-react";
import { Pressable } from "./Pressable";

export function EmptyChats() {
  return (
    <div className="mercury-empty">
      <div className="mercury-empty-icon" aria-hidden>
        <MessagesSquare size={26} strokeWidth={1.8} />
      </div>

      <h2 className="mercury-empty-title">Your chats start here</h2>
      <p className="mercury-empty-sub">New messages will appear here.</p>

      <Pressable className="mercury-btn-primary" aria-label="Add friends">
        <UserPlus size={20} strokeWidth={2.4} aria-hidden />
        Add friends
      </Pressable>

      <Pressable className="mercury-btn-ghost" aria-label="Share profile">
        <QrCode size={20} strokeWidth={2} aria-hidden />
        Share profile
      </Pressable>
    </div>
  );
}
