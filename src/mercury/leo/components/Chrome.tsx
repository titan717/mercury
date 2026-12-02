import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { create } from "zustand";
import {
  Bot,
  Cable,
  ChevronLeft,
  ChevronRight,
  Copy,
  FolderOpen,
  History,
  KeyRound,
  Layers,
  LibraryBig,
  MessageCircle,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Share,
  SquarePen,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { ease, spring, useMotionOK } from "../../../lib/motion";
import { haptic } from "../../../lib/haptics";
import { toast } from "../../../stores/toast";
import { Pressable } from "../../components/Pressable";
import { isRunning, sortChats, useLeo } from "../store";
import type { Chat } from "../types";
import { shareChatPdf } from "../pdf";
import { PixelAvatar, Rosette } from "./marks";

export const useLeoUI = create<{ drawer: boolean; setDrawer: (v: boolean) => void }>((set) => ({
  drawer: false,
  setDrawer: (drawer) => set({ drawer }),
}));

/** Desktop keeps the drawer as a sidebar. */
export function useWide() {
  const q = "(min-width: 960px)";
  const [wide, setWide] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(q).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(q);
    if (!mq) return;
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

function MenuGlyph() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M4 7h18M4 13h13M4 19h16" />
    </svg>
  );
}

export function TopBar({ title, children }: { title?: ReactNode; children?: ReactNode }) {
  const setDrawer = useLeoUI((s) => s.setDrawer);
  const wide = useWide();
  return (
    <header className="leo-top">
      {!wide && (
        <Pressable className="leo-icon-btn" aria-label="Open menu" onClick={() => setDrawer(true)}>
          <MenuGlyph />
        </Pressable>
      )}
      <div className="leo-top-title">{title}</div>
      <div className="leo-top-actions">{children}</div>
    </header>
  );
}

export function NewChatButton({ to = "/leo" }: { to?: string }) {
  const navigate = useNavigate();
  return (
    <Pressable className="leo-icon-btn" aria-label="New chat" onClick={() => navigate(to)}>
      <SquarePen size={24} strokeWidth={1.6} aria-hidden />
    </Pressable>
  );
}

/* ---------- chat menu (PDF p20) ---------- */

export function ChatMenu({ chat, onRename, onFiles }: { chat: Chat; onRename: () => void; onFiles: () => void }) {
  const ok = useMotionOK();
  const [open, setOpen] = useState(false);
  const togglePin = useLeo((s) => s.togglePin);
  const remove = useLeo((s) => s.remove);
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) setConfirmDelete(false);
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const items = [
    { id: "pin", label: chat.pinned ? "Unpin chat" : "Pin chat", icon: chat.pinned ? PinOff : Pin, run: () => (togglePin(chat.id), toast.info(chat.pinned ? "Chat unpinned" : "Chat pinned")) },
    { id: "rename", label: "Rename chat", icon: Pencil, run: onRename },
    { id: "share", label: "Share chat as PDF", icon: Share, run: async () => toast.info((await shareChatPdf(chat)) === "shared" ? "Chat shared" : "PDF downloaded") },
    { id: "files", label: "View files", icon: FolderOpen, run: onFiles },
    {
      id: "copy",
      label: "Copy session ID",
      icon: Copy,
      run: async () => {
        try {
          await navigator.clipboard.writeText(chat.id);
        } catch {
          /* blocked */
        }
        toast.info("Session ID copied");
      },
    },
  ];

  return (
    <div className="leo-menu-anchor">
      <Pressable className={`leo-icon-btn leo-more ${open ? "is-open" : ""}`} aria-label="Chat options" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="14" cy="14" r="11.5" />
          <circle cx="9" cy="14" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="14" cy="14" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="19" cy="14" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      </Pressable>
      <AnimatePresence>
        {open && (
          <>
            <motion.button type="button" className="leo-menu-scrim" aria-label="Close menu" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.div
              className="leo-popover"
              role="menu"
              initial={ok ? { opacity: 0, scale: 0.7, y: -8 } : { opacity: 0 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={ok ? { opacity: 0, scale: 0.85, y: -6 } : { opacity: 0 }}
              transition={spring.pop}
              style={{ transformOrigin: "calc(100% - 22px) 0" }}
            >
              {items.map((it, i) => (
                <motion.button
                  key={it.id}
                  type="button"
                  role="menuitem"
                  className="leo-pop-item"
                  initial={ok ? { opacity: 0, y: -4 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.03 + i * 0.03 }}
                  onClick={() => {
                    setOpen(false);
                    void it.run();
                  }}
                >
                  <it.icon size={22} strokeWidth={1.5} aria-hidden />
                  {it.label}
                </motion.button>
              ))}
              <motion.button
                type="button"
                role="menuitem"
                className={`leo-pop-item is-danger ${confirmDelete ? "is-confirm" : ""}`}
                initial={ok ? { opacity: 0, y: -4 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.03 + items.length * 0.03 }}
                onClick={() => {
                  if (!confirmDelete) {
                    haptic(14);
                    setConfirmDelete(true);
                    return;
                  }
                  setOpen(false);
                  remove(chat.id);
                  toast.info("Chat deleted");
                  navigate("/leo", { replace: true });
                }}
              >
                <Trash2 size={22} strokeWidth={1.5} aria-hidden />
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={String(confirmDelete)} initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }} transition={{ duration: 0.14 }}>
                    {confirmDelete ? "Tap again to delete" : "Delete chat"}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- drawer (PDF p2–3) ---------- */

export const NAV = [
  { to: "/leo", label: "New chat", icon: Plus, match: (p: string) => p === "/leo" || p === "/leo/" },
  { to: "/leo/connectors", label: "Connectors", icon: Cable },
  { to: "/leo/skills", label: "Skills", icon: Layers },
  { to: "/leo/agents", label: "Agents", icon: Bot },
  { to: "/leo/scheduled", label: "Scheduled tasks", icon: History },
  { to: "/leo/knowledge", label: "Knowledge base", icon: LibraryBig },
  { to: "/leo/apis", label: "Custom APIs", icon: KeyRound },
] as const;

const APPS = [
  { to: "/chats", label: "Chats", icon: MessageCircle },
  { to: "/docks", label: "Docks", icon: Users },
  { to: "/home", label: "Workspace", icon: SquarePen },
  { to: "/meetings", label: "Meetings", icon: Video },
];

function RunningArc() {
  return (
    <motion.svg width="14" height="14" viewBox="0 0 14 14" aria-label="Running" animate={{ rotate: 360 }} transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}>
      <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.6" />
      <path d="M7 2a5 5 0 0 1 5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </motion.svg>
  );
}

export function DrawerBody({ onNavigate, showBack }: { onNavigate: () => void; showBack: boolean }) {
  const ok = useMotionOK();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const chats = useLeo((s) => s.chats);
  const agents = useLeo((s) => s.agents);
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searching) searchRef.current?.focus();
  }, [searching]);

  const go = (to: string) => {
    navigate(to);
    onNavigate();
  };

  const recentAgentIds = [...new Set(sortChats(chats).map((c) => c.agentId).filter(Boolean))] as string[];
  const recentAgents = (recentAgentIds.length ? recentAgentIds.map((id) => agents.find((a) => a.id === id)).filter(Boolean) : agents.slice(0, 1)).slice(0, 3);
  const list = sortChats(chats).filter((c) => !q || c.title.toLowerCase().includes(q.toLowerCase()));
  const activeChat = pathname.match(/^\/leo\/c\/([^/]+)/)?.[1];

  const v = {
    hidden: {},
    show: { transition: { staggerChildren: 0.028, delayChildren: 0.06 } },
  };
  const it = ok ? { hidden: { opacity: 0, x: -14 }, show: { opacity: 1, x: 0, transition: { duration: 0.3, ease: ease.out } } } : { hidden: { opacity: 1 }, show: { opacity: 1 } };

  return (
    <motion.div className="leo-drawer-body" variants={v} initial="hidden" animate="show">
      {showBack && (
        <motion.div variants={it}>
          <button type="button" className="leo-back" onClick={onNavigate}>
            <ChevronLeft size={24} strokeWidth={1.6} aria-hidden />
            Back
          </button>
        </motion.div>
      )}

      <motion.button variants={it} type="button" className="leo-org" onClick={() => go("/chats")}>
        <span className="leo-org-logo">
          <Rosette size={34} />
        </span>
        <span className="leo-org-text">
          <span className="leo-org-name">
            Mercury <ChevronRight size={16} aria-hidden />
          </span>
          <span className="leo-org-sub">Your workspace</span>
        </span>
      </motion.button>

      <div className="leo-drawer-scroll">
        <motion.div variants={it} className="leo-brand">
          <h2>leo</h2>
          <p>Agentic chat &amp; knowledge</p>
        </motion.div>

        <nav aria-label="leo">
          <ul className="leo-nav">
            {NAV.map((n) => {
              const active = "match" in n ? n.match(pathname) : pathname.startsWith(n.to);
              return (
                <motion.li key={n.to} variants={it}>
                  <button type="button" className={`leo-nav-item ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined} onClick={() => go(n.to)}>
                    {active && <motion.span layoutId="leo-nav-pill" className="leo-nav-pill" transition={spring.pop} aria-hidden />}
                    <n.icon size={22} strokeWidth={1.5} aria-hidden />
                    <span>{n.label}</span>
                  </button>
                </motion.li>
              );
            })}
          </ul>
        </nav>

        {recentAgents.length > 0 && (
          <motion.section variants={it} className="leo-recent">
            <h3>Recent agents</h3>
            <ul>
              {recentAgents.map((a) => (
                <li key={a!.id}>
                  <button type="button" className="leo-recent-item" onClick={() => go(`/leo/agents/${a!.id}`)}>
                    <span className="leo-recent-av">
                      <PixelAvatar seed={a!.id} hue={a!.hue} size={26} />
                    </span>
                    {a!.name}
                  </button>
                </li>
              ))}
            </ul>
          </motion.section>
        )}

        <motion.section variants={it} className="leo-recent">
          <div className="leo-recent-head">
            <h3>Recent chats</h3>
            <button type="button" className="leo-mini-btn" aria-label={searching ? "Close search" : "Search chats"} onClick={() => (setSearching((s) => !s), setQ(""))}>
              {searching ? <X size={16} aria-hidden /> : <Search size={16} aria-hidden />}
            </button>
          </div>
          <AnimatePresence initial={false}>
            {searching && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="leo-recent-search-wrap">
                <input ref={searchRef} className="leo-recent-search" placeholder="Search chats" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search chats" />
              </motion.div>
            )}
          </AnimatePresence>
          {list.length === 0 ? (
            <p className="leo-recent-empty">{q ? "No chats match." : "Your chats with leo show up here."}</p>
          ) : (
            <ul>
              <AnimatePresence initial={false}>
                {list.map((c) => (
                  <motion.li key={c.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }}>
                    <button type="button" className={`leo-recent-item is-chat ${activeChat === c.id ? "is-active" : ""}`} onClick={() => go(`/leo/c/${c.id}`)}>
                      <span className="leo-recent-title">{c.title}</span>
                      {c.pinned && <Pin size={13} aria-label="Pinned" className="leo-recent-pin" />}
                      {isRunning(c.id) && <RunningArc />}
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </motion.section>
      </div>

      <motion.nav variants={it} className="leo-apps" aria-label="Mercury apps">
        {APPS.map((a) => (
          <button key={a.to} type="button" className="leo-app" aria-label={a.label} title={a.label} onClick={() => go(a.to)}>
            <a.icon size={22} strokeWidth={1.7} aria-hidden />
          </button>
        ))}
        <span className="leo-app is-active" aria-label="leo" title="leo">
          <Rosette size={24} />
        </span>
      </motion.nav>
    </motion.div>
  );
}

/** Mobile drawer: slides over from the left while the page eases back. */
export function Drawer() {
  const ok = useMotionOK();
  const open = useLeoUI((s) => s.drawer);
  const setDrawer = useLeoUI((s) => s.setDrawer);
  const { pathname } = useLocation();

  useEffect(() => setDrawer(false), [pathname, setDrawer]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, setDrawer]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button type="button" aria-label="Close menu" className="leo-drawer-scrim" onClick={() => setDrawer(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
          <motion.aside
            className="leo-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="leo menu"
            initial={ok ? { x: "-100%" } : { opacity: 0 }}
            animate={ok ? { x: 0 } : { opacity: 1 }}
            exit={ok ? { x: "-100%" } : { opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            drag={ok ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0.5, right: 0 }}
            onDragEnd={(_, info) => (info.offset.x < -90 || info.velocity.x < -500) && setDrawer(false)}
          >
            <DrawerBody showBack onNavigate={() => setDrawer(false)} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/** Generic bottom sheet used by rename, files, new agent and library forms. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ok = useMotionOK();
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button type="button" aria-label="Close" className="leo-sheet-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.section
            className="leo-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={ok ? { y: "100%" } : { opacity: 0 }}
            animate={ok ? { y: 0 } : { opacity: 1 }}
            exit={ok ? { y: "100%" } : { opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 36 }}
            drag={ok ? "y" : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.6 }}
            onDragEnd={(_, info) => (info.offset.y > 110 || info.velocity.y > 600) && onClose()}
          >
            <span className="leo-sheet-grip" aria-hidden />
            <header className="leo-sheet-head">
              <h2>{title}</h2>
              <Pressable className="leo-icon-btn" aria-label="Close" onClick={onClose}>
                <X size={22} strokeWidth={1.6} aria-hidden />
              </Pressable>
            </header>
            {children}
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}
