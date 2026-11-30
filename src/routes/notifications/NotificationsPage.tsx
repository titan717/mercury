import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { Check, CornerUpLeft, SendHorizontal, Trash2 } from "lucide-react";
import type { NotificationItem } from "@shared";
import { Avatar, Button, EmptyState, IconButton, MascotFace, Skeleton, Tabs } from "../../ui";
import { PageHeader } from "../PageHeader";
import { useNotifications } from "../../stores/notifications";
import { useChat } from "../../stores/chat";
import { useSettings } from "../../stores/settings";
import { toast } from "../../stores/toast";
import { haptic } from "../../lib/haptics";
import { dur, ease, rise, stagger, useMotionOK } from "../../lib/motion";
import { NOTIF_TABS, canReply, groupNotifications, isQuiet, matchesTab, notifHref, notifTime, type NotifTab } from "../../lib/notifications";
import "./notifications.css";

/** Swipe past this many px to fire the row action (right = read, left = delete). */
export const ROW_SWIPE_PX = 72;
const ICON = { size: 17, strokeWidth: 1.75 } as const;

const EMPTY: Record<NotifTab, { title: string; body: string }> = {
  all: { title: "All quiet", body: "Mentions, calls and Dock activity land here." },
  mentions: { title: "No mentions", body: "When someone @mentions you, it shows up here." },
  calls: { title: "No calls", body: "Missed and recent calls show up here." },
  docks: { title: "Nothing from Docks", body: "Invites and replies from your Docks show up here." },
};

const coarse = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

export function NotificationsPage() {
  const s = useNotifications();
  const [tab, setTab] = useState<NotifTab>("all");
  const quietHours = useSettings((x) => x.quietHours);
  const nav = useNavigate();
  const ok = useMotionOK();

  useEffect(() => {
    void useNotifications.getState().load();
  }, []);

  const filtered = useMemo(() => s.items.filter((n) => matchesTab(n, tab)), [s.items, tab]);
  const groups = useMemo(() => groupNotifications(filtered), [filtered]);
  const unreadHere = filtered.some((n) => !n.read_at);
  const quietNow = isQuiet(new Date(), quietHours);
  const tabs = NOTIF_TABS.map((t) => ({ ...t, count: t.id === "mentions" ? s.mentions : undefined }));
  let index = 0;

  return (
    <div className="page notif-page">
      <PageHeader
        title="Notifications"
        subtitle={quietNow ? "Quiet hours. Only calls come through." : undefined}
        actions={
          unreadHere ? (
            <Button variant="ghost" size="sm" onClick={() => void s.markRead(tab === "all" ? undefined : filtered.filter((n) => !n.read_at).map((n) => n.id))}>
              Mark all read
            </Button>
          ) : null
        }
      />
      <div className="notif-tabs">
        <Tabs items={tabs} value={tab} onChange={setTab} variant="pill" />
      </div>

      {s.unavailable && <p className="notif-note">Notifications aren’t available on this server yet.</p>}
      {s.error && !s.items.length && (
        <p className="notif-note">
          Couldn’t load notifications.{" "}
          <button className="notif-link" onClick={() => void s.load()}>
            Try again
          </button>
        </p>
      )}

      {!s.loaded && s.loading ? (
        <NotifSkeleton />
      ) : !filtered.length ? (
        !s.error && <EmptyState title={EMPTY[tab].title} body={EMPTY[tab].body} mood={tab === "all" ? "sleep" : "idle"} />
      ) : (
        <div className="notif-list" key={tab}>
          {groups.map((g) => (
            <section key={g.label} className="notif-group" aria-label={g.label}>
              <h2 className="notif-group-label">{g.label}</h2>
              <ul role="list">
                <AnimatePresence initial={false}>
                  {g.items.map((n) => (
                    <motion.li
                      key={n.id}
                      layout={ok ? "position" : false}
                      {...rise(ok, 6)}
                      exit={ok ? { opacity: 0, x: -24 } : { opacity: 0 }}
                      transition={{ duration: dur.base, ease: ease.out, ...stagger(Math.min(index++, 12)) }}
                    >
                      <NotificationRow n={n} onOpen={(href) => nav(href)} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
          {s.hasMore && (
            <div className="notif-more">
              <Button variant="ghost" size="sm" disabled={s.loadingMore} onClick={() => void s.loadMore()}>
                {s.loadingMore ? "Loading" : "Show older"}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function NotifSkeleton() {
  return (
    <div className="notif-list" aria-busy="true" aria-label="Loading notifications" data-testid="notif-skeleton">
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className="notif-row notif-row-skel">
          <Skeleton w={40} h={40} r="var(--r-avatar)" />
          <Skeleton w={`${48 + ((i * 17) % 40)}%`} h={12} />
          <Skeleton w={32} h={10} />
        </div>
      ))}
    </div>
  );
}

export function NotificationRow({ n, onOpen }: { n: NotificationItem; onOpen: (href: string) => void }) {
  const markRead = useNotifications((s) => s.markRead);
  const remove = useNotifications((s) => s.remove);
  const clock24 = useSettings((s) => s.clock24);
  const ok = useMotionOK();
  const [replying, setReplying] = useState(false);
  const [touch] = useState(coarse);
  const x = useMotionValue(0);
  const readOpacity = useTransform(x, [0, ROW_SWIPE_PX], [0, 1]);
  const delOpacity = useTransform(x, [-ROW_SWIPE_PX, 0], [1, 0]);
  const unread = !n.read_at;
  const href = notifHref(n);
  const name = n.actor?.display_name ?? "Secrets";

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > ROW_SWIPE_PX && unread) {
      haptic();
      void markRead([n.id]);
    } else if (info.offset.x < -ROW_SWIPE_PX) {
      haptic(12);
      void remove(n.id);
    }
  };

  const open = () => {
    if (unread) void markRead([n.id]);
    if (href) onOpen(href);
  };

  return (
    <div className={`notif-swipe ${unread ? "is-unread" : ""} notif-k-${n.kind}`}>
      {touch && (
        <div className="notif-swipe-bg" aria-hidden>
          <motion.span className="notif-swipe-read" style={{ opacity: readOpacity }}>
            <Check {...ICON} /> Read
          </motion.span>
          <motion.span className="notif-swipe-del" style={{ opacity: delOpacity }}>
            Delete <Trash2 {...ICON} />
          </motion.span>
        </div>
      )}
      <motion.div
        className="notif-row"
        style={{ x }}
        drag={touch && ok ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.5}
        dragDirectionLock
        onDragEnd={onDragEnd}
        data-testid="notif-row"
      >
        <button className="notif-main" onClick={open} aria-label={`${n.title}. ${n.body}${unread ? ". Unread" : ""}`}>
          {n.actor ? (
            <Avatar name={name} src={n.actor.avatar_url} seed={n.actor.id} size={40} />
          ) : (
            <span className="notif-system">
              <MascotFace size={26} />
            </span>
          )}
          <span className="notif-line">
            <span className="notif-title">{n.title}</span>
            {n.body && <span className="notif-body"> {n.body}</span>}
          </span>
          <time className="notif-time" dateTime={n.created_at}>
            {notifTime(n.created_at, new Date(), clock24)}
          </time>
          <span className="notif-dot-slot" aria-hidden>
            {unread && <span className="notif-dot unread-dot" data-testid="unread-dot" />}
          </span>
        </button>
        <div className="notif-actions">
          {canReply(n) && (
            <IconButton label="Reply" size="sm" className="notif-act-reply" active={replying} onClick={() => setReplying((v) => !v)}>
              <CornerUpLeft {...ICON} />
            </IconButton>
          )}
          {unread && (
            <IconButton label="Mark read" size="sm" className="notif-act-hover" onClick={() => void markRead([n.id])}>
              <Check {...ICON} />
            </IconButton>
          )}
          <IconButton label="Delete" size="sm" className="notif-act-hover" onClick={() => void remove(n.id)}>
            <Trash2 {...ICON} />
          </IconButton>
        </div>
      </motion.div>
      <AnimatePresence initial={false}>
        {replying && n.conversation_id && (
          <InlineReply
            key="reply"
            to={name}
            conversationId={n.conversation_id}
            onDone={(sent) => {
              setReplying(false);
              if (sent && unread) void markRead([n.id]);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function InlineReply({ to, conversationId, onDone }: { to: string; conversationId: string; onDone: (sent: boolean) => void }) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const ok = useMotionOK();
  useEffect(() => ref.current?.focus(), []);
  const send = () => {
    const t = text.trim();
    if (!t) return;
    useChat.getState().send(conversationId, { kind: "text", text: t });
    haptic();
    toast.success("Reply sent");
    onDone(true);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    } else if (e.key === "Escape") onDone(false);
  };
  return (
    <motion.form
      className="notif-reply"
      initial={ok ? { opacity: 0, y: -4 } : { opacity: 0 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: dur.fast, ease: ease.out }}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <input
        ref={ref}
        className="notif-reply-input input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKey}
        placeholder={`Reply to ${to}`}
        aria-label={`Reply to ${to}`}
        maxLength={4000}
      />
      <IconButton label="Send reply" size="sm" variant="accent" type="submit" disabled={!text.trim()}>
        <SendHorizontal {...ICON} />
      </IconButton>
    </motion.form>
  );
}
