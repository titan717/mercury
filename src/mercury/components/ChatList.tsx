import type { Chat } from "../mockData";
import { Pressable } from "./Pressable";

export function ChatList({ chats }: { chats: Chat[] }) {
  return (
    <ul className="mercury-chat-list" aria-label="Chats">
      {chats.map((chat) => (
        <li key={chat.id}>
          <Pressable
            className="mercury-chat-row"
            aria-label={`Open chat with ${chat.name}${chat.unread ? `, ${chat.unread} unread` : ""}`}
            hapticFeedback={false}
          >
            <span className="mercury-chat-avatar" style={{ background: chat.avatarColor }} aria-hidden>
              {chat.initials}
            </span>

            <span className="mercury-chat-body">
              <span className="mercury-chat-name">{chat.name}</span>
              <span className="mercury-chat-last">{chat.lastMessage}</span>
            </span>

            <span className="mercury-chat-meta">
              <span className="mercury-chat-time">{chat.time}</span>
              {chat.unread ? <span className="mercury-chat-unread" aria-hidden /> : null}
            </span>
          </Pressable>
        </li>
      ))}
    </ul>
  );
}
