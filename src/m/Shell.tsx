import type React from "react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Bell,
  Bot,
  ChevronRight,
  Hash,
  LogOut,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Settings,
  SquarePen,
  Users,
  Link2,
  Newspaper,
  UserRound,
  Palette as PaletteIcon,
  Moon,
  Sun,
} from "lucide-react";
import { useChangelog } from "../lib/changelog";
import { useShallow } from "zustand/react/shallow";
import { useSession } from "../stores/session";
import { conversationTitle, useChat } from "../stores/chat";
import { useDocks } from "../stores/docks";
import { useNotifications } from "../stores/notifications";
import { useFlags } from "../lib/flags";
import { USE_MOCKS } from "../config";
import { Avatar, Dialog, Kbd, MOD, Toasts } from "./kit";
import { useSignOut } from "./signOut";
import "../stores/calls"; // registers the call.signal listener so calls can ring anywhere
import { prefetchPath } from "../routeLoaders";
import { RouteBoundary } from "../ui/RouteBoundary";

const ComposeDialog = lazy(() => import("./Chats").then((m) => ({ default: m.ComposeDialog })));
const CreateDockDialog = lazy(() => import("./Docks").then((m) => ({ default: m.CreateDockDialog })));
const JoinDockDialog = lazy(() => import("./Docks").then((m) => ({ default: m.JoinDockDialog })));
const DockGlyph = ({ dock, size = 18 }: { dock: { name: string; icon_url?: string | null }; size?: number }) => (
  <Avatar name={dock.name} url={dock.icon_url} size={size} square />
);
import { useMx } from "./state";
import { MeMenu, setThemeAnimated, useMeMenu } from "./Connected";
import { useSettings } from "../stores/settings";
import { Px } from "./px";
import { useAiRuns } from "../lib/ai/runner";

const NativeUpdates = lazy(() => import("./NativeUpdates").then((m) => ({ default: m.NativeUpdates })));
const IN_SHELL = typeof window !== "undefined" && ("__TAURI__" in window || /MercuryAndroid/.test(navigator.userAgent));
const CallOverlay = lazy(() =>
  import("../routes/calls/CallOverlay").then((m) => ({
    default: m.CallOverlay,
  })),
);

function useUnread() {
  const conversations = useChat((s) => s.conversations);
  return useMemo(
    () =>
      Object.values(conversations).reduce(
        (n, c) => n + (c.kind === "channel" ? 0 : c.unread_count || 0),
        0,
      ),
    [conversations],
  );
}

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return (
    !!el &&
    (el.tagName === "INPUT" ||
      el.tagName === "TEXTAREA" ||
      el.isContentEditable)
  );
};

export function MxShell() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const user = useSession((s) => s.user);
  const flags = useFlags((s) => s.flags);
  const unread = useUnread();
  const notifUnread = useNotifications((s) => s.unread);
  const clUnseen = useChangelog((s) => s.unseen);
  useEffect(() => {
    void useChangelog.getState().load();
  }, []);
  // Grace's open_screen tool and other non-React callers navigate through this event.
  useEffect(() => {
    const go = (e: Event) => {
      const path = (e as CustomEvent<string>).detail;
      if (typeof path === "string" && path.startsWith("/")) nav(path);
    };
    window.addEventListener("mercury:navigate", go);
    return () => window.removeEventListener("mercury:navigate", go);
  }, [nav]);
  const mx = useMx();
  const signOut = useSignOut();
  const me = useMeMenu();
  const { mine, docks } = useDocks(
    useShallow((s) => ({ mine: s.mine, docks: s.docks })),
  );
  const conversations = useChat((s) => s.conversations);
  const liveRuns = useAiRuns((s) => Object.keys(s.live).length);

  useEffect(() => {
    void useDocks.getState().loadMine();
    void useNotifications.getState().refreshCount?.();
  }, []);

  // Global keys: ⌘K palette, N compose, G then C/D/A/S to jump.
  useEffect(() => {
    let g = 0;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        return useMx.getState().palette
          ? useMx.getState().close()
          : useMx.getState().openPalette();
      }
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        typing(e.target) ||
        document.querySelector(".mx-layer")
      )
        return;
      const k = e.key.toLowerCase();
      if (g && Date.now() - g < 900) {
        g = 0;
        const to = {
          h: "/home",
          c: "/chats",
          d: "/docks",
          a: "/ai",
          s: "/settings",
          n: "/activity",
          l: "/calls",
        }[k];
        if (to) {
          e.preventDefault();
          nav(to);
        }
        return;
      }
      if (k === "g") g = Date.now();
      else if (k === "n" || k === "c") {
        e.preventDefault();
        useMx.getState().openCompose();
      } else if (k === "/") {
        e.preventDefault();
        useMx.getState().openPalette();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav]);

  const detail = /^\/(chats|ai|docks\/[^/]+)\/[^/]+/.test(pathname);
  const dockMatch = pathname.match(/^\/docks\/([^/]+)/);
  const activeDock = dockMatch?.[1];

  return (
    <div className="mx" data-detail={detail} onPointerOver={warmLink} onFocus={warmLink}>
      <aside className="side" aria-label="Navigation">
        <div className="side-top">
          <Link to="/home" className="brand">
            <span className="brand-cube" aria-hidden>
              <Px name="logo" size={16} />
            </span>
            Mercury
          </Link>
        </div>
        <button type="button" className="side-new" onClick={mx.openCompose} title="New message  N">
          <Px name="plus" size={14} />
          <span>New message</span>
        </button>
        <button type="button" className="side-search" onClick={mx.openPalette}>
          <Px name="search" size={15} />
          <span>Search</span>
          <Kbd>{MOD} K</Kbd>
        </button>
        <div className="side-scroll">
          <div className="side-group">
            <NavLink to="/home" className="nav">
              <Px name="home" />
              <span className="label">Home</span>
            </NavLink>
            <NavLink
              to="/chats"
              className="nav"
              aria-current={pathname.startsWith("/chats") ? "page" : undefined}
            >
              <Px name="chat" />
              <span className="label">Messages</span>
              {unread > 0 && (
                <span className="count">{unread > 99 ? "99+" : unread}</span>
              )}
            </NavLink>
            <NavLink to="/activity" className="nav">
              <Px name="bell" />
              <span className="label">Activity</span>
              {notifUnread > 0 && (
                <span className="count" data-quiet="true">
                  {notifUnread}
                </span>
              )}
            </NavLink>
            {flags.docks && (
              <NavLink to="/docks" end className="nav">
                <Px name="people" />
                <span className="label">Docks</span>
              </NavLink>
            )}
          </div>
          {(flags.ai || flags.calls) && (
            <div className="side-group">
              <div className="side-label">
                <span>Build</span>
              </div>
              {flags.ai && (
                <NavLink to="/ai" className="nav">
                  <Px name="spark" />
                  <span className="label">Agents</span>
                  {liveRuns > 0 && (
                    <span className="count" data-tone="live">
                      {liveRuns}
                    </span>
                  )}
                </NavLink>
              )}
              {flags.calls && (
                <NavLink to="/calls" className="nav">
                  <Px name="phone" />
                  <span className="label">Calls</span>
                </NavLink>
              )}
              <NavLink to="/changelog" className="nav">
                <Px name="doc" />
                <span className="label">Changelog</span>
                {clUnseen > 0 && <span className="live-dot cl-dot" aria-label="New changes" />}
              </NavLink>
            </div>
          )}
          <div className="side-group">
            <div className="side-label">
              <span>You</span>
            </div>
            <NavLink to="/settings/profile" className="nav">
              <Px name="image" />
              <span className="label">Profile and banner</span>
            </NavLink>
            <NavLink to="/settings" end className="nav" aria-current={pathname.startsWith("/settings") && pathname !== "/settings/profile" ? "page" : undefined}>
              <Px name="settings" />
              <span className="label">Settings</span>
            </NavLink>
          </div>
          {flags.docks && mine.length > 0 && (
            <div className="side-group">
              <div className="side-label">
                <Link to="/docks" style={{ flex: 1 }}>
                  Your docks
                </Link>
                <button
                  type="button"
                  className="ib"
                  aria-label="New dock"
                  title="New dock"
                  onClick={mx.openCreateDock}
                >
                  <Px name="plus" size={12} />
                </button>
              </div>
              {mine.map((id) => {
                const d = docks[id];
                if (!d) return null;
                const dUnread = d.channels.some(
                  (c) => (conversations[c.id]?.unread_count ?? 0) > 0,
                );
                return (
                  <NavLink
                    key={id}
                    to={`/docks/${id}`}
                    className="nav"
                    aria-current={activeDock === id ? "page" : undefined}
                    data-unread={dUnread}
                  >
                    <DockGlyph dock={d} size={20} />
                    <span className="label">{d.name}</span>
                    {dUnread && (
                      <span className="live-dot" aria-label="Unread" />
                    )}
                  </NavLink>
                );
              })}
            </div>
          )}
        </div>
        {USE_MOCKS && (
          <div className="demo-chip">
            Demo mode. Sample data lives in this tab and resets on reload.
          </div>
        )}
        <div className="side-me">
          <button
            type="button"
            className="who-btn"
            onClick={me.toggle}
            aria-haspopup="dialog"
            aria-expanded={me.open}
            title="Your profile, theme and settings"
          >
            {user && <Avatar user={user} size={30} online />}
            <span className="who">
              <b>{user?.display_name ?? "You"}</b>
              <span className="m-mono m-faint">@{user?.username}</span>
            </span>
            <span className="who-caret" aria-hidden>
              <Px name="up" size={11} bevel={false} />
            </span>
          </button>
        </div>
      </aside>

      <RouteBoundary key={pathname.split("/")[1]}>
        <Suspense fallback={<RouteSkeleton />}>
          <Outlet />
        </Suspense>
      </RouteBoundary>

      <nav className="m-tabs" aria-label="Sections">
        <NavLink to="/home" className="m-tab">
          <Px name="home" size={20} />
          Home
        </NavLink>
        <NavLink
          to="/chats"
          className="m-tab"
          aria-current={pathname.startsWith("/chats") ? "page" : undefined}
        >
          <Px name="chat" size={20} />
          Messages
          {unread > 0 && (
            <span className="count">{unread > 99 ? "99+" : unread}</span>
          )}
        </NavLink>
        <button
          type="button"
          className="m-tab m-tab-new"
          aria-label="New message"
          onClick={mx.openCompose}
        >
          <span className="m-tab-cube">
            <Px name="plus" size={18} />
          </span>
        </button>
        {flags.ai ? (
          <NavLink to="/ai" className="m-tab">
            <Px name="spark" size={20} />
            Agents
            {liveRuns > 0 && <span className="count">{liveRuns}</span>}
          </NavLink>
        ) : (
          <NavLink to="/docks" className="m-tab">
            <Px name="people" size={20} />
            Docks
          </NavLink>
        )}
        <button
          type="button"
          className="m-tab m-tab-me"
          onClick={me.toggle}
          aria-haspopup="dialog"
          aria-expanded={me.open}
          aria-current={pathname.startsWith("/settings") || pathname.startsWith("/activity") ? "page" : undefined}
        >
          {user ? <Avatar user={user} size={22} square /> : <Px name="user" size={20} />}
          You
          {notifUnread > 0 && <span className="count">{notifUnread}</span>}
        </button>
      </nav>

      <MeMenu open={me.open} onClose={me.hide} signOut={signOut} />
      {mx.palette && <Palette onClose={mx.close} signOut={signOut} />}
      <Suspense fallback={null}>
        {mx.compose && <ComposeDialog onClose={mx.close} />}
        {mx.createDock && <CreateDockDialog onClose={mx.close} />}
        {mx.joinDock && <JoinDockDialog onClose={mx.close} />}
      </Suspense>
      <Toasts />
      <Suspense fallback={null}>
        <CallOverlay />
        {IN_SHELL && <NativeUpdates />}
      </Suspense>
    </div>
  );
}

/* ---------- Command menu ---------- */

interface Cmd {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

function Palette({
  onClose,
  signOut,
}: {
  onClose: () => void;
  signOut: () => Promise<void>;
}) {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const uid = useSession((s) => s.user?.id ?? "");
  const conversations = useChat((s) => s.conversations);
  const users = useChat((s) => s.users);
  const { mine, docks } = useDocks(
    useShallow((s) => ({ mine: s.mine, docks: s.docks })),
  );
  const flags = useFlags((s) => s.flags);
  const mx = useMx();

  const all = useMemo<Cmd[]>(() => {
    const go = (to: string) => () => {
      onClose();
      nav(to);
    };
    const out: Cmd[] = [
      {
        id: "a:compose",
        group: "Actions",
        label: "New message",
        hint: "N",
        icon: <SquarePen />,
        run: mx.openCompose,
      },
      ...(flags.docks
        ? [
            {
              id: "a:dock",
              group: "Actions",
              label: "New dock",
              icon: <Plus />,
              run: mx.openCreateDock,
            },
            {
              id: "a:join",
              group: "Actions",
              label: "Join a dock with an invite",
              icon: <Link2 />,
              run: mx.openJoinDock,
            },
          ]
        : []),
    ];
    const convs = Object.values(conversations)
      .filter((c) => c.kind !== "channel")
      .sort((a, b) =>
        (b.last_message?.created_at ?? b.created_at).localeCompare(
          a.last_message?.created_at ?? a.created_at,
        ),
      );
    for (const c of convs)
      out.push({
        id: `c:${c.id}`,
        group: "Chats",
        label: conversationTitle(c, users, uid),
        icon: <MessageSquare />,
        run: go(`/chats/${c.id}`),
      });
    for (const id of mine) {
      const d = docks[id];
      if (!d) continue;
      out.push({
        id: `d:${id}`,
        group: "Docks",
        label: d.name,
        icon: <DockGlyph dock={d} size={16} />,
        run: go(`/docks/${id}`),
      });
      for (const ch of d.channels)
        out.push({
          id: `ch:${ch.id}`,
          group: "Channels",
          label: `#${ch.name}`,
          hint: d.name,
          icon: <Hash />,
          run: go(`/docks/${id}/${ch.id}`),
        });
    }
    const night = (useSettings.getState().mxTheme ?? "light") === "dark";
    out.push(
      { id: "y:profile", group: "You", label: "Customize profile and banner", icon: <PaletteIcon />, run: go("/settings/profile") },
      { id: "y:me", group: "You", label: "View my profile", icon: <UserRound />, run: go(`/u/${useSession.getState().user?.username ?? ""}`) },
      {
        id: "y:theme",
        group: "You",
        label: night ? "Switch to Day theme" : "Switch to Night theme",
        icon: night ? <Sun /> : <Moon />,
        run: () => {
          onClose();
          setThemeAnimated(night ? "light" : "dark");
        },
      },
      { id: "y:conn", group: "You", label: "Connections: Spotify, GitHub and more", icon: <Link2 />, run: go("/settings/connections") },
      { id: "y:settings", group: "You", label: "Settings", icon: <Settings />, run: go("/settings") },
      { id: "y:docks", group: "You", label: "Docks in Messages", icon: <Users />, run: go("/chats?view=docks") },
    );
    out.push(
      {
        id: "p:chats",
        group: "Go to",
        label: "Chats",
        hint: "G C",
        icon: <MessageSquare />,
        run: go("/chats"),
      },
      {
        id: "p:activity",
        group: "Go to",
        label: "Activity",
        hint: "G N",
        icon: <Bell />,
        run: go("/activity"),
      },
      {
        id: "p:changelog",
        group: "Go to",
        label: "Changelog",
        icon: <Newspaper />,
        run: go("/changelog"),
      },
      ...(flags.docks
        ? [
            {
              id: "p:docks",
              group: "Go to",
              label: "Docks",
              hint: "G D",
              icon: <Users />,
              run: go("/docks"),
            },
          ]
        : []),
      ...(flags.ai
        ? [
            {
              id: "p:ai",
              group: "Go to",
              label: "Agents",
              hint: "G A",
              icon: <Bot />,
              run: go("/ai"),
            },
          ]
        : []),
      ...(flags.calls
        ? [
            {
              id: "p:calls",
              group: "Go to",
              label: "Calls",
              hint: "G L",
              icon: <Phone />,
              run: go("/calls"),
            },
          ]
        : []),
      {
        id: "p:settings",
        group: "Go to",
        label: "Settings",
        hint: "G S",
        icon: <Settings />,
        run: go("/settings"),
      },
      {
        id: "p:devices",
        group: "Go to",
        label: "Devices and sessions",
        icon: <Settings />,
        run: go("/settings/devices"),
      },
      {
        id: "a:signout",
        group: "Account",
        label: "Sign out",
        icon: <LogOut />,
        run: () => (onClose(), void signOut()),
      },
    );
    return out;
  }, [
    conversations,
    users,
    uid,
    mine,
    docks,
    flags,
    nav,
    onClose,
    mx,
    signOut,
  ]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return all.filter((c) => c.group !== "Channels").slice(0, 40);
    const score = (c: Cmd) => {
      const l = c.label.toLowerCase().replace(/^#/, "");
      if (l.startsWith(t)) return 0;
      if (l.split(/\s+/).some((w) => w.startsWith(t))) return 1;
      if (l.includes(t)) return 2;
      return 9;
    };
    return all
      .map((c) => [c, score(c)] as const)
      .filter(([, s]) => s < 9)
      .sort((a, b) => a[1] - b[1])
      .map(([c]) => c)
      .slice(0, 40);
  }, [all, q]);

  useEffect(() => setI(0), [q]);
  const pick = (c?: Cmd) => c?.run();

  let lastGroup = "";
  return (
    <Dialog onClose={onClose} bare labelledBy="palette-label" width={600}>
      <div className="palette-input">
        <Search />
        <input
          id="palette-label"
          aria-label="Search Mercury"
          placeholder="Search chats, docks, channels and commands"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setI((x) => Math.min(shown.length - 1, x + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setI((x) => Math.max(0, x - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              pick(shown[i]);
            }
          }}
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={shown[i] ? `opt-${shown[i].id}` : undefined}
          data-autofocus
        />
        <Kbd>esc</Kbd>
      </div>
      <div className="palette-list" id="palette-list" role="listbox">
        {shown.map((c, n) => {
          const head = c.group !== lastGroup ? (lastGroup = c.group) : null;
          return (
            <div key={c.id}>
              {head && <div className="palette-group">{head}</div>}
              <button
                type="button"
                id={`opt-${c.id}`}
                role="option"
                aria-selected={n === i}
                className="opt"
                data-active={n === i}
                onMouseMove={() => n !== i && setI(n)}
                onClick={() => pick(c)}
              >
                {c.icon}
                <span className="label">{c.label}</span>
                {c.hint && (
                  <span className="m-mono m-faint" style={{ fontSize: 11.5 }}>
                    {c.hint}
                  </span>
                )}
                {n === i && <ChevronRight size={14} className="m-faint" />}
              </button>
            </div>
          );
        })}
        {!shown.length && (
          <p
            className="m-faint"
            style={{ padding: "18px 12px", margin: 0, fontSize: 13 }}
          >
            Nothing matches “{q}”.
          </p>
        )}
      </div>
    </Dialog>
  );
}

function RouteSkeleton() {
  return (
    <div className="m-page vx-page route-skel" role="status" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="route-skel-bar" />
      <div className="route-skel-card" />
      <div className="route-skel-card short" />
    </div>
  );
}

/** Warm a screen's chunk the moment a pointer or keyboard focus lands on a link to it. */
function warmLink(e: React.SyntheticEvent) {
  const a = (e.target as HTMLElement).closest?.("a[href]");
  const href = a?.getAttribute("href");
  if (href && href.startsWith("/")) prefetchPath(href);
}
