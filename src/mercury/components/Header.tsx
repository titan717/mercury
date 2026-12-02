import { useNavigate } from "react-router-dom";
import { Bell, Search } from "lucide-react";
import { CURRENT_USER } from "../mockData";
import { Pressable } from "./Pressable";

export function Header() {
  const navigate = useNavigate();

  return (
    <header className="mercury-header">
      <h1 className="mercury-wordmark">Mercury</h1>

      <div className="mercury-header-actions">
        <Pressable
          className="mercury-icon-btn"
          aria-label="Notifications"
          onClick={() => navigate("/mercury/notifications")}
          hapticFeedback={false}
        >
          <Bell size={22} strokeWidth={2} aria-hidden />
        </Pressable>
        <Pressable className="mercury-icon-btn" aria-label="Search" hapticFeedback={false}>
          <Search size={22} strokeWidth={2} aria-hidden />
        </Pressable>
        <Pressable className="mercury-avatar-btn" aria-label="Your profile" hapticFeedback={false}>
          <span className="mercury-avatar">{CURRENT_USER.initials}</span>
        </Pressable>
      </div>
    </header>
  );
}
