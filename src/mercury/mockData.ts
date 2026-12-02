/** Product copy that should stay in one place. */
export const AI_NAME = "leo";

export const CURRENT_USER = {
  initials: "AM",
  handle: "nijithsudheesh",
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

export interface MercuryNotification {
  id: string;
  name: string;
  initials: string;
  /** CSS background for the avatar face. */
  avatar?: string;
  /** Draws the neutral silhouette used by the first-run accounts. */
  placeholder?: boolean;
  /** Wraps the avatar in a story ring. */
  ring?: boolean;
  verified?: boolean;
  icon?: "asterisk";
  text: string;
  /** Optional “more” link after the body copy. */
  more?: string;
  time: string;
  action?: "Reply" | "Message";
  /** Shows the small media thumbnail on the right. */
  thumbnail?: boolean;
}

export const featuredNotifications: MercuryNotification[] = [
  {
    id: "note-iyvviz",
    name: "_iyvviz_",
    initials: "IY",
    placeholder: true,
    text: "just shared a note",
    time: "33m",
    action: "Reply",
  },
  {
    id: "follow-aarav",
    name: "_.aarav._0513",
    initials: "AA",
    placeholder: true,
    text: "started following you.",
    time: "1d",
    action: "Message",
  },
  {
    id: "follow-swan",
    name: "swan.7355726",
    initials: "S",
    avatar: "linear-gradient(145deg, #e4e4ea, #777780)",
    text: "started following you.",
    time: "2d",
    action: "Message",
  },
];

export const weekNotifications: MercuryNotification[] = [
  {
    id: "post-gaurinandan",
    name: "gaurinandan_rashmi_sumesh kumar",
    initials: "G",
    avatar: "linear-gradient(145deg, #f0b4a0, #9c5c7e)",
    ring: true,
    text: "shared a post.",
    time: "3d",
    thumbnail: true,
  },
  {
    id: "thread-claudeai",
    name: "claudeai",
    initials: "C",
    avatar: "linear-gradient(145deg, #e88966, #c95f3f)",
    icon: "asterisk",
    verified: true,
    text: "posted a thread you might like: Last month we released Claude Fable 5.2, Claude Duet, and",
    more: "more",
    time: "4d",
  },
  {
    id: "follow-spoo",
    name: "spoowhooo",
    initials: "SP",
    avatar: "linear-gradient(145deg, #d8c2a5, #7d5f45)",
    text: "started following you.",
    time: "5d",
    action: "Message",
  },
];

/** Demo dock room shown from the Docks tab. */
export const dockRoom = {
  name: "Test ui",
  initials: "TU",
  memberLabel: "1 member",
  sentAt: "7:16 AM",
} as const;

export const dockSettingsTip = {
  title: "Dock settings",
  body: "Manage your dock here: immersive videos, who can join, moderation and more.",
} as const;

/** Demo public profile opened from the dock and the preview sheet. */
export const mercuryProfile = {
  name: "Aryan Kaushik",
  handle: "aryankaushik",
  initials: "AK",
  verified: true,
  bio: "Lord is the only truth",
  location: "India",
  joined: "Sep 2025",
} as const;
