import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MessageCirclePlus, Users, Anchor, ChevronRight, QrCode, Search, Bell } from "lucide-react";
import { useSession } from "../stores/session";
import { useChat, conversationTitle, conversationPeer, previewText } from "../stores/chat";
import { useDocks } from "../stores/docks";
import { useUi } from "../stores/ui";
import { useFlags } from "../lib/flags";
import { listTime } from "../lib/time";
import { rise, stagger, useMotionOK } from "../lib/motion";
import { Avatar, GroupAvatar, CountBadge, EmptyState, Button, IconButton, Mascot, MascotFace, Wordmark } from "../ui";
import { MomentsRow } from "./moments/MomentsRow";
import { DockIcon } from "./docks/DocksPage";
import { WORKSPACE } from "./shell/nav";
import { NavBadge } from "./shell/badges";
import { useNotificationUnread } from "../stores/notifications";
import "./home.css";

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Up late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function HomePage() {
  const me = useSession((s) => s.user);
  const conversations = useChat((s) => s.conversations);
  const users = useChat((s) => s.users);
  const presence = useChat((s) => s.presence);
  const mine = useDocks((s) => s.mine);
  const docks = useDocks((s) => s.docks);
  const setNewChat = useUi((s) => s.setNewChat);
  const setAiOpen = useUi((s) => s.setAiOpen);
  const openSwitcher = useUi((s) => s.setSwitcherOpen);
  const flags = useFlags((s) => s.flags);
  const notif = useNotificationUnread();
  const ok = useMotionOK();
  const nav = useNavigate();

  useEffect(() => {
    void useChat.getState().loadConversations();
    void useDocks.getState().loadMine();
  }, []);

  if (!me) return null;
  const recent = Object.values(conversations)
    .filter((c) => c.kind !== "channel")
    .sort((a, b) => (b.last_message?.created_at ?? b.created_at).localeCompare(a.last_message?.created_at ?? a.created_at))
    .slice(0, 5);
  const unread = Object.values(conversations).reduce((n, c) => n + (c.unread_count || 0), 0);
  const online = Object.values(users).filter((u) => u.id !== me.id && presence[u.id]).slice(0, 8);
  const myDocks = mine.map((id) => docks[id]).filter(Boolean).slice(0, 6);

  const actions = [
    { label: "New chat", icon: <MessageCirclePlus size={20} strokeWidth={1.75} />, onClick: () => setNewChat("dm") },
    { label: "New group", icon: <Users size={20} strokeWidth={1.75} />, onClick: () => setNewChat("group") },
    { label: "Create dock", icon: <Anchor size={20} strokeWidth={1.75} />, onClick: () => nav("/docks?create=1") },
    { label: "Ask Grace", icon: <MascotFace size={24} />, onClick: () => setAiOpen(true) },
  ];
  const sec = (i: number) => ({ ...rise(ok), transition: { ...rise(ok).transition, ...stagger(i, 0.04) } });

  return (
    <div className="page home">
      <div className="home-top">
        <Wordmark size={24} />
        <span className="home-top-actions">
          <IconButton label="Search" onClick={() => openSwitcher(true)}>
            <Search size={20} strokeWidth={1.75} />
          </IconButton>
          <Link to="/notifications" className="home-bell" aria-label="Notifications">
            <Bell size={20} strokeWidth={1.75} />
            <span className="home-bell-badge">
              <NavBadge {...notif} />
            </span>
          </Link>
        </span>
      </div>

      <div className="home-rings" data-coach="stories">
        <MomentsRow />
      </div>

      <div className="home-inner">
        <motion.header className="home-hero" {...sec(0)}>
          <div className="home-hero-copy">
            <span className="home-kicker">{greeting()}</span>
            <h1>{me.display_name.split(" ")[0]}</h1>
            <p>{unread ? `${unread} unread ${unread === 1 ? "message" : "messages"}` : "All caught up"}</p>
          </div>
          <span className="home-mascot" aria-hidden>
            <Mascot size={96} state={unread ? "idle" : "happy"} />
          </span>
        </motion.header>

        <motion.div className="home-actions" {...sec(1)}>
          {actions.map((a) => (
            <button key={a.label} className="home-action" onClick={a.onClick}>
              <span className="home-action-icon">{a.icon}</span>
              <span className="home-action-label">{a.label}</span>
            </button>
          ))}
        </motion.div>

        <div className="home-grid">
          <motion.section className="home-sec" {...sec(2)}>
            <div className="home-sec-head">
              <h2>Recent chats</h2>
              <Link to="/chats" className="home-more">
                All chats <ChevronRight size={14} strokeWidth={1.75} />
              </Link>
            </div>
            {recent.length === 0 ? (
              <EmptyState compact title="No chats yet" body="Find friends by their @username." action={<Button size="sm" onClick={() => setNewChat("dm")}>Start a chat</Button>} />
            ) : (
              <div className="home-rows">
                {recent.map((c) => {
                  const title = conversationTitle(c, users, me.id);
                  const peer = conversationPeer(c, me.id);
                  return (
                    <Link key={c.id} to={`/chats/${c.id}`} className="home-row">
                      {c.kind === "dm" ? (
                        <Avatar name={title} src={peer?.avatar_url} seed={peer?.id ?? c.id} size={40} online={peer ? !!presence[peer.id] : undefined} />
                      ) : (
                        <GroupAvatar names={c.members.filter((m) => m.id !== me.id).map((m) => m.display_name)} src={c.avatar_url} seed={c.id} size={40} />
                      )}
                      <span className="home-row-body">
                        <span className="home-row-line">
                          <strong className="truncate">{title}</strong>
                          <span className="home-time">{listTime(c.last_message?.created_at)}</span>
                        </span>
                        <span className="home-row-line">
                          <span className="home-preview truncate">{previewText(c.last_message) || "No messages yet"}</span>
                          <CountBadge count={c.unread_count} />
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </motion.section>

          <div className="home-side">
            {flags.experimental && (
              <motion.section className="home-sec" aria-labelledby="home-ws" {...sec(3)}>
                <div className="home-sec-head">
                  <h2 id="home-ws">Workspace</h2>
                </div>
                <div className="home-rows">
                  {WORKSPACE.map((w) => (
                    <Link key={w.to} to={w.to} className="home-row home-ws">
                      <span className="home-ws-ico">
                        <w.icon size={20} strokeWidth={1.75} />
                      </span>
                      <span className="home-row-body">
                        <strong>{w.label}</strong>
                        <span className="home-preview">{w.sub}</span>
                      </span>
                      <ChevronRight size={16} strokeWidth={1.75} className="home-chev" />
                    </Link>
                  ))}
                </div>
              </motion.section>
            )}

            <motion.section className="home-sec" {...sec(4)}>
              <div className="home-sec-head">
                <h2>Your Docks</h2>
                <Link to="/docks" className="home-more">
                  Discover <ChevronRight size={14} strokeWidth={1.75} />
                </Link>
              </div>
              {myDocks.length === 0 ? (
                <EmptyState compact title="No Docks yet" body="Docks are homes for communities." action={<Button size="sm" onClick={() => nav("/docks?create=1")}>Create a dock</Button>} />
              ) : (
                <div className="home-docks">
                  {myDocks.map((d) => (
                    <Link key={d.id} to={d.channels?.[0] ? `/docks/${d.id}/${d.channels[0].id}` : `/docks/${d.id}`} className="home-dock">
                      <DockIcon dock={d} size={48} />
                      <span className="truncate">{d.name}</span>
                      <span className="home-meta">
                        {d.member_count} {d.member_count === 1 ? "member" : "members"}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </motion.section>

            {online.length > 0 && (
              <motion.section className="home-sec" {...sec(5)}>
                <div className="home-sec-head">
                  <h2>Online now</h2>
                </div>
                <div className="home-online">
                  {online.map((u) => (
                    <Link key={u.id} to={`/u/${u.username}`} className="home-person">
                      <Avatar name={u.display_name} src={u.avatar_url} seed={u.id} size={48} online />
                      <span className="truncate">{u.display_name.split(" ")[0]}</span>
                    </Link>
                  ))}
                </div>
              </motion.section>
            )}

            <motion.section className="home-sec home-share" {...sec(6)}>
              <div className="home-share-copy">
                <h2>Bring your people</h2>
                <p>Share your profile link or QR code.</p>
              </div>
              <Button size="sm" variant="secondary" icon={<QrCode size={16} strokeWidth={1.75} />} onClick={() => nav("/share")}>
                Share profile
              </Button>
            </motion.section>
          </div>
        </div>
      </div>
    </div>
  );
}
