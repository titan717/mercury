import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search, CornerDownLeft, Home, MessageCircle, Anchor, Orbit, NotebookPen, ListChecks, Vault, Phone, Bell, Settings,
  Palette, SunMoon, SquarePen, Users, Plus, UserRound, type LucideIcon,
} from "lucide-react";
import type { Conversation, Dock, User } from "@shared";
import { conversationPeer, conversationTitle, useChat } from "../../stores/chat";
import { useDocks } from "../../stores/docks";
import { useSession } from "../../stores/session";
import { useSettings } from "../../stores/settings";
import { useUi } from "../../stores/ui";
import { api, errorMessage } from "../../lib/api";
import { toast } from "../../stores/toast";
import { fuzzyRank } from "../../lib/fuzzy";
import { dur, ease, useMotionOK } from "../../lib/motion";
import { applyWithWipe } from "../../lib/theme";
import { Avatar, GroupAvatar, MascotFace } from "../../ui";
import { DockIcon } from "../docks/DocksPage";

export type SwitcherAction =
  | { type: "nav"; to: string }
  | { type: "person"; userId: string }
  | { type: "cmd"; id: "new-dm" | "new-group" | "new-dock" | "theme" | "grace" };

export interface SwitcherItem {
  id: string;
  kind: "chat" | "person" | "dock" | "command";
  label: string;
  sub?: string;
  keywords?: string[];
  action: SwitcherAction;
  icon?: LucideIcon;
  conv?: Conversation;
  user?: User;
  dock?: Dock;
}

const PAGES: { label: string; to: string; icon: LucideIcon; keywords?: string[] }[] = [
  { label: "Home", to: "/home", icon: Home },
  { label: "Messages", to: "/chats", icon: MessageCircle, keywords: ["chats", "inbox", "dm"] },
  { label: "Docks", to: "/docks", icon: Anchor, keywords: ["servers", "communities"] },
  { label: "Moments", to: "/moments", icon: Orbit, keywords: ["stories"] },
  { label: "Calls", to: "/calls", icon: Phone, keywords: ["voice", "video"] },
  { label: "Notes", to: "/notes", icon: NotebookPen },
  { label: "Tasks", to: "/tasks", icon: ListChecks, keywords: ["todo"] },
  { label: "Vault", to: "/vault", icon: Vault, keywords: ["files", "drive"] },
  { label: "Notifications", to: "/notifications", icon: Bell, keywords: ["mentions", "activity"] },
  { label: "Profile", to: "/profile", icon: UserRound, keywords: ["me", "account"] },
  { label: "Settings", to: "/settings", icon: Settings, keywords: ["preferences"] },
  { label: "Appearance", to: "/settings/appearance", icon: Palette, keywords: ["theme", "accent", "customize"] },
];

const COMMANDS: { label: string; id: Extract<SwitcherAction, { type: "cmd" }>["id"]; icon: LucideIcon; keywords?: string[] }[] = [
  { label: "New message", id: "new-dm", icon: SquarePen, keywords: ["compose", "chat", "dm"] },
  { label: "New group", id: "new-group", icon: Users },
  { label: "Create a dock", id: "new-dock", icon: Plus, keywords: ["server", "community"] },
  { label: "Toggle theme", id: "theme", icon: SunMoon, keywords: ["dark", "light", "mode"] },
  { label: "Ask Grace", id: "grace", icon: Search, keywords: ["ai", "assistant"] },
];

/** Everything the switcher can jump to. Pure so it can be unit tested. */
export function buildSwitcherItems(input: {
  conversations: Record<string, Conversation>;
  users: Record<string, User>;
  docks: Dock[];
  meId: string;
}): SwitcherItem[] {
  const { conversations, users, docks, meId } = input;
  const convs = Object.values(conversations)
    .filter((c) => c.kind !== "channel")
    .sort((a, b) => (b.last_message?.created_at ?? b.created_at).localeCompare(a.last_message?.created_at ?? a.created_at));
  const chats: SwitcherItem[] = convs.map((c) => {
    const peer = conversationPeer(c, meId);
    return {
      id: `chat:${c.id}`,
      kind: "chat",
      label: conversationTitle(c, users, meId),
      sub: c.kind === "dm" && peer ? `@${peer.username}` : `${c.members.length} members`,
      keywords: c.members.filter((m) => m.id !== meId).map((m) => m.username),
      action: { type: "nav", to: `/chats/${c.id}` },
      conv: c,
    };
  });
  const dmPeers = new Set(convs.filter((c) => c.kind === "dm").flatMap((c) => c.members.map((m) => m.id)));
  const people: SwitcherItem[] = Object.values(users)
    .filter((u) => u.id !== meId && !dmPeers.has(u.id))
    .map((u) => ({ id: `person:${u.id}`, kind: "person", label: u.display_name, sub: `@${u.username}`, keywords: [u.username], action: { type: "person", userId: u.id }, user: u }));
  const dockItems: SwitcherItem[] = docks.map((d) => ({
    id: `dock:${d.id}`,
    kind: "dock",
    label: d.name,
    sub: d.handle ? `${d.handle}` : undefined,
    keywords: [d.handle ?? "", ...(d.channels ?? []).map((ch) => ch.name)].filter(Boolean),
    action: { type: "nav", to: d.channels?.[0] ? `/docks/${d.id}/${d.channels[0].id}` : `/docks/${d.id}` },
    dock: d,
  }));
  const pages: SwitcherItem[] = PAGES.map((p) => ({ id: `nav:${p.to}`, kind: "command", label: `Go to ${p.label}`, keywords: [p.label, ...(p.keywords ?? [])], action: { type: "nav", to: p.to }, icon: p.icon }));
  const cmds: SwitcherItem[] = COMMANDS.map((c) => ({ id: `cmd:${c.id}`, kind: "command", label: c.label, keywords: c.keywords, action: { type: "cmd", id: c.id }, icon: c.icon }));
  return [...chats, ...people, ...dockItems, ...cmds, ...pages];
}

const KIND_LABEL: Record<SwitcherItem["kind"], string> = { chat: "Chat", person: "Person", dock: "Dock", command: "Command" };

/** Global Cmd/Ctrl+K listener. Mounted once by the Shell. */
export function useSwitcherHotkey() {
  const set = useUi((s) => s.setSwitcherOpen);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        set(!useUi.getState().switcherOpen);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [set]);
}

export function QuickSwitcher() {
  const open = useUi((s) => s.switcherOpen);
  const setOpen = useUi((s) => s.setSwitcherOpen);
  const ok = useMotionOK();
  useSwitcherHotkey();
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="qs-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: dur.fast, ease: ease.out }}
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <motion.div
            className="qs"
            role="dialog"
            aria-modal="true"
            aria-label="Quick switcher"
            initial={ok ? { opacity: 0, y: 8, scale: 0.98 } : { opacity: 0 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={ok ? { opacity: 0, scale: 0.98 } : { opacity: 0 }}
            transition={{ duration: dur.base, ease: ease.out }}
          >
            <SwitcherBody onClose={() => setOpen(false)} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function SwitcherBody({ onClose }: { onClose: () => void }) {
  const conversations = useChat((s) => s.conversations);
  const users = useChat((s) => s.users);
  const docksById = useDocks((s) => s.docks);
  const mine = useDocks((s) => s.mine);
  const meId = useSession((s) => s.user?.id ?? "");
  const setNewChat = useUi((s) => s.setNewChat);
  const setAiOpen = useUi((s) => s.setAiOpen);
  const ok = useMotionOK();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => prev?.focus?.();
  }, []);

  const all = useMemo(
    () => buildSwitcherItems({ conversations, users, docks: mine.map((id) => docksById[id]).filter(Boolean), meId }),
    [conversations, users, docksById, mine, meId],
  );
  const results = useMemo(() => {
    if (q.trim()) return fuzzyRank(all, q, 40);
    // Empty query: a few recent chats, your docks, then the commands.
    const chats = all.filter((i) => i.kind === "chat").slice(0, 5);
    const docks = all.filter((i) => i.kind === "dock").slice(0, 4);
    const cmds = all.filter((i) => i.kind === "command" && i.action.type === "cmd");
    return [...chats, ...docks, ...cmds];
  }, [all, q]);

  useEffect(() => setSel(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const run = async (item: SwitcherItem | undefined) => {
    if (!item) return;
    onClose();
    const a = item.action;
    if (a.type === "nav") return nav(a.to);
    if (a.type === "person") {
      try {
        const c = await api("POST /v1/conversations/dm", { body: { user_id: a.userId } });
        useChat.getState().upsertConversation(c);
        nav(`/chats/${c.id}`);
      } catch (e) {
        toast.error(errorMessage(e));
      }
      return;
    }
    if (a.id === "new-dm") return setNewChat("dm");
    if (a.id === "new-group") return setNewChat("group");
    if (a.id === "new-dock") return nav("/docks?create=1");
    if (a.id === "grace") return setAiOpen(true);
    if (a.id === "theme") {
      const cur = document.documentElement.dataset.theme;
      const next = cur === "light" ? "dark" : "light";
      applyWithWipe(window.innerWidth / 2, window.innerHeight / 2, () => useSettings.getState().set({ theme: next }), ok);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => Math.min(results.length - 1, s + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(0, s - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      void run(results[sel]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  let lastKind = "";
  return (
    <>
      <label className="qs-field">
        <Search size={18} strokeWidth={1.75} aria-hidden />
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKey}
          placeholder="Jump to a chat, person, Dock or command"
          role="combobox"
          aria-expanded="true"
          aria-controls="qs-list"
          aria-activedescendant={results[sel] ? `qs-${results[sel].id}` : undefined}
          aria-label="Search people, chats, Docks and commands"
          autoComplete="off"
          spellCheck={false}
        />
        <kbd className="qs-esc">Esc</kbd>
      </label>
      <div className="qs-list" id="qs-list" role="listbox" ref={listRef}>
        {results.length === 0 && <p className="qs-empty">No matches for “{q.trim()}”</p>}
        {results.map((item, i) => {
          const header = !q.trim() && item.kind !== lastKind ? (item.kind === "chat" ? "Recent" : item.kind === "dock" ? "Your Docks" : "Commands") : null;
          lastKind = item.kind;
          return (
            <div key={item.id} role="presentation">
              {header && <div className="qs-section" role="presentation">{header}</div>}
              <div
                id={`qs-${item.id}`}
                data-idx={i}
                role="option"
                aria-selected={i === sel}
                className={`qs-item ${i === sel ? "is-sel" : ""}`}
                onMouseMove={() => i !== sel && setSel(i)}
                onClick={() => void run(item)}
              >
                <span className="qs-lead">{lead(item, users, meId)}</span>
                <span className="qs-text">
                  <span className="qs-label truncate">{item.label}</span>
                  {item.sub && <span className="qs-sub truncate">{item.sub}</span>}
                </span>
                {q.trim() ? <span className="qs-kind">{KIND_LABEL[item.kind]}</span> : null}
                {i === sel && <CornerDownLeft size={14} strokeWidth={1.75} className="qs-enter" aria-hidden />}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function lead(item: SwitcherItem, users: Record<string, User>, meId: string): ReactNode {
  if (item.conv) {
    const c = item.conv;
    if (c.kind === "dm") {
      const peer = conversationPeer(c, meId);
      return <Avatar name={item.label} src={peer?.avatar_url} seed={peer?.id ?? c.id} size={28} />;
    }
    return <GroupAvatar names={c.members.filter((m) => m.id !== meId).map((m) => (users[m.id] ?? m).display_name)} src={c.avatar_url} seed={c.id} size={28} />;
  }
  if (item.user) return <Avatar name={item.user.display_name} src={item.user.avatar_url} seed={item.user.id} size={28} />;
  if (item.dock) return <DockIcon dock={item.dock} size={28} />;
  if (item.id === "cmd:grace") return <MascotFace size={22} />;
  const Icon = item.icon ?? Search;
  return <Icon size={18} strokeWidth={1.75} />;
}
