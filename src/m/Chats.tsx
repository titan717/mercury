import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Check,
  ChevronLeft,
  Info,
  Phone,
  Search,
  SquarePen,
  Users,
  Video,
  X,
} from "lucide-react";
import type { Conversation, User } from "@shared";
import { api, errorMessage } from "../lib/api";
import { Hint } from "./Hint";
import {
  conversationPeer,
  conversationTitle,
  previewText,
  useChat,
} from "../stores/chat";
import { useSession } from "../stores/session";
import { startCall } from "../stores/calls";
import { toast } from "../stores/toast";
import {
  Avatar,
  Btn,
  Dialog,
  Empty,
  Ib,
  Kbd,
  MOD,
  SkeletonRows,
  shortWhen,
  useTitle,
} from "./kit";
import { Thread } from "./Thread";
import { useMx } from "./state";

/* ---------- List ---------- */

export function useSortedConversations(filter: "all" | "unread" = "all") {
  const conversations = useChat((s) => s.conversations);
  return useMemo(() => {
    const list = Object.values(conversations).filter(
      (c) => c.kind !== "channel",
    );
    const sorted = list.sort((a, b) =>
      (b.last_message?.created_at ?? b.created_at).localeCompare(
        a.last_message?.created_at ?? a.created_at,
      ),
    );
    return filter === "unread"
      ? sorted.filter((c) => c.unread_count > 0)
      : sorted;
  }, [conversations, filter]);
}

function ConversationRow({ c, active }: { c: Conversation; active: boolean }) {
  const uid = useSession((s) => s.user?.id ?? "");
  const users = useChat((s) => s.users);
  const presence = useChat((s) => s.presence);
  const typing = useChat((s) => s.typing[c.id]);
  const title = conversationTitle(c, users, uid);
  const peer = conversationPeer(c, uid);
  const last = c.last_message;
  const isTyping = Object.entries(typing ?? {}).some(
    ([u, at]) => u !== uid && Date.now() - at < 6000,
  );
  const prefix =
    last && last.sender_id === uid
      ? "You: "
      : c.kind === "group" && last
        ? `${(users[last.sender_id] ?? c.members.find((m) => m.id === last.sender_id))?.display_name.split(" ")[0] ?? ""}: `
        : "";
  return (
    <Link
      to={`/chats/${c.id}`}
      className="m-row"
      aria-current={active ? "page" : undefined}
      data-unread={c.unread_count > 0}
    >
      {c.kind === "dm" ? (
        <Avatar
          user={peer}
          size={32}
          online={peer ? presence[peer.id] : false}
        />
      ) : (
        <Avatar name={title} url={c.avatar_url} size={32} square />
      )}
      <div className="row-main">
        <div className="row-top">
          <span className="row-title">{title}</span>
          <span className="row-meta">
            {shortWhen(last?.created_at ?? c.created_at)}
          </span>
        </div>
        <div className="row-sub">
          <span>
            {isTyping ? (
              <span style={{ color: "var(--ember-ink)" }}>typing</span>
            ) : last ? (
              prefix + previewText(last)
            ) : c.kind === "group" ? (
              `${c.members.length} members`
            ) : (
              "No messages yet"
            )}
          </span>
          {c.unread_count > 0 && (
            <span className="count">
              {c.unread_count > 99 ? "99+" : c.unread_count}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function ChatsScreen() {
  const { id } = useParams();
  const loaded = useChat((s) => s.convLoaded);
  const error = useChat((s) => s.convError);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [q, setQ] = useState("");
  const list = useSortedConversations(filter);
  const uid = useSession((s) => s.user?.id ?? "");
  const users = useChat((s) => s.users);
  const openCompose = useMx((s) => s.openCompose);
  const shown = q.trim()
    ? list.filter((c) =>
        conversationTitle(c, users, uid)
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
      )
    : list;
  useTitle(id ? "" : "Chats");

  return (
    <div className="main" data-split={id ? "detail" : "list"}>
      <section className="pane pane-list" aria-label="Conversations">
        <header className="pane-head">
          <h1>Chats</h1>
          <Ib
            label={`New message (N)`}
            onClick={openCompose}
            className="m-only"
          >
            <SquarePen />
          </Ib>
        </header>
        <div className="list-tools">
          <div className="m-input-wrap" style={{ flex: 1 }}>
            <Search />
            <input
              className="m-input"
              style={{ height: 30 }}
              placeholder="Filter"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Filter conversations"
            />
          </div>
          <div className="seg" role="group" aria-label="Show">
            <button
              type="button"
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
            >
              All
            </button>
            <button
              type="button"
              aria-pressed={filter === "unread"}
              onClick={() => setFilter("unread")}
            >
              Unread
            </button>
          </div>
        </div>
        <div className="pane-body">
          {!loaded ? (
            <SkeletonRows />
          ) : error && !list.length ? (
            <Empty
              title="Couldn't load chats"
              action={
                <Btn
                  onClick={() => void useChat.getState().loadConversations()}
                >
                  Try again
                </Btn>
              }
            >
              {error}
            </Empty>
          ) : shown.length ? (
            <>
              <Hint id="chats.keys">
                Press <Kbd>N</Kbd> for a new message and <Kbd>{MOD}</Kbd>
                <Kbd>K</Kbd> to jump to any chat.
              </Hint>
              {shown.map((c) => (
                <ConversationRow key={c.id} c={c} active={c.id === id} />
              ))}
            </>
          ) : filter === "unread" ? (
            <Empty title="All caught up">Nothing unread.</Empty>
          ) : q ? (
            <Empty title="No match">No conversation matches “{q}”.</Empty>
          ) : (
            <Empty
              title="No conversations yet"
              action={
                <Btn tone="primary" onClick={openCompose}>
                  <SquarePen /> New message
                </Btn>
              }
            >
              Find someone by their @username to start.
            </Empty>
          )}
        </div>
      </section>
      <section className="pane pane-detail" aria-label="Conversation">
        {id ? <ConversationPane key={id} id={id} /> : <NoSelection />}
      </section>
    </div>
  );
}

function NoSelection() {
  const openCompose = useMx((s) => s.openCompose);
  return (
    <Empty
      title="Pick a conversation"
      action={
        <Btn onClick={openCompose}>
          <SquarePen /> New message
        </Btn>
      }
    >
      Or start a new one. Everything here works from the keyboard.
      <span className="keys">
        <span className="k">
          <Kbd>{MOD}</Kbd>
          <Kbd>K</Kbd>
        </span>
        <span>Jump to anything</span>
        <span className="k">
          <Kbd>N</Kbd>
        </span>
        <span>New message</span>
        <span className="k">
          <Kbd>↑</Kbd>
        </span>
        <span>Edit your last message</span>
      </span>
    </Empty>
  );
}

/* ---------- Conversation ---------- */

function ConversationPane({ id }: { id: string }) {
  const nav = useNavigate();
  const conv = useChat((s) => s.conversations[id]);
  const loaded = useChat((s) => s.convLoaded);
  const uid = useSession((s) => s.user?.id ?? "");
  const users = useChat((s) => s.users);
  const presence = useChat((s) => s.presence);
  const lastSeen = useChat((s) => s.lastSeen);
  const [info, setInfo] = useState(false);
  const [missing, setMissing] = useState(false);
  useTitle(conv ? conversationTitle(conv, users, uid) : "");

  useEffect(() => {
    if (!conv && loaded) {
      void useChat
        .getState()
        .ensureConversation(id)
        .then((c) => !c && setMissing(true));
    }
  }, [conv, loaded, id]);

  if (!conv) {
    return missing ? (
      <Empty
        title="Conversation not found"
        action={<Btn onClick={() => nav("/chats")}>Back to chats</Btn>}
      >
        It may have been removed, or you're no longer a member.
      </Empty>
    ) : (
      <div className="m-empty">
        <span className="skel" style={{ width: 160 }} />
      </div>
    );
  }
  const title = conversationTitle(conv, users, uid);
  const peer = conversationPeer(conv, uid);
  const online = peer ? presence[peer.id] : false;
  const sub =
    conv.kind === "dm"
      ? online
        ? "online"
        : peer && lastSeen[peer.id]
          ? `last seen ${shortWhen(lastSeen[peer.id])}`
          : `@${peer?.username ?? ""}`
      : `${conv.members.length} members`;

  return (
    <div style={{ display: "flex", flex: 1, minHeight: 0, minWidth: 0 }}>
      <div className="pane" style={{ flex: 1 }}>
        <header className="pane-head">
          <Ib label="Back" className="back" onClick={() => nav("/chats")}>
            <ChevronLeft />
          </Ib>
          {conv.kind === "dm" ? (
            <Avatar user={peer} size={28} online={online} />
          ) : (
            <Avatar name={title} size={28} square />
          )}
          <div className="title-block">
            <h2>{title}</h2>
            <span
              className="sub m-mono"
              style={online ? { color: "var(--ok)" } : undefined}
            >
              {sub}
            </span>
          </div>
          <Ib
            label="Voice call"
            onClick={() =>
              void startCall({ conversation_id: id, kind: "voice", title })
            }
          >
            <Phone />
          </Ib>
          <Ib
            label="Video call"
            onClick={() =>
              void startCall({ conversation_id: id, kind: "video", title })
            }
          >
            <Video />
          </Ib>
          <Ib label="Details" pressed={info} onClick={() => setInfo((v) => !v)}>
            <Info />
          </Ib>
        </header>
        <Thread
          conversationId={id}
          placeholder={`Message ${conv.kind === "dm" ? title.split(" ")[0] : title}`}
          intro={
            conv.kind === "dm" ? (
              <>
                <Avatar user={peer} size={56} />
                <h3>{title}</h3>
                <p>
                  <span className="m-mono">@{peer?.username}</span>
                  {peer?.about ? ` · ${peer.about}` : ""}
                </p>
                <p className="m-faint" style={{ fontSize: 13 }}>
                  This is the start of your conversation with{" "}
                  {title.split(" ")[0]}.
                </p>
              </>
            ) : (
              <>
                <Avatar name={title} size={56} square />
                <h3>{title}</h3>
                <p className="m-faint" style={{ fontSize: 13 }}>
                  The start of {title}. {conv.members.length} members.
                </p>
              </>
            )
          }
        />
      </div>
      {info && (
        <InfoPanel
          conv={conv}
          title={title}
          peer={peer}
          onClose={() => setInfo(false)}
        />
      )}
    </div>
  );
}

function InfoPanel({
  conv,
  title,
  peer,
  onClose,
}: {
  conv: Conversation;
  title: string;
  peer?: User;
  onClose: () => void;
}) {
  const nav = useNavigate();
  const uid = useSession((s) => s.user?.id ?? "");
  const presence = useChat((s) => s.presence);
  const messages = useChat((s) => s.messages[conv.id]);
  const pinned = (messages ?? []).filter((m) => m.pinned && !m.deleted);
  return (
    <aside className="m-info" aria-label="Details">
      <header className="pane-head">
        <h2>Details</h2>
        <Ib label="Close details" onClick={onClose}>
          <X />
        </Ib>
      </header>
      <div className="info-body">
        <div className="m-info-hero">
          {conv.kind === "dm" ? (
            <Avatar user={peer} size={72} />
          ) : (
            <Avatar name={title} size={72} square />
          )}
          <h3>{title}</h3>
          {conv.kind === "dm" ? (
            <span className="m-mono m-faint">@{peer?.username}</span>
          ) : (
            <span className="m-mono m-faint">
              {conv.members.length} members
            </span>
          )}
          {peer?.about && (
            <p className="m-dim" style={{ margin: "6px 0 0", fontSize: 13 }}>
              {peer.about}
            </p>
          )}
          <div className="info-actions">
            <Btn
              onClick={() =>
                void startCall({
                  conversation_id: conv.id,
                  kind: "voice",
                  title,
                })
              }
            >
              <Phone /> Call
            </Btn>
            {conv.kind === "dm" && peer && (
              <Btn onClick={() => nav(`/u/${peer.username}`)}>Profile</Btn>
            )}
          </div>
        </div>
        {conv.kind !== "dm" && (
          <div className="info-sec">
            <h4>Members</h4>
            {conv.members.map((m) => (
              <div key={m.id} className="m-person">
                <Avatar user={m} size={28} online={presence[m.id]} />
                <div className="row-main">
                  <b>
                    {m.id === uid ? `${m.display_name} (you)` : m.display_name}
                  </b>
                  <span className="m-mono m-faint">@{m.username}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="info-sec">
          <h4>Pinned</h4>
          {pinned.length ? (
            pinned.map((m) => (
              <p
                key={m.id}
                className="m-dim"
                style={{ margin: "0 0 8px", fontSize: 13 }}
              >
                {previewText(m)}
              </p>
            ))
          ) : (
            <p className="m-faint" style={{ margin: 0, fontSize: 13 }}>
              Nothing pinned. Use a message's menu to pin it.
            </p>
          )}
        </div>
        <div className="info-sec">
          <h4>Privacy</h4>
          <p className="m-faint" style={{ margin: 0, fontSize: 13 }}>
            Messages are sent over TLS. End-to-end encryption is in development
            and not on yet.
          </p>
        </div>
      </div>
    </aside>
  );
}

/* ---------- New message ---------- */

export function ComposeDialog({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const uid = useSession((s) => s.user?.id ?? "");
  const conversations = useChat((s) => s.conversations);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<User[]>([]);
  const [picked, setPicked] = useState<User[]>([]);
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [active, setActive] = useState(0);

  const known = useMemo(() => {
    const map = new Map<string, User>();
    for (const c of Object.values(conversations))
      for (const m of c.members) if (m.id !== uid) map.set(m.id, m);
    return [...map.values()];
  }, [conversations, uid]);

  useEffect(() => {
    const term = q.trim().replace(/^@/, "");
    if (!term) {
      setResults(known.slice(0, 8));
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = setTimeout(() => {
      api("GET /v1/users/search", { query: { q: term } })
        .then((r) => setResults(r.filter((u) => u.id !== uid)))
        .catch(() =>
          setResults(
            known.filter((u) =>
              `${u.display_name} ${u.username}`
                .toLowerCase()
                .includes(term.toLowerCase()),
            ),
          ),
        )
        .finally(() => setSearching(false));
    }, 180);
    return () => clearTimeout(t);
  }, [q, known, uid]);

  useEffect(() => setActive(0), [results]);

  const toggle = (u: User) =>
    setPicked((p) =>
      p.some((x) => x.id === u.id) ? p.filter((x) => x.id !== u.id) : [...p, u],
    );

  const start = async (list = picked) => {
    if (!list.length) return;
    setBusy(true);
    try {
      const c =
        list.length === 1
          ? await api("POST /v1/conversations/dm", {
              body: { user_id: list[0].id },
            })
          : await api("POST /v1/conversations/group", {
              body: {
                title:
                  groupName.trim() ||
                  list.map((u) => u.display_name.split(" ")[0]).join(", "),
                member_ids: list.map((u) => u.id),
              },
            });
      useChat.getState().upsertConversation(c);
      onClose();
      nav(`/chats/${c.id}`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="New message"
      onClose={onClose}
      foot={
        <>
          <span
            className="m-faint"
            style={{ marginRight: "auto", fontSize: 12, alignSelf: "center" }}
          >
            {picked.length > 1
              ? "Creates a group"
              : picked.length === 1
                ? "Opens a direct message"
                : "Pick one person, or several for a group"}
          </span>
          <Btn tone="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            tone="primary"
            disabled={!picked.length}
            busy={busy}
            onClick={() => void start()}
          >
            {picked.length > 1 ? "Create group" : "Start chat"}
          </Btn>
        </>
      }
    >
      {picked.length > 0 && (
        <div className="m-chips">
          {picked.map((u) => (
            <span key={u.id} className="m-chip">
              <Avatar user={u} size={18} />
              {u.display_name}
              <button
                type="button"
                aria-label={`Remove ${u.display_name}`}
                onClick={() => toggle(u)}
              >
                <X />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="m-input-wrap">
        <Search />
        <input
          className="m-input"
          placeholder="Search by name or @username"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search people"
          data-autofocus
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(results.length - 1, a + 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            }
            if (e.key === "Enter") {
              e.preventDefault();
              const u = results[active];
              if (e.metaKey || e.ctrlKey) void start();
              else if (u && !picked.length && !e.shiftKey) void start([u]);
              else if (u) toggle(u);
            }
            if (e.key === "Backspace" && !q && picked.length)
              setPicked((p) => p.slice(0, -1));
          }}
        />
      </div>
      {picked.length > 1 && (
        <label className="m-field">
          <span>Group name</span>
          <input
            className="m-input"
            value={groupName}
            placeholder={picked
              .map((u) => u.display_name.split(" ")[0])
              .join(", ")}
            onChange={(e) => setGroupName(e.target.value)}
          />
        </label>
      )}
      <div role="listbox" aria-label="People" style={{ margin: "0 -8px" }}>
        {!q && results.length > 0 && (
          <div className="palette-group">Recent</div>
        )}
        {results.map((u, i) => {
          const on = picked.some((x) => x.id === u.id);
          return (
            <button
              key={u.id}
              type="button"
              role="option"
              aria-selected={on}
              className="opt"
              data-active={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => toggle(u)}
            >
              <Avatar user={u} size={28} />
              <span className="label">
                {u.display_name}{" "}
                <span className="m-mono m-faint">@{u.username}</span>
              </span>
              <span className="m-check" data-on={on}>
                {on && <Check />}
              </span>
            </button>
          );
        })}
        {!results.length && (
          <p
            className="m-faint"
            style={{ padding: "8px 10px", margin: 0, fontSize: 13 }}
          >
            {searching
              ? "Searching"
              : q
                ? `No one found for “${q}”. Check the spelling of the @username.`
                : "Search for anyone on this server."}
          </p>
        )}
      </div>
      <p className="m-faint" style={{ margin: 0, fontSize: 12 }}>
        <Users size={12} style={{ verticalAlign: -1 }} /> Enter opens a chat
        with the highlighted person. Shift Enter adds them to a group.
      </p>
    </Dialog>
  );
}
