/**
 * Tools Grace runs inside the app. They work on what this device already has: decrypted
 * messages, the encrypted send path, friends, Docks and memory. The AI service only sees the
 * results it asks for. Tools that change anything are marked `writes` and need approval.
 */
import type { AiClientTool, Conversation, MessageView, User } from "@shared";
import { openBody } from "@shared";
import { api } from "../api";
import { useChat, conversationTitle } from "../../stores/chat";
import { useSession } from "../../stores/session";
import { useFriends } from "../../stores/friends";
import { useDocks, inviteLink } from "../../stores/docks";
import { useAiMemory } from "./memory";

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });
const str = (description: string) => ({ type: "string", description });
const int = (description: string) => ({ type: "integer", description });

export const APP_TOOLS: AiClientTool[] = [
  {
    name: "list_conversations",
    description: "List the user's recent conversations (DMs, groups, Dock channels) with id, title, unread count and the last message.",
    parameters: obj({ limit: int("1-40, default 20"), unread_only: { type: "boolean" } }),
  },
  {
    name: "read_conversation",
    description: "Read the latest messages in one conversation, including end-to-end encrypted ones (decrypted on this device). Pass an id, @username, group title or #channel.",
    parameters: obj({ conversation: str("Conversation id, @username, group title or #channel"), limit: int("1-80, default 30") }, ["conversation"]),
  },
  {
    name: "search_messages",
    description: "Search the messages loaded on this device for words or a phrase.",
    parameters: obj({ query: str("Words to find"), conversation: str("Optional conversation to limit the search") }, ["query"]),
  },
  {
    name: "send_message",
    description:
      "Send a message as the user. Works for DMs (by @username, opens the DM if needed), groups and channels, encrypted when the chat is. The user approves the exact text first.",
    parameters: obj({ to: str("@username, conversation id, group title or #channel"), text: str("Message text, Markdown allowed"), reply_to_message_id: str("Optional message id to reply to") }, ["to", "text"]),
    writes: true,
  },
  {
    name: "react_to_message",
    description: "Add an emoji reaction to a message (ids come from read_conversation).",
    parameters: obj({ message_id: str("Message id"), emoji: str("One emoji") }, ["message_id", "emoji"]),
    writes: true,
  },
  {
    name: "search_people",
    description: "Find people on Mercury by name or @username.",
    parameters: obj({ query: str("Name or username") }, ["query"]),
  },
  {
    name: "list_friends",
    description: "List the user's friends and pending friend requests.",
    parameters: obj({}),
  },
  {
    name: "send_friend_request",
    description: "Send a friend request (or accept theirs) by @username.",
    parameters: obj({ username: str("@username") }, ["username"]),
    writes: true,
  },
  {
    name: "create_group",
    description: "Start a group chat with some friends.",
    parameters: obj({ title: str("Group name"), usernames: { type: "array", items: { type: "string" }, description: "@usernames to add" } }, ["title", "usernames"]),
    writes: true,
  },
  {
    name: "list_docks",
    description: "List the Docks (communities) the user is in, with their channels.",
    parameters: obj({}),
  },
  {
    name: "create_dock",
    description: "Create a new Dock (community). Public Docks are not end-to-end encrypted; private Docks are. The user approves first.",
    parameters: obj(
      {
        name: str("Dock name, up to 40 characters"),
        handle: str("Optional short handle, lowercase letters, digits and dashes"),
        description: str("Optional one-line description"),
        visibility: { type: "string", enum: ["public", "private"], description: "Default private" },
      },
      ["name"],
    ),
    writes: true,
  },
  {
    name: "rename_dock",
    description: "Rename a Dock or change its description. Pass the Dock id, name or handle. The user approves first.",
    parameters: obj({ dock: str("Dock id, name or handle"), name: str("New name"), description: str("Optional new description") }, ["dock", "name"]),
    writes: true,
  },
  {
    name: "create_dock_invite",
    description: "Make an invite link for a Dock so the user can share it. The user approves first.",
    parameters: obj({ dock: str("Dock id, name or handle") }, ["dock"]),
    writes: true,
  },
  {
    name: "add_dock_channel",
    description: "Add a text channel to a Dock the user manages. The user approves first.",
    parameters: obj({ dock: str("Dock id, name or handle"), name: str("Channel name, lowercase"), topic: str("Optional topic") }, ["dock", "name"]),
    writes: true,
  },
  {
    name: "set_status",
    description: "Set the user's short profile status line (empty clears it).",
    parameters: obj({ status: str("Up to 80 characters") }, ["status"]),
    writes: true,
  },
  {
    name: "open_screen",
    description: "Open a place in the app for the user: home, messages, a conversation, docks, settings, profile, changelog, or a person's profile.",
    parameters: obj({ screen: { type: "string", enum: ["home", "messages", "conversation", "docks", "settings", "profile", "changelog", "person"] }, target: str("Conversation or @username when needed") }, ["screen"]),
  },
  {
    name: "remember",
    description: "Save a durable fact about the user to memory (preferences, names, ongoing projects). Never store secrets.",
    parameters: obj({ fact: str("One short sentence") }, ["fact"]),
  },
  {
    name: "recall",
    description: "List what is saved in memory, optionally filtered by words.",
    parameters: obj({ query: str("Optional filter") }),
  },
  {
    name: "forget",
    description: "Remove a saved memory by id or by matching words.",
    parameters: obj({ fact: str("Memory id or words it contains") }, ["fact"]),
    writes: true,
  },
];

const me = () => useSession.getState().user;

function titleOf(c: Conversation): string {
  const s = useChat.getState();
  const t = conversationTitle(c, s.users, me()?.id ?? "");
  return c.kind === "channel" ? `#${t}` : t;
}

function msgLine(m: MessageView, users: Record<string, User>) {
  const b = openBody(m);
  const u = users[m.sender_id];
  const from = m.sender_id === me()?.id ? "you" : u ? `${u.display_name} (@${u.username})` : "someone";
  const text = m.deleted
    ? "[deleted]"
    : b.locked
      ? "[encrypted, not unlocked on this device]"
      : [b.text, b.attachments?.length ? `[${b.attachments.length} attachment${b.attachments.length > 1 ? "s" : ""}]` : ""].filter(Boolean).join(" ");
  return { id: m.id, from, at: m.created_at, text, reactions: m.reactions?.length ? m.reactions.map((r) => `${r.emoji}×${r.user_ids.length}`).join(" ") : undefined };
}

async function userByName(name: string): Promise<User> {
  const username = name.trim().replace(/^@/, "").toLowerCase();
  if (!username) throw new Error("username is required");
  const known = [...Object.values(useChat.getState().users), ...useFriends.getState().friends].find((u) => u.username.toLowerCase() === username);
  if (known) return known;
  const found = await api("GET /v1/users/search", { query: { q: username } });
  const u = found.find((x) => x.username.toLowerCase() === username);
  if (!u) throw new Error(`No one called @${username}`);
  useChat.getState().rememberUsers([u]);
  return u;
}

/** Resolve a conversation by id, @username (opening the DM if asked), title or #channel. */
export async function resolveConversation(ref: string, openDm = false): Promise<Conversation> {
  const s = useChat.getState();
  if (!Object.keys(s.conversations).length) await s.loadConversations();
  const convs = Object.values(useChat.getState().conversations);
  const r = String(ref ?? "").trim();
  if (!r) throw new Error("Say which conversation");
  const byId = useChat.getState().conversations[r];
  if (byId) return byId;
  if (r.startsWith("@") || /^[a-z0-9_.]{3,24}$/i.test(r)) {
    const name = r.replace(/^@/, "").toLowerCase();
    const myId = me()?.id;
    const dm = convs.find((c) => c.kind === "dm" && c.members.some((m) => m.id !== myId && m.username.toLowerCase() === name));
    if (dm) return dm;
    if (r.startsWith("@") && openDm) {
      const u = await userByName(name);
      const c = await api("POST /v1/conversations/dm", { body: { user_id: u.id } });
      useChat.getState().upsertConversation(c);
      return c;
    }
  }
  const want = r.replace(/^#/, "").toLowerCase();
  const byTitle = convs.find((c) => titleOf(c).replace(/^#/, "").toLowerCase() === want) ?? convs.find((c) => titleOf(c).toLowerCase().includes(want));
  if (byTitle) return byTitle;
  if (openDm && !r.startsWith("#")) {
    const u = await userByName(r);
    const c = await api("POST /v1/conversations/dm", { body: { user_id: u.id } });
    useChat.getState().upsertConversation(c);
    return c;
  }
  throw new Error(`No conversation matches "${r}"`);
}

async function messagesOf(id: string): Promise<MessageView[]> {
  if (!useChat.getState().messages[id]) await useChat.getState().loadMessages(id);
  return useChat.getState().messages[id] ?? [];
}

async function resolveDock(ref: unknown) {
  const s = String(ref ?? "").trim().replace(/^[@#]/, "").toLowerCase();
  if (!s) throw new Error("dock is required");
  await useDocks.getState().loadMine();
  const all = Object.values(useDocks.getState().docks);
  const d = all.find((x) => x.id === s) ?? all.find((x) => x.handle?.toLowerCase() === s) ?? all.find((x) => x.name.toLowerCase() === s) ??
    all.find((x) => x.name.toLowerCase().includes(s));
  if (!d) throw new Error(`No Dock matches "${String(ref)}". Use list_docks to see them.`);
  return d;
}

export const slugHandle = (name: string) =>
  name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "dock";

export function navigateTo(path: string) {
  window.dispatchEvent(new CustomEvent("mercury:navigate", { detail: path }));
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export async function runAppTool(name: string, a: Record<string, any>): Promise<unknown> {
  const chat = useChat.getState();
  switch (name) {
    case "list_conversations": {
      if (!Object.keys(chat.conversations).length) await chat.loadConversations();
      const users = useChat.getState().users;
      const limit = Math.min(Math.max(Number(a.limit) || 20, 1), 40);
      return Object.values(useChat.getState().conversations)
        .filter((c) => !a.unread_only || c.unread_count > 0)
        .sort((x, y) => (y.last_message?.created_at ?? y.created_at).localeCompare(x.last_message?.created_at ?? x.created_at))
        .slice(0, limit)
        .map((c) => ({ id: c.id, kind: c.kind, title: titleOf(c), unread: c.unread_count, last: c.last_message ? clip(msgLine(c.last_message, users).text, 140) : null }));
    }
    case "read_conversation": {
      const c = await resolveConversation(a.conversation);
      const limit = Math.min(Math.max(Number(a.limit) || 30, 1), 80);
      const list = await messagesOf(c.id);
      const users = useChat.getState().users;
      return { conversation_id: c.id, title: titleOf(c), messages: list.slice(-limit).map((m) => msgLine(m, users)) };
    }
    case "search_messages": {
      const q = String(a.query ?? "").toLowerCase().trim();
      if (!q) throw new Error("query is required");
      const only = a.conversation ? (await resolveConversation(a.conversation)).id : null;
      const s = useChat.getState();
      const hits: unknown[] = [];
      for (const [cid, list] of Object.entries(s.messages)) {
        if (only && cid !== only) continue;
        const c = s.conversations[cid];
        for (const m of list) {
          const line = msgLine(m, s.users);
          if (line.text.toLowerCase().includes(q)) hits.push({ conversation: c ? titleOf(c) : cid, conversation_id: cid, ...line });
        }
      }
      return { results: hits.slice(-25), note: hits.length ? undefined : "Nothing found in chats opened on this device. Try read_conversation first." };
    }
    case "send_message": {
      const text = String(a.text ?? "").trim().slice(0, 4000);
      if (!text) throw new Error("text is required");
      const c = await resolveConversation(a.to, true);
      chat.send(c.id, { text, reply_to: a.reply_to_message_id || null });
      return { sent: true, to: titleOf(c), conversation_id: c.id };
    }
    case "react_to_message": {
      await chat.react(String(a.message_id), String(a.emoji || "👍").slice(0, 16));
      return { reacted: true };
    }
    case "search_people": {
      const list = await api("GET /v1/users/search", { query: { q: String(a.query ?? "").replace(/^@/, "") } });
      useChat.getState().rememberUsers(list);
      const f = useFriends.getState();
      return list.slice(0, 12).map((u) => ({ id: u.id, name: u.display_name, username: `@${u.username}`, friend: f.statusOf(u.id, me()?.id) }));
    }
    case "list_friends": {
      const f = useFriends.getState();
      if (!f.loaded) await f.load();
      const g = useFriends.getState();
      const row = (u: User) => `${u.display_name} (@${u.username})`;
      return { friends: g.friends.map(row), incoming_requests: g.incoming.map(row), sent_requests: g.outgoing.map(row) };
    }
    case "send_friend_request": {
      const u = await userByName(a.username);
      const status = await useFriends.getState().add(u);
      return { username: `@${u.username}`, status };
    }
    case "create_group": {
      const names: string[] = Array.isArray(a.usernames) ? a.usernames : [];
      if (!names.length) throw new Error("Add at least one person");
      const users = await Promise.all(names.slice(0, 20).map(userByName));
      const c = await api("POST /v1/conversations/group", { body: { title: String(a.title || "New group").slice(0, 80), member_ids: users.map((u) => u.id) } });
      useChat.getState().upsertConversation(c);
      return { created: true, conversation_id: c.id, title: c.title };
    }
    case "list_docks": {
      await useDocks.getState().loadMine();
      return Object.values(useDocks.getState().docks).map((d) => ({ id: d.id, name: d.name, handle: d.handle, channels: (d.channels ?? []).map((ch) => ({ id: ch.id, name: `#${ch.name}` })) }));
    }
    case "create_dock": {
      const name = String(a.name ?? "").trim().slice(0, 40);
      if (!name) throw new Error("name is required");
      const d = await useDocks.getState().create({
        name,
        handle: slugHandle(String(a.handle ?? "") || name),
        description: a.description ? String(a.description).slice(0, 200) : undefined,
        visibility: a.visibility === "public" ? "public" : "private",
      });
      return { created: true, id: d.id, name: d.name, handle: d.handle, visibility: d.visibility, encrypted: d.visibility !== "public" };
    }
    case "rename_dock": {
      const d = await resolveDock(a.dock);
      const name = String(a.name ?? "").trim().slice(0, 40);
      if (!name) throw new Error("name is required");
      const u = await useDocks.getState().update(d.id, { name, ...(a.description != null ? { description: String(a.description).slice(0, 200) } : {}) });
      return { renamed: true, id: u.id, from: d.name, to: u.name };
    }
    case "create_dock_invite": {
      const d = await resolveDock(a.dock);
      const code = await useDocks.getState().invite(d.id);
      return { dock: d.name, invite_code: code, link: inviteLink(code) };
    }
    case "add_dock_channel": {
      const d = await resolveDock(a.dock);
      const name = String(a.name ?? "").trim().toLowerCase().replace(/^#/, "").replace(/[^a-z0-9-]+/g, "-").slice(0, 32);
      if (!name) throw new Error("name is required");
      const ch = await useDocks.getState().addChannel(d.id, name, a.topic ? String(a.topic).slice(0, 120) : undefined);
      return { created: true, dock: d.name, channel: `#${ch.name}`, id: ch.id };
    }
    case "set_status": {
      const status = String(a.status ?? "").trim().slice(0, 80) || null;
      const u = await api("PATCH /v1/me", { body: { status } });
      useSession.getState().setUser(u);
      return { status };
    }
    case "open_screen": {
      const t = String(a.target ?? "");
      const paths: Record<string, string> = { home: "/home", messages: "/chats", docks: "/docks", settings: "/settings", profile: "/settings/profile", changelog: "/changelog" };
      let path = paths[a.screen];
      if (a.screen === "conversation") path = `/chats/${(await resolveConversation(t, true)).id}`;
      if (a.screen === "person") path = `/u/${encodeURIComponent(t.replace(/^@/, ""))}`;
      if (!path) throw new Error("Unknown screen");
      navigateTo(path);
      return { opened: path };
    }
    case "remember": {
      const fact = String(a.fact ?? "").trim().slice(0, 300);
      if (!fact) throw new Error("fact is required");
      if (/password|passcode|api[_ -]?key|secret|token|\b\d{12,}\b/i.test(fact)) return { saved: false, note: "Mercury doesn't store secrets in memory." };
      const f = useAiMemory.getState().add(fact, "assistant");
      return { saved: true, id: f.id };
    }
    case "recall": {
      const q = String(a.query ?? "").toLowerCase();
      return useAiMemory
        .getState()
        .facts.filter((f) => !q || f.text.toLowerCase().includes(q))
        .slice(0, 40)
        .map((f) => ({ id: f.id, fact: f.text }));
    }
    case "forget": {
      const q = String(a.fact ?? "").toLowerCase().trim();
      const facts = useAiMemory.getState().facts;
      const hit = facts.find((f) => f.id === a.fact) ?? facts.find((f) => f.text.toLowerCase().includes(q));
      if (!hit) return { forgot: false, note: "Nothing in memory matches that." };
      useAiMemory.getState().remove(hit.id);
      return { forgot: true, fact: hit.text };
    }
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}
