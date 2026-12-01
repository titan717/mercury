/** Product copy that should stay in one place. */
export const AI_NAME = "Grace";

export const CURRENT_USER = {
  initials: "AM",
} as const;

export interface Chat {
  id: string;
  name: string;
  initials: string;
  avatarColor: string;
  lastMessage: string;
  time: string;
  unread?: number;
}

/**
 * The home screen starts empty, matching the first-run state.
 * Add entries here to exercise the populated chat list.
 */
export const chats: Chat[] = [];
