/**
 * The pieces that tie Mercury's areas together:
 *
 *   MeMenu        your avatar opens one place for profile, banner, theme, friends, docks and settings
 *   ProfileNudge  Home's "make it yours" card, a live preview of your profile with what's left to set up
 *   DockStrip     docks inside Messages, so channels and DMs live in one list
 *   DocksInbox    every channel from every dock you're in, grouped, newest first
 *   RequestsRow   friend requests waiting, shown where you'd want to message them
 *
 * Everything here links to the full screens rather than copying them, so there is one source of truth.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useShallow } from "zustand/react/shallow";
import type { Conversation, Dock } from "@shared";
import { useSession } from "../stores/session";
import { useSettings, type MxTheme } from "../stores/settings";
import { previewText, useChat } from "../stores/chat";
import { useDocks } from "../stores/docks";
import { useFriends } from "../stores/friends";
import { useNotifications } from "../stores/notifications";
import { useChangelog } from "../lib/changelog";
import { useFlags } from "../lib/flags";
import { Avatar, shortWhen } from "./kit";
import { Cover, OfficialBadge, parseBanner } from "./ProfileCard";
import { Px, type PxName } from "./px";
import { useMx } from "./state";

/* ---------- Theme switch (shared by the menu and Settings) ---------- */

export function setThemeAnimated(id: MxTheme) {
  const s = useSettings.getState();
  if ((s.mxTheme ?? "light") === id) return;
  const go = () => s.set({ mxTheme: id });
  const vt = (
    document as Document & { startViewTransition?: (cb: () => void) => unknown }
  ).startViewTransition;
  if (
    vt &&
    !s.reduceMotion &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    vt.call(document, go);
  else go();
}

const THEME_OPTS: [MxTheme, string, PxName][] = [
  ["light", "Day", "sun"],
  ["dark", "Night", "moon"],
  ["system", "Auto", "settings"],
];

function ThemeSwitch() {
  const cur = useSettings((s) => s.mxTheme ?? "light");
  return (
    <div className="me-theme" role="radiogroup" aria-label="Theme">
      {THEME_OPTS.map(([id, label, icon]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={cur === id}
          onClick={() => setThemeAnimated(id)}
        >
          {cur === id && (
            <motion.span
              layoutId="me-theme-pill"
              className="me-theme-pill"
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
            />
          )}
          <Px name={icon} size={12} bevel={false} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------- Me menu ---------- */

interface MeItem {
  to: string;
  icon: PxName;
  label: string;
  hint?: string;
  count?: number;
  dot?: boolean;
}

export function MeMenu({
  open,
  onClose,
  signOut,
}: {
  open: boolean;
  onClose: () => void;
  signOut: () => Promise<void>;
}) {
  const user = useSession((s) => s.user);
  const nav = useNavigate();
  const { pathname } = useLocation();
  const flags = useFlags((s) => s.flags);
  const incoming = useFriends((s) => s.incoming.length);
  const notif = useNotifications((s) => s.unread);
  const clUnseen = useChangelog((s) => s.unseen);
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);

  // Close when the route changes (a link was followed) and on Escape.
  const first = useRef(pathname);
  useEffect(() => {
    if (pathname !== first.current) onClose();
  }, [pathname, onClose]);
  useEffect(() => {
    if (!open) return;
    first.current = pathname;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const t = setTimeout(
      () => box.current?.querySelector<HTMLElement>(".me-primary")?.focus(),
      60,
    );
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose]);

  if (!user) return null;
  const items: MeItem[] = [
    {
      to: "/activity",
      icon: "bell",
      label: "Activity and friend requests",
      count: notif + incoming || undefined,
    },
    ...(flags.docks
      ? [{ to: "/docks", icon: "folder" as PxName, label: "Your docks" }]
      : []),
    ...(flags.ai
      ? [{ to: "/ai", icon: "spark" as PxName, label: "Agents" }]
      : []),
    ...(flags.calls
      ? [{ to: "/calls", icon: "phone" as PxName, label: "Calls" }]
      : []),
    {
      to: "/settings/connections",
      icon: "link",
      label: "Connections",
      hint: "Spotify, GitHub",
    },
    { to: "/changelog", icon: "doc", label: "What's new", dot: clUnseen > 0 },
    { to: "/settings", icon: "settings", label: "All settings" },
  ];
  const shown = items;

  return (
    <>
      {open && <div className="me-scrim" onClick={onClose} aria-hidden />}
      <AnimatePresence>
        {open && (
          <motion.div
            key="me-menu"
            ref={box}
            className="me-menu"
            role="dialog"
            aria-modal="true"
            aria-label="You"
            initial={
              reduce ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
          >
            <Link
              to={`/u/${user.username}`}
              className="me-card"
              aria-label="View your profile"
            >
              <Cover seed={user.id} count={9} banner={user.banner} />
              <span className="me-card-body">
                <span className="me-av">
                  <Avatar user={user} size={52} square />
                  <span className="me-led" aria-hidden />
                </span>
                <span className="me-id">
                  <b>
                    {user.display_name || user.username}
                    {user.official && <OfficialBadge size={14} />}
                  </b>
                  <span className="m-mono">@{user.username}</span>
                  {user.status ? (
                    <span className="me-status">{user.status}</span>
                  ) : null}
                </span>
              </span>
            </Link>
            <div className="me-actions">
              <button
                type="button"
                className="me-primary"
                onClick={() => nav("/settings/profile")}
              >
                <Px name="image" size={13} bevel={false} />
                Customize profile and banner
              </button>
              <button
                type="button"
                className="me-ghost"
                onClick={() => nav(`/u/${user.username}`)}
                aria-label="View profile"
              >
                <Px name="eye" size={13} bevel={false} />
              </button>
            </div>
            <ThemeSwitch />
            <nav className="me-list" aria-label="Your places">
              {shown.map((it, i) => (
                <motion.div
                  key={it.to + it.label}
                  initial={reduce ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 + i * 0.025 }}
                >
                  <Link
                    to={it.to}
                    className="me-row"
                    aria-current={pathname === it.to ? "page" : undefined}
                  >
                    <Px name={it.icon} size={14} />
                    <span className="me-row-label">{it.label}</span>
                    {it.hint && <span className="me-row-hint">{it.hint}</span>}
                    {it.count ? (
                      <span className="count">{it.count}</span>
                    ) : null}
                    {it.dot && <span className="live-dot" aria-label="New" />}
                  </Link>
                </motion.div>
              ))}
              <button
                type="button"
                className="me-row me-out"
                onClick={() => void signOut()}
              >
                <Px name="logout" size={14} />
                <span className="me-row-label">Sign out</span>
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ---------- Home: make it yours ---------- */

export function ProfileNudge({ hideWhenDone = false }: { hideWhenDone?: boolean } = {}) {
  const user = useSession((s) => s.user);
  const nav = useNavigate();
  const reduce = useReducedMotion();
  if (!user) return null;
  const { preset, image } = parseBanner(user.banner);
  const steps: { done: boolean; label: string; to: string }[] = [
    { done: !!user.avatar_url, label: "Add a photo", to: "/settings/profile" },
    {
      done: !!user.banner && (!!image || preset !== "blocks"),
      label: "Pick a banner",
      to: "/settings/profile",
    },
    {
      done: !!user.about?.trim(),
      label: "Write a line about you",
      to: "/settings/profile",
    },
    {
      done: !!user.status?.trim(),
      label: "Set a status",
      to: "/settings/profile",
    },
  ];
  const done = steps.filter((s) => s.done).length;
  const all = done === steps.length;
  if (all && hideWhenDone) return null;
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <section className="panel nudge" aria-label="Your profile">
      <button
        type="button"
        className="nudge-cover"
        onClick={() => nav("/settings/profile")}
        aria-label="Change your banner"
      >
        <Cover seed={user.id} count={9} banner={user.banner} />
        <span className="nudge-edit">
          <Px name="image" size={11} bevel={false} /> Change
        </span>
      </button>
      <div className="nudge-body">
        <Link
          to={`/u/${user.username}`}
          className="nudge-av"
          aria-label="View your profile"
        >
          <Avatar user={user} size={46} square />
        </Link>
        <div className="nudge-id">
          <b>{all ? "Looking good" : "Make it yours"}</b>
          <span>
            {all
              ? "Your profile is all set. Change it whenever you like."
              : `${done} of ${steps.length} done. People see this when they tap your name.`}
          </span>
        </div>
        <svg
          className="nudge-ring"
          width="38"
          height="38"
          viewBox="0 0 38 38"
          aria-hidden
        >
          <circle cx="19" cy="19" r={r} className="nudge-ring-bg" />
          <motion.circle
            cx="19"
            cy="19"
            r={r}
            className="nudge-ring-fg"
            strokeDasharray={c}
            initial={reduce ? false : { strokeDashoffset: c }}
            animate={{ strokeDashoffset: c * (1 - done / steps.length) }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
          />
          <text x="19" y="23" textAnchor="middle">
            {done}
          </text>
        </svg>
      </div>
      {!all && (
        <ul className="nudge-steps">
          {steps.map((s) => (
            <li key={s.label} data-done={s.done || undefined}>
              <Link to={s.to}>
                <span className="nudge-tick" aria-hidden>
                  {s.done ? <Px name="check" size={10} bevel={false} /> : null}
                </span>
                {s.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="nudge-foot">
        <button
          type="button"
          className="m-btn m-btn-primary cn-btn"
          onClick={() => nav("/settings/profile")}
        >
          Customize
        </button>
        <button
          type="button"
          className="m-btn m-btn-secondary cn-btn"
          onClick={() => nav("/settings/connections")}
        >
          <Px name="music" size={11} bevel={false} /> Connections
        </button>
      </div>
    </section>
  );
}

/* ---------- Messages: docks in one place ---------- */

const channelLast = (d: Dock, conversations: Record<string, Conversation>) =>
  d.channels.reduce((t, ch) => {
    const at = conversations[ch.id]?.last_message?.created_at ?? "";
    return at > t ? at : t;
  }, "");

export function useMyDocks() {
  const { mine, docks } = useDocks(
    useShallow((s) => ({ mine: s.mine, docks: s.docks })),
  );
  const conversations = useChat((s) => s.conversations);
  return useMemo(() => {
    const list = mine.map((id) => docks[id]).filter((d): d is Dock => !!d);
    return list
      .map((d) => ({
        dock: d,
        unread: d.channels.reduce(
          (n, ch) => n + (conversations[ch.id]?.unread_count ?? 0),
          0,
        ),
        last: channelLast(d, conversations),
      }))
      .sort(
        (a, b) =>
          b.last.localeCompare(a.last) ||
          a.dock.name.localeCompare(b.dock.name),
      );
  }, [mine, docks, conversations]);
}

/** A row of your docks at the top of Messages. Tapping one opens it in the Docks view below. */
export function DockStrip({
  onPick,
  active,
}: {
  onPick: (id: string) => void;
  active?: string | null;
}) {
  const list = useMyDocks();
  const mx = useMx();
  return (
    <div className="dock-strip" role="list" aria-label="Your docks">
      {list.map(({ dock, unread }, i) => (
        <motion.button
          key={dock.id}
          type="button"
          role="listitem"
          className="dock-chip"
          aria-pressed={active === dock.id}
          onClick={() => onPick(dock.id)}
          title={dock.name}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.03 }}
          whileTap={{ scale: 0.92 }}
        >
          <span className="dock-chip-glyph">
            <Avatar name={dock.name} url={dock.icon_url} size={34} square />
            {unread > 0 && (
              <span className="dock-chip-dot" aria-label={`${unread} unread`} />
            )}
          </span>
          <span className="dock-chip-name">{dock.name}</span>
        </motion.button>
      ))}
      <button
        type="button"
        role="listitem"
        className="dock-chip dock-chip-add"
        onClick={mx.openCreateDock}
        title="New dock"
      >
        <span className="dock-chip-glyph">
          <Px name="plus" size={14} />
        </span>
        <span className="dock-chip-name">New</span>
      </button>
      <Link
        to="/docks"
        role="listitem"
        className="dock-chip dock-chip-add"
        title="Find a dock"
      >
        <span className="dock-chip-glyph">
          <Px name="search" size={14} />
        </span>
        <span className="dock-chip-name">Find</span>
      </Link>
    </div>
  );
}

export function DocksInbox({
  focus,
  currentId,
}: {
  focus?: string | null;
  currentId?: string;
}) {
  const list = useMyDocks();
  const conversations = useChat((s) => s.conversations);
  const users = useChat((s) => s.users);
  const uid = useSession((s) => s.user?.id ?? "");
  const mx = useMx();
  const refs = useRef<Record<string, HTMLElement | null>>({});
  useEffect(() => {
    if (focus)
      refs.current[focus]?.scrollIntoView({
        block: "start",
        behavior: "smooth",
      });
  }, [focus]);

  if (!list.length)
    return (
      <div className="soft-empty" style={{ margin: 16 }}>
        <p>
          Docks are shared spaces with channels for your teams and friends. They
          show up here next to your chats.
        </p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
          <button
            type="button"
            className="m-btn m-btn-primary cn-btn"
            onClick={mx.openCreateDock}
          >
            <Px name="plus" size={11} /> New dock
          </button>
          <Link to="/docks" className="m-btn m-btn-secondary cn-btn">
            Find one
          </Link>
        </div>
      </div>
    );

  return (
    <div className="dock-inbox">
      {list.map(({ dock, unread }) => (
        <section
          key={dock.id}
          ref={(el) => {
            refs.current[dock.id] = el;
          }}
          className="dib"
          data-focus={focus === dock.id || undefined}
          aria-label={dock.name}
        >
          <Link to={`/docks/${dock.id}`} className="dib-head">
            <Avatar name={dock.name} url={dock.icon_url} size={26} square />
            <b>{dock.name}</b>
            <span className="m-mono m-faint">{dock.member_count}</span>
            {unread > 0 && <span className="count">{unread}</span>}
            <Px name="arrow" size={11} />
          </Link>
          {dock.channels.map((ch) => {
            const conv = conversations[ch.id];
            const last = conv?.last_message;
            const who = last ? users[last.sender_id] : undefined;
            const n = conv?.unread_count ?? 0;
            return (
              <Link
                key={ch.id}
                to={`/docks/${dock.id}/${ch.id}`}
                className="dib-row"
                data-unread={n > 0}
                aria-current={currentId === ch.id ? "page" : undefined}
              >
                <span className="dib-hash" aria-hidden>
                  <Px name="hash" size={12} bevel={false} />
                </span>
                <span className="dib-text">
                  <b>{ch.name}</b>
                  <span>
                    {last
                      ? `${who ? (who.id === uid ? "You" : who.display_name.split(" ")[0]) + ": " : ""}${previewText(last)}`
                      : ch.topic || "Quiet for now"}
                  </span>
                </span>
                <span className="dib-meta">
                  {last && (
                    <span className="m-mono">{shortWhen(last.created_at)}</span>
                  )}
                  {n > 0 && <span className="count">{n > 99 ? "99+" : n}</span>}
                </span>
              </Link>
            );
          })}
        </section>
      ))}
    </div>
  );
}

export function RequestsRow() {
  const incoming = useFriends((s) => s.incoming);
  if (!incoming.length) return null;
  const names = incoming.slice(0, 2).map((u) => u.display_name.split(" ")[0]);
  return (
    <Link to="/activity" className="req-row">
      <span className="req-stack" aria-hidden>
        {incoming.slice(0, 3).map((u) => (
          <Avatar key={u.id} user={u} size={24} />
        ))}
      </span>
      <span className="req-text">
        <b>
          {incoming.length} friend request{incoming.length > 1 ? "s" : ""}
        </b>
        <span>
          {names.join(" and ")}
          {incoming.length > 2 ? ` and ${incoming.length - 2} more` : ""} want
          to talk. Accept to message them.
        </span>
      </span>
      <Px name="arrow" size={11} />
    </Link>
  );
}

/** Small state hook so the Shell can open the menu from the sidebar and the phone tab bar. */
export function useMeMenu() {
  const [open, setOpen] = useState(false);
  const hide = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((o) => !o), []);
  return { open, hide, toggle };
}
