import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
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
  CircleUser,
  ListChecks,
  Check,
} from "lucide-react";
import { onboardingOf } from "./onboarding";
import { useShallow } from "zustand/react/shallow";
import { useSession } from "../stores/session";
import { conversationTitle, useChat } from "../stores/chat";
import { useDocks } from "../stores/docks";
import { useNotifications } from "../stores/notifications";
import { useFlags } from "../lib/flags";
import { USE_MOCKS } from "../config";
import { Avatar, Dialog, Kbd, MOD, Mark, Toasts } from "./kit";
import { ComposeDialog } from "./Chats";
import { CreateDockDialog, DockGlyph, JoinDockDialog } from "./Docks";
import { useSignOut } from "./Settings";
import { DEMO_PINNED, leaveDemo } from "./demo";
import { api } from "../lib/api";
import { authError } from "../lib/authErrors";
import { useMx } from "./state";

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
  const mx = useMx();
  const signOut = useSignOut();
  const { mine, docks } = useDocks(
    useShallow((s) => ({ mine: s.mine, docks: s.docks })),
  );
  const conversations = useChat((s) => s.conversations);

  useEffect(() => {
    void useDocks.getState().loadMine();
    void useNotifications.getState().refreshCount?.();
  }, []);

  // Focus management: moving to another section puts focus on its page title, so keyboard and
  // screen reader users start at the top of what changed. Within a section (opening a chat,
  // switching a settings tab) the screen manages its own focus.
  const section = pathname.split("/")[1] ?? "";
  const lastSection = useRef(section);
  useEffect(() => {
    if (lastSection.current === section) return;
    lastSection.current = section;
    const raf = requestAnimationFrame(() => {
      const active = document.activeElement;
      // A dialog or a field the new screen focused on purpose wins.
      if (active && active !== document.body && active.closest(".mx-layer, input, textarea, [contenteditable]")) return;
      const h = document.querySelector<HTMLElement>(".mx main h1, .mx .m-page h1, .mx .pane-head h1");
      if (!h) return;
      if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
      h.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [section]);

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
    <div className="mx" data-detail={detail}>
      <aside className="side" aria-label="Navigation">
        <div className="side-top">
          <Link to="/chats" className="brand">
            <Mark size={18} />
            Mercury
          </Link>
          <button
            type="button"
            className="ib"
            aria-label="New message (N)"
            title="New message  N"
            onClick={mx.openCompose}
          >
            <SquarePen />
          </button>
        </div>
        <button type="button" className="side-search" onClick={mx.openPalette}>
          <Search />
          <span>Search</span>
          <Kbd>{MOD} K</Kbd>
        </button>
        <div className="side-scroll">
          <div className="side-group">
            <NavLink
              to="/chats"
              className="nav"
              aria-current={pathname.startsWith("/chats") ? "page" : undefined}
            >
              <MessageSquare />
              <span className="label">Chats</span>
              {unread > 0 && (
                <span className="count">{unread > 99 ? "99+" : unread}</span>
              )}
            </NavLink>
            <NavLink to="/activity" className="nav">
              <Bell />
              <span className="label">Activity</span>
              {notifUnread > 0 && (
                <span className="count" data-quiet="true">
                  {notifUnread}
                </span>
              )}
            </NavLink>
            {flags.ai && (
              <NavLink to="/ai" className="nav">
                <Bot />
                <span className="label">Agents</span>
              </NavLink>
            )}
            {flags.calls && (
              <NavLink to="/calls" className="nav">
                <Phone />
                <span className="label">Calls</span>
              </NavLink>
            )}
          </div>
          {flags.docks && (
            <div className="side-group">
              <div className="side-label">
                <Link to="/docks" style={{ flex: 1 }}>
                  Docks
                </Link>
                <button
                  type="button"
                  className="ib"
                  aria-label="New dock"
                  title="New dock"
                  onClick={mx.openCreateDock}
                >
                  <Plus />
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
                    <DockGlyph dock={d} size={18} />
                    <span className="label">{d.name}</span>
                    {dUnread && (
                      <span className="live-dot" aria-label="Unread" />
                    )}
                  </NavLink>
                );
              })}
              {!mine.length && (
                <NavLink to="/docks" end className="nav">
                  <Hash />
                  <span className="label">Browse docks</span>
                </NavLink>
              )}
            </div>
          )}
        </div>
        <ShellNotice />
        <div className="side-me">
          {user && <Avatar user={user} size={26} online />}
          <Link to="/settings" className="who">
            <b>{user?.display_name ?? "You"}</b>
            <span className="m-mono m-faint">@{user?.username}</span>
          </Link>
          <NavLink
            to="/settings"
            className="ib"
            aria-label="Settings"
            title="Settings"
          >
            <Settings />
          </NavLink>
        </div>
      </aside>

      <ShellNotice strip />
      <ConnChip />
      <Outlet />

      <nav className="m-tabs" aria-label="Sections">
        <NavLink
          to="/chats"
          className="m-tab"
          aria-current={pathname.startsWith("/chats") ? "page" : undefined}
        >
          <MessageSquare />
          Chats
          {unread > 0 && (
            <span className="count">{unread > 99 ? "99+" : unread}</span>
          )}
        </NavLink>
        {flags.docks && (
          <NavLink to="/docks" className="m-tab">
            <Users />
            Docks
          </NavLink>
        )}
        {flags.ai && (
          <NavLink to="/ai" className="m-tab">
            <Bot />
            Agents
          </NavLink>
        )}
        <NavLink to="/activity" className="m-tab">
          <Bell />
          Activity
          {notifUnread > 0 && <span className="count">{notifUnread}</span>}
        </NavLink>
        <NavLink
          to="/settings"
          className="m-tab"
          aria-current={pathname.startsWith("/settings") ? "page" : undefined}
        >
          <CircleUser />
          You
        </NavLink>
      </nav>

      {mx.palette && <Palette onClose={mx.close} signOut={signOut} />}
      {mx.compose && <ComposeDialog onClose={mx.close} />}
      {mx.createDock && <CreateDockDialog onClose={mx.close} />}
      {mx.joinDock && <JoinDockDialog onClose={mx.close} />}
      <Toasts />
      <Suspense fallback={null}>
        <CallOverlay />
      </Suspense>
    </div>
  );
}

/* ---------- Demo label and verify banner ---------- */

/**
 * One quiet, persistent notice. In the demo sandbox: what it is and the way out. For an
 * unverified real account: confirm your email, with resend. Sidebar on desktop, a strip on
 * mobile (`strip`).
 */
function ShellNotice({ strip }: { strip?: boolean }) {
  const user = useSession((s) => s.user);
  const [sent, setSent] = useState<string | null>(null);
  const cls = strip ? "shell-strip hide-d" : "demo-chip";
  if (USE_MOCKS)
    return (
      <section className={cls} aria-label="Demo sandbox">
        <p>
          <b>Demo sandbox.</b> Sample people and data. It resets when you
          leave.
        </p>
        {!DEMO_PINNED && (
          <button type="button" className="m-link" onClick={() => leaveDemo("/signup")}>
            Create your account
          </button>
        )}
      </section>
    );
  if (!user || user.email_verified !== false) return null;
  return (
    <section className={cls} aria-label="Confirm your email">
      <p>
        <b>Confirm your email.</b>{" "}
        {sent ?? (
          <>
            We sent a link to <span className="m-ink">{user.email}</span>.
          </>
        )}
      </p>
      <button
        type="button"
        className="m-link"
        onClick={() =>
          api("POST /v1/auth/verify/resend", { body: {} })
            .then(() => setSent(`Sent a new link to ${user.email}.`))
            .catch((e) => setSent(authError(e)))
        }
      >
        Send it again
      </button>
    </section>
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
  const setupOpen = useSession((s) => (s.user ? !onboardingOf(s.user).completed_at : false));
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
        id: "p:setup",
        group: "Go to",
        label: setupOpen ? "Continue setup" : "Walk through setup again",
        icon: <ListChecks />,
        run: go("/start"),
      },
      {
        id: "p:devices",
        group: "Go to",
        label: "Signed-in sessions",
        icon: <Settings />,
        run: go("/settings/devices"),
      },
      {
        id: "a:signout",
        group: "Account",
        label: USE_MOCKS && !DEMO_PINNED ? "Leave the demo" : "Sign out",
        icon: <LogOut />,
        run: () => (onClose(), void signOut()),
      },
    );
    if (USE_MOCKS && !DEMO_PINNED)
      out.push({
        id: "a:signup",
        group: "Account",
        label: "Create your account",
        hint: "Leaves the demo",
        icon: <CircleUser />,
        run: () => (onClose(), leaveDemo("/signup")),
      });
    return out;
  }, [
    conversations,
    users,
    uid,
    setupOpen,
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

/**
 * Connection chip. Silent on first connect; it appears only after a drop (or when the browser
 * says it's offline) and says what happens to messages meanwhile.
 */
function ConnChip() {
  const status = useChat((s) => s.status);
  const pending = useChat((s) => Object.keys(s.pending).length);
  const [online, setOnline] = useState(() => navigator.onLine);
  const wasUp = useRef(false);
  const [back, setBack] = useState(false);
  const [dropped, setDropped] = useState(false);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  useEffect(() => {
    if (status === "online") {
      if (dropped) {
        setDropped(false);
        setBack(true);
        const t = setTimeout(() => setBack(false), 1800);
        wasUp.current = true;
        return () => clearTimeout(t);
      }
      wasUp.current = true;
    } else if (wasUp.current && (status === "offline" || status === "connecting")) {
      setDropped(true);
    }
  }, [status, dropped]);
  const msg = !online
    ? `You're offline. ${pending ? `${pending} unsent ${pending === 1 ? "message goes" : "messages go"}` : "Anything you send goes"} out when you reconnect.`
    : dropped
      ? "Reconnecting. Messages you send are queued."
      : back
        ? "Back online."
        : null;
  return (
    <div className="conn-chip-slot" role="status" aria-live="polite">
      {msg && (
        <span className="conn-chip" data-tone={back && online && !dropped ? "ok" : "warn"}>
          {back && online && !dropped ? <Check size={13} aria-hidden="true" /> : <i className="conn-dot" aria-hidden="true" />}
          {msg}
        </span>
      )}
    </div>
  );
}
