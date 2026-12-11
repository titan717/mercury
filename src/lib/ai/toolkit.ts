/**
 * Agent toolkit: one registry of every tool Grace can use, grouped, with the permission each
 * needs. The user sets each tool to On, Ask (approve every call) or Off in Agents settings.
 * Tools that change something always ask unless the user turned on auto-approve for a run.
 */
import type { AiClientTool } from "@shared";
import { APP_TOOLS } from "./appTools";

export type ToolGroup = "mercury" | "docks" | "web" | "memory" | "github";
export type ToolPermission = "read" | "write" | "external";
export type ToolMode = "on" | "ask" | "off";

export interface ToolkitEntry {
  name: string;
  group: ToolGroup;
  permission: ToolPermission;
  title: string;
  /** Plain words for the settings list. */
  blurb: string;
  /** Runs on the AI service (web) instead of in the app. */
  server?: boolean;
}

export const GROUP_LABEL: Record<ToolGroup, { title: string; blurb: string }> = {
  mercury: { title: "Chats and people", blurb: "Reads your chats on this device and sends only what you approve." },
  docks: { title: "Docks", blurb: "List, create, rename and invite. Changes always ask first." },
  web: { title: "Web and research", blurb: "Public web search and cited reports. Only the search words leave Mercury." },
  memory: { title: "Memory", blurb: "Facts you ask Grace to keep, stored with your account." },
  github: { title: "GitHub (read-only)", blurb: "Repos, code and issues when you connect GitHub." },
};

export const PERMISSION_LABEL: Record<ToolPermission, string> = { read: "Reads", write: "Changes things", external: "Uses the web" };

const E = (name: string, group: ToolGroup, permission: ToolPermission, title: string, blurb: string, server = false): ToolkitEntry => ({
  name,
  group,
  permission,
  title,
  blurb,
  ...(server ? { server } : {}),
});

export const TOOLKIT: ToolkitEntry[] = [
  E("list_conversations", "mercury", "read", "List chats", "Recent chats with unread counts."),
  E("read_conversation", "mercury", "read", "Read a chat", "Decrypts on this device; the text goes to the model you picked."),
  E("search_messages", "mercury", "read", "Search messages", "Finds words in chats loaded here."),
  E("send_message", "mercury", "write", "Send a message", "You see the exact text before it sends."),
  E("react_to_message", "mercury", "write", "React", "Adds an emoji reaction."),
  E("search_people", "mercury", "read", "Find people", "Search Mercury by name or @username."),
  E("list_friends", "mercury", "read", "List friends", "Friends and pending requests."),
  E("send_friend_request", "mercury", "write", "Friend request", "Sends or accepts a request."),
  E("create_group", "mercury", "write", "Start a group", "New group chat with friends."),
  E("set_status", "mercury", "write", "Set status", "Your short profile line."),
  E("open_screen", "mercury", "read", "Open a screen", "Takes you to a place in the app."),
  E("list_docks", "docks", "read", "List Docks", "Your Docks and their channels."),
  E("create_dock", "docks", "write", "Create a Dock", "Private by default. Public Docks aren't end-to-end encrypted."),
  E("rename_dock", "docks", "write", "Rename a Dock", "New name or description."),
  E("create_dock_invite", "docks", "write", "Invite link", "Makes a link you can share."),
  E("add_dock_channel", "docks", "write", "Add a channel", "New text channel in a Dock you manage."),
  E("web_search", "web", "external", "Web search", "Titles, links and snippets.", true),
  E("web_fetch", "web", "external", "Read a page", "Text of one public page.", true),
  E("deep_research", "web", "external", "Deep research", "Several searches in parallel, then a report with numbered sources.", true),
  E("remember", "memory", "write", "Remember", "Saves a fact you share."),
  E("recall", "memory", "read", "Recall", "Lists saved facts."),
  E("forget", "memory", "write", "Forget", "Removes a saved fact."),
];

export const GROUP_ORDER: ToolGroup[] = ["mercury", "docks", "web", "memory", "github"];

export const toolkitEntry = (name: string) => TOOLKIT.find((t) => t.name === name);

/** Default mode: reads and web are on, changes ask. */
export const defaultMode = (t: ToolkitEntry): ToolMode => (t.permission === "write" ? "ask" : "on");

export function modeOf(name: string, modes: Record<string, ToolMode>): ToolMode {
  const t = toolkitEntry(name);
  const m = modes[name] ?? (t ? defaultMode(t) : "on");
  // Changes can never run silently from settings alone.
  return t?.permission === "write" && m === "on" ? "ask" : m;
}

export interface ToolkitRequest {
  client_tools: AiClientTool[];
  disabled_tools: string[];
  confirm_tools: string[];
  web: boolean;
}

/** What the runner sends: enabled app tools, plus which server tools are off or must ask. */
export function toolkitRequest(modes: Record<string, ToolMode>, webEnabled: boolean): ToolkitRequest {
  const client_tools = APP_TOOLS.filter((t) => modeOf(t.name, modes) !== "off").map((t) =>
    modeOf(t.name, modes) === "ask" ? { ...t, writes: true } : t,
  );
  const disabled_tools = TOOLKIT.filter((t) => modeOf(t.name, modes) === "off").map((t) => t.name);
  const confirm_tools = TOOLKIT.filter((t) => t.server && modeOf(t.name, modes) === "ask").map((t) => t.name);
  const web = webEnabled && TOOLKIT.some((t) => t.group === "web" && modeOf(t.name, modes) !== "off");
  return { client_tools, disabled_tools, confirm_tools, web };
}

/** One-tap prompts shown on Home and in the toolkit settings. */
export const TOOLKIT_PROMPTS = [
  { id: "research", label: "Research with sources", prompt: "Research the latest on end-to-end encrypted messaging and write a short report with sources." },
  { id: "docks", label: "List my Docks", prompt: "List my docks" },
  { id: "unread", label: "What did I miss?", prompt: "Summarize my unread chats." },
  { id: "new-dock", label: "Start a Dock", prompt: "Create a private Dock called Weekend plans." },
];
