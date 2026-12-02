import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Link, useLocation, useNavigate, useOutlet } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Settings, LogOut, Search, Plus, SquarePen, ChevronUp, UserRound } from "lucide-react";
import { useSession } from "../stores/session";
import { useChat } from "../stores/chat";
import { useDocks } from "../stores/docks";
import { Avatar, CoachTour, CountBadge, Wordmark, LogoMark, MascotFace } from "../ui";
import { api } from "../lib/api";
import { NewChatModal } from "./chats/NewChatModal";
import { AiDrawer } from "./ai/AiDrawer";
import { useUi } from "../stores/ui";
import { useSettings } from "../stores/settings";
import { APP_VERSION } from "../lib/version";
import { useFlags } from "../lib/flags";
import { dur, ease, spring, useMotionOK } from "../lib/motion";
import { haptic } from "../lib/haptics";
import { DockIcon } from "./docks/DocksPage";
import { TABS, WORKSPACE, useNavMode, type NavMode, type NavTab } from "./shell/nav";
import { QuickSwitcher } from "./shell/QuickSwitcher";
import { NavBadge } from "./shell/badges";
import { useNotificationUnread } from "../stores/notifications";
import "./shell/shell.css";

export function useUnreadTotal() {
  const conversations = useChat((s) => s.conversations);
  return useMemo(() => Object.values(conversations).reduce((n, c) => n + (c.kind === "channel" ? 0 : c.unread_count || 0), 0), [conversations]);
}

export function useLogout() {
  const nav = useNavigate();
  return async () => {
    try {
      await api("POST /v1/auth/logout", { body: {} });
    } catch {
      /* ignore */
    }
    useSession.getState().clear();
    nav("/welcome", { replace: true });
  };
}

/** Active-state icon: filled at .18 inside the tinted 36px squircle (the pill slides between tabs). */
function TabIcon({ tab, active, pillId, size = 22 }: { tab: NavTab | { icon: NavTab["icon"] }; active: boolean; pillId: string; size?: number }) {
  const ok = useMotionOK();
  const Icon = tab.icon;
  return (
    <span className="tab-ico">
      {active && <motion.span layoutId={ok ? pillId : undefined} className="tab-pill" transition={spring.pop} />}
      {active && <span className="tab-glow" aria-hidden />}
      <Icon size={size} strokeWidth={1.75} fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.18 : 0} />
    </span>
  );
}

function useActiveTab() {
  const { pathname } = useLocation();
  return TABS.find((t) => t.match.test(pathname))?.to ?? null;
}

function useVisibleTabs() {
  const flags = useFlags((s) => s.flags);
  return TABS.filter((t) => (t.to === "/moments" ? flags.experimental : t.to === "/docks" ? flags.docks : true));
}

/* ------------------------------------------------------------------ profile menu */

function ProfileMenu({ compact }: { compact?: boolean }) {
  const user = useSession((s) => s.user);
  const flags = useFlags((s) => s.flags);
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const logout = useLogout();
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", off);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", off);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  if (!user) return null;
  const go = (to: string) => {
    setOpen(false);
    nav(to);
  };
  return (
    <div className={`pmenu-wrap ${compact ? "is-compact" : ""}`} ref={wrap}>
      <AnimatePresence>
        {open && (
          <motion.div className="pmenu" role="menu" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: dur.fast, ease: ease.out }}>
            <div className="pmenu-head">
              <span className="pmenu-name truncate">{user.display_name}</span>
              <span className="pmenu-user truncate">@{user.username}</span>
            </div>
            <button role="menuitem" onClick={() => go("/profile")}>
              <UserRound size={16} strokeWidth={1.75} /> Profile
            </button>
            <button role="menuitem" onClick={() => go("/settings")}>
              <Settings size={16} strokeWidth={1.75} /> Settings
            </button>
            {flags.experimental && (
              <>
                <div className="pmenu-label">Workspace</div>
                {WORKSPACE.map((w) => (
                  <button key={w.to} role="menuitem" onClick={() => go(w.to)}>
                    <w.icon size={16} strokeWidth={1.75} /> {w.label}
                  </button>
                ))}
              </>
            )}
            <div className="pmenu-sep" />
            <button role="menuitem" className="is-danger" onClick={logout}>
              <LogOut size={16} strokeWidth={1.75} /> Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <button className="pmenu-btn" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label="Profile menu">
        <Avatar name={user.display_name} src={user.avatar_url} seed={user.id} size={compact ? 40 : 34} online />
        {!compact && (
          <>
            <span className="pmenu-btn-text">
              <span className="truncate">{user.display_name}</span>
              <span className="truncate mono">@{user.username}</span>
            </span>
            <ChevronUp size={16} strokeWidth={1.75} className={`pmenu-chev ${open ? "" : "is-down"}`} />
          </>
        )}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ rail + sidebar */

function SideNav({ mode }: { mode: Exclude<NavMode, "bottom"> }) {
  const unread = useUnreadTotal();
  const notif = useNotificationUnread();
  const tabs = useVisibleTabs();
  const active = useActiveTab();
  const openAi = useUi((s) => s.setAiOpen);
  const openSwitcher = useUi((s) => s.setSwitcherOpen);
  const flags = useFlags((s) => s.flags);
  const mine = useDocks((s) => s.mine);
  const docks = useDocks((s) => s.docks);
  const { pathname } = useLocation();
  const rail = mode === "rail";
  const myDocks = mine.map((id) => docks[id]).filter(Boolean);
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  useEffect(() => {
    if (flags.docks) void useDocks.getState().loadMine();
  }, [flags.docks]);

  return (
    <nav className={`sidenav ${rail ? "is-rail" : "is-sidebar"}`} aria-label="Main">
      <Link to="/home" className="sidenav-brand" aria-label="Secrets home">
        {rail ? <LogoMark size={34} /> : <Wordmark size={28} />}
      </Link>

      <button className="sidenav-search" onClick={() => openSwitcher(true)} aria-label="Search and jump (Ctrl+K)" title={rail ? "Search" : undefined}>
        <Search size={18} strokeWidth={1.75} />
        {!rail && (
          <>
            <span className="grow">Search</span>
            <kbd className="sidenav-kbd">{isMac ? "⌘K" : "Ctrl K"}</kbd>
          </>
        )}
      </button>

      <div className="sidenav-group">
        {tabs.map((t) => {
          const on = active === t.to;
          return (
            <NavLink key={t.to} to={t.to} className={`sn-item ${on ? "is-active" : ""}`} data-coach={t.coach} title={rail ? t.label : undefined} aria-current={on ? "page" : undefined}>
              <TabIcon tab={t} active={on} pillId={`side-pill-${mode}`} size={20} />
              <span className="sn-label">{t.label}</span>
              {t.to === "/chats" && (rail ? unread > 0 && <span className="nav-dot unread-dot" aria-label={`${unread} unread`} /> : <CountBadge count={unread} />)}
            </NavLink>
          );
        })}
      </div>

      {!rail && flags.experimental && (
        <div className="sidenav-group">
          <div className="sn-section">Workspace</div>
          {WORKSPACE.map((w) => {
            const on = pathname.startsWith(w.to);
            return (
              <NavLink key={w.to} to={w.to} className={`sn-item ${on ? "is-active" : ""}`} data-coach={w.coach}>
                <TabIcon tab={w} active={on} pillId={`side-pill-${mode}`} size={20} />
                <span className="sn-label">{w.label}</span>
              </NavLink>
            );
          })}
        </div>
      )}

      {flags.docks && (
        <div className={`sidenav-group sn-docks ${rail ? "is-rail" : ""}`}>
          {!rail && <div className="sn-section">Your Docks</div>}
          {myDocks.map((d) => {
            const on = pathname.startsWith(`/docks/${d.id}`);
            return (
              <NavLink key={d.id} to={d.channels?.[0] ? `/docks/${d.id}/${d.channels[0].id}` : `/docks/${d.id}`} className={`sn-dock ${on ? "is-active" : ""}`} title={d.name} aria-label={d.name} aria-current={on ? "page" : undefined}>
                <span className="sn-dock-bar" aria-hidden />
                <DockIcon dock={d} size={rail ? 44 : 26} />
                {!rail && <span className="sn-label truncate">{d.name}</span>}
              </NavLink>
            );
          })}
          <NavLink to="/docks?create=1" className="sn-dock sn-dock-add" title="Create a dock" aria-label="Create a dock">
            <span className="sn-dock-bar" aria-hidden />
            <span className="sn-add-ico" style={{ width: rail ? 44 : 26, height: rail ? 44 : 26 }}>
              <Plus size={rail ? 20 : 16} strokeWidth={1.75} />
            </span>
            {!rail && <span className="sn-label">Create a dock</span>}
          </NavLink>
        </div>
      )}

      <div className="sidenav-spacer" />

      <div className="sidenav-group">
        {flags.ai && (
          <button className="sn-item" onClick={() => openAi(true)} data-coach="nav-ai" title={rail ? "Ask Grace" : undefined} aria-label="Ask Grace">
            <span className="tab-ico">
              <MascotFace size={22} />
            </span>
            <span className="sn-label">Ask Grace</span>
          </button>
        )}
        <NavLink to="/notifications" className={`sn-item ${pathname.startsWith("/notifications") ? "is-active" : ""}`} title={rail ? "Notifications" : undefined} aria-label="Notifications">
          <TabIcon tab={{ icon: Bell }} active={pathname.startsWith("/notifications")} pillId={`side-pill-${mode}`} size={20} />
          <span className="sn-label">Notifications</span>
          <NavBadge {...notif} />
        </NavLink>
        <NavLink to="/settings" className={`sn-item ${/^\/settings/.test(pathname) ? "is-active" : ""}`} data-coach="nav-settings" title={rail ? "Settings" : undefined} aria-label="Settings">
          <TabIcon tab={{ icon: Settings }} active={/^\/settings/.test(pathname)} pillId={`side-pill-${mode}`} size={20} />
          <span className="sn-label">Settings</span>
        </NavLink>
      </div>
      <ProfileMenu compact={rail} />
    </nav>
  );
}

/* ------------------------------------------------------------------ bottom bar */

function BottomBar() {
  const unread = useUnreadTotal();
  const tabs = useVisibleTabs();
  const active = useActiveTab();
  return (
    <nav className="bottombar" aria-label="Main">
      {tabs.map((t) => {
        const on = active === t.to;
        return (
          <NavLink key={t.to} to={t.to} className={`bb-tab ${on ? "is-active" : ""}`} data-coach={t.mcoach} aria-current={on ? "page" : undefined} onClick={() => haptic()}>
            <span className="bb-ico-wrap">
              <TabIcon tab={t} active={on} pillId="tab-pill" />
              {t.to === "/chats" && unread > 0 && <span className="nav-dot unread-dot bb-dot" aria-label={`${unread} unread`} />}
            </span>
            <span className="bb-label">{t.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

/* ------------------------------------------------------------------ banners */

function VerifyBanner() {
  const user = useSession((s) => s.user);
  const flags = useFlags((s) => s.flags);
  const [sent, setSent] = useState(false);
  if (!flags.emailVerification || !user || user.email_verified !== false) return null;
  return (
    <div className="verify-banner" role="status">
      <span className="grow">Verify your email to start new conversations and create Docks.</span>
      <button
        className="chip"
        onClick={async () => {
          try {
            await api("POST /v1/auth/resend-verification", { body: {} });
            setSent(true);
          } catch {
            /* surfaced by the toast layer elsewhere */
          }
        }}
      >
        {sent ? "Email sent" : "Resend email"}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ route transitions */

/** Section key: transitions play between sections, plus list -> thread on narrow screens. */
export function routeKey(pathname: string, narrow: boolean): string {
  const seg = pathname.split("/").filter(Boolean);
  const top = seg[0] ?? "";
  if (narrow && top === "chats" && seg[1]) return "chats/thread";
  if (narrow && top === "docks" && seg[2]) return "docks/channel";
  if (top === "profile" || top === "settings") return narrow ? pathname : "settings";
  return top;
}

const isDeep = (k: string) => k.includes("/");

function RouteStage({ narrow }: { narrow: boolean }) {
  const outlet = useOutlet();
  const { pathname } = useLocation();
  const ok = useMotionOK();
  const key = routeKey(pathname, narrow);
  const prev = useRef(key);
  // Slide forward into a thread, back out of it; everything else rises 8px.
  const dir = isDeep(key) && !isDeep(prev.current) ? 1 : !isDeep(key) && isDeep(prev.current) ? -1 : 0;
  useEffect(() => {
    prev.current = key;
  }, [key]);
  const slide = narrow && dir !== 0;
  return (
    <AnimatePresence mode="popLayout" initial={false} custom={dir}>
      <motion.div
        key={key}
        className="route-stage"
        custom={dir}
        initial={ok ? (slide ? { opacity: 0, x: dir * 28 } : { opacity: 0, y: 8 }) : false}
        animate={{ opacity: 1, x: 0, y: 0 }}
        exit={ok ? (slide ? { opacity: 0, x: dir * -28 } : { opacity: 0 }) : { opacity: 0, transition: { duration: 0 } }}
        transition={{ duration: slide ? 0.24 : 0.22, ease: ease.out }}
      >
        {outlet}
      </motion.div>
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ tours */

function ChatsTour({ narrow }: { narrow: boolean }) {
  const nav = useNavigate();
  const m = narrow;
  return (
    <CoachTour
      id="chats-v3"
      delay={900}
      steps={[
        { target: m ? "fab" : "new-chat", title: "Start a chat", body: "Find people by their username and start chatting." },
        { target: m ? "grace" : "nav-ai", title: "Ask Grace", body: "Your AI assistant. Ask anything, or let it plan your day." },
        { target: m ? "m-docks" : "nav-docks", title: "Docks", body: "Your communities live here. Join a public dock or start your own." },
        { target: m ? "m-profile" : "nav-settings", title: "Your settings", body: m ? "Tap Profile for your workspace, privacy, notifications and more." : "Open Settings for profile, privacy, notifications and more." },
        { target: "stories", title: "Stories are optional", body: "Don't use them? Turn stories off in Settings and this row goes away.", secondary: "Got it", action: () => nav("/settings/stories") },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ shell */

export function Shell() {
  const newChat = useUi((s) => s.newChat);
  const setNewChat = useUi((s) => s.setNewChat);
  const aiOpen = useUi((s) => s.aiOpen);
  const setAiOpen = useUi((s) => s.setAiOpen);
  const nav = useNavigate();
  const loc = useLocation();
  const ok = useMotionOK();
  const { mode, narrow } = useNavMode();
  const atChatList = /^\/chats\/?$/.test(loc.pathname);
  const atChats = /^\/(chats|home)\/?$/.test(loc.pathname);
  // Settings subpages, share and what's-new are full-screen on phones.
  const fullScreen = narrow && (/^\/settings\/.+/.test(loc.pathname) || /^\/(share|whats-new|friends\/add)/.test(loc.pathname));
  const showBottom = mode === "bottom" && !fullScreen;
  // What's new opens once after an update; brand-new accounts start on the current version.
  const seen = useSettings((s) => s.whatsNewSeen);
  useEffect(() => {
    if (seen === null) useSettings.getState().set({ whatsNewSeen: APP_VERSION });
    else if (seen !== APP_VERSION && !loc.pathname.startsWith("/whats-new")) nav("/whats-new");
  }, [seen, loc.pathname, nav]);

  return (
    <div className="shell" data-mode={mode}>
      {mode !== "bottom" && <SideNav mode={mode} />}
      <div className={`shell-main ${showBottom ? "has-bottombar" : ""}`}>
        <VerifyBanner />
        <div className="route-host">
          <RouteStage narrow={narrow} />
        </div>
      </div>
      {showBottom && <BottomBar />}
      <AnimatePresence>
        {atChatList && narrow && (
          <motion.button
            key="compose"
            className="compose-fab"
            onClick={() => {
              haptic();
              setNewChat("dm");
            }}
            aria-label="New message"
            data-coach="fab"
            initial={ok ? { opacity: 0, scale: 0.8 } : { opacity: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: ok ? 0.8 : 1 }}
            whileTap={ok ? { scale: 0.94 } : undefined}
            transition={spring.pop}
          >
            <span className="compose-glow" aria-hidden />
            <SquarePen size={22} strokeWidth={1.75} />
          </motion.button>
        )}
      </AnimatePresence>
      <NewChatModal mode={newChat} onClose={() => setNewChat(null)} />
      <AiDrawer open={aiOpen} onClose={() => setAiOpen(false)} />
      <QuickSwitcher />
      {atChats && <ChatsTour narrow={narrow} />}
      {/^\/(tasks|notes|vault)/.test(loc.pathname) && (
        <CoachTour
          id="workspace-v1"
          steps={[
            { target: "ws-today", title: "Today", body: "What's due today and what's coming up, at a glance." },
            { target: "ws-notes", title: "Notes", body: "Write notes and keep them next to your tasks." },
            { target: "ws-drive", title: "Secrets has a cloud drive", body: "Tap Vault to keep your files safe in the cloud. 5 GB free." },
          ]}
        />
      )}
    </div>
  );
}
