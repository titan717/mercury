/** Product copy that should stay in one place. */
export const AI_NAME = "leo";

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

export interface Meeting {
  id: string;
  title: string;
  meta: string;
  missed?: boolean;
}

/** Recent rooms shown on the Meetings screen. */
export const recentMeetings: Meeting[] = [
  {
    id: "mercury-meeting",
    title: "Mercury meeting",
    meta: "Ended Fri, 27 Nov · Your room",
  },
];
