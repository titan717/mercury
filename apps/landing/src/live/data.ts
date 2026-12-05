/*
 * Demo sandbox seed. Everything here is sample data shown only inside the
 * window labelled "Demo, sample data". It mirrors the app's own demo account
 * (Ava Chen and friends) so the landing and /hello's "Try the demo" agree.
 */

export interface Person {
  id: string;
  name: string;
  handle: string;
  online?: boolean;
}

export const people: Record<string, Person> = {
  ava: { id: "ava", name: "Ava Chen", handle: "ava", online: true },
  maya: { id: "maya", name: "Maya Patel", handle: "maya", online: true },
  noah: { id: "noah", name: "Noah Kim", handle: "noah" },
  iris: { id: "iris", name: "Iris Okafor", handle: "iris", online: true },
};

export const ME = "ava";

export type MsgState = "sending" | "sent";

export interface Msg {
  id: string;
  from: string;
  text: string;
  at: string;
  state?: MsgState;
  react?: string;
}

export interface Chat {
  id: string;
  title: string;
  people: string[];
  preview: string;
  at: string;
  unread?: number;
}

export const chats: Chat[] = [
  { id: "maya", title: "Maya Patel", people: ["maya"], preview: "Okay, ship it Friday?", at: "09:41" },
  { id: "crew", title: "Weekend crew", people: ["noah", "iris", "maya"], preview: "Noah: bringing snacks", at: "Fri", unread: 2 },
  { id: "noah", title: "Noah Kim", people: ["noah"], preview: "I'll keep an eye on the logs", at: "Thu" },
  { id: "iris", title: "Iris Okafor", people: ["iris"], preview: "Ceramics studio tour this weekend?", at: "Tue" },
];

export const thread: Msg[] = [
  { id: "m1", from: "maya", text: "Did you see the new dock layout?", at: "09:32" },
  { id: "m2", from: "ava", text: "Just opened it. The channel list feels calmer.", at: "09:34", state: "sent" },
  { id: "m3", from: "maya", text: "Less chrome, more room for the conversation.", at: "09:36", react: "+1" },
  { id: "m4", from: "ava", text: "Okay, ship it Friday?", at: "09:41", state: "sent" },
];

export const SCRIPTED_DRAFT = "Pushed the invite fix. Can you try it?";
export const MAYA_REPLIES = ["On it. Works on my phone.", "Got it, reading now.", "Nice. Merging after lunch."];

export interface Dock {
  id: string;
  name: string;
  slug: string;
  channels: string[];
  members: { id: string; role: "owner" | "admin" | "member" }[];
}

export const docks: Dock[] = [
  {
    id: "indie",
    name: "Indie Makers",
    slug: "indiemakers",
    channels: ["general", "ships", "help"],
    members: [
      { id: "iris", role: "owner" },
      { id: "maya", role: "admin" },
      { id: "ava", role: "member" },
      { id: "noah", role: "member" },
    ],
  },
  {
    id: "owls",
    name: "Night Owls",
    slug: "nightowls",
    channels: ["general", "late-builds"],
    members: [
      { id: "ava", role: "owner" },
      { id: "noah", role: "member" },
    ],
  },
];

export const dockFeed: Record<string, Msg[]> = {
  indie: [
    { id: "d1", from: "iris", text: "Welcome Noah. Introduce yourself in #general.", at: "10:02" },
    { id: "d2", from: "noah", text: "Hi all. I build small sync tools for the terminal.", at: "10:05" },
    { id: "d3", from: "maya", text: "Shipped the export button today. Notes in #ships.", at: "10:11" },
  ],
  owls: [
    { id: "o1", from: "noah", text: "Anyone still up? Build is green.", at: "01:12" },
    { id: "o2", from: "ava", text: "Up. Merging after one more look.", at: "01:14", state: "sent" },
  ],
};

export const AGENT_TASK = "Fix the flaky sign-in test";
export const AGENT_FILE = "src/auth/login.test.ts";

export interface Command {
  id: string;
  label: string;
  group: "Actions" | "Chats" | "Docks" | "Go to";
  keys?: string;
}

export const commands: Command[] = [
  { id: "compose", label: "New message", group: "Actions", keys: "N" },
  { id: "agent", label: "Start an agent run", group: "Actions" },
  { id: "chat:maya", label: "Maya Patel", group: "Chats" },
  { id: "chat:crew", label: "Weekend crew", group: "Chats" },
  { id: "chat:noah", label: "Noah Kim", group: "Chats" },
  { id: "dock:indie", label: "Indie Makers", group: "Docks" },
  { id: "dock:owls", label: "Night Owls", group: "Docks" },
  { id: "go:chats", label: "Chats", group: "Go to", keys: "G C" },
  { id: "go:docks", label: "Docks", group: "Go to", keys: "G D" },
  { id: "go:agents", label: "Agents", group: "Go to", keys: "G A" },
  { id: "go:calls", label: "Calls", group: "Go to", keys: "G L" },
];
