import { memo, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Reply, SmilePlus, Copy, Pencil, Trash2, Pin, RotateCw, X, ListTodo } from "lucide-react";
import type { Attachment, MessageBody, Reaction, User } from "@shared";
import { clock } from "../../lib/time";
import { AuthImage, Avatar, LikeBurst } from "../../ui";
import { dur, ease, spring, useMotionOK } from "../../lib/motion";
import { haptic } from "../../lib/haptics";
import { isEmojiOnly, RichText } from "./linkify";
import { ReactionPicker } from "./ReactionPicker";
import { TickRing } from "./TickRing";
import { createDoubleTap, swipeOffset } from "./msgActions";

/** Emoji used by double-tap like. */
export const LIKE_EMOJI = "❤️";
const LONG_PRESS_MS = 420;

export type MsgStatus = "queued" | "sending" | "failed" | "sent" | "read";

export interface DisplayMsg {
  key: string;
  id: string | null;
  client_msg_id: string;
  sender_id: string;
  created_at: string;
  body: MessageBody;
  reactions: Reaction[];
  status: MsgStatus;
  mine: boolean;
  edited: boolean;
  deleted: boolean;
  pinned: boolean;
  error?: string;
}

export interface BubbleProps {
  m: DisplayMsg;
  sender?: User;
  showName: boolean;
  showAvatar: boolean;
  groupStart: boolean;
  groupEnd: boolean;
  quoted?: { name: string; text: string } | null;
  myId: string;
  onReply: (m: DisplayMsg) => void;
  onReact: (m: DisplayMsg, emoji: string) => void;
  onOpenImage: (items: Attachment[], index: number) => void;
  onEdit: (m: DisplayMsg) => void;
  onDelete: (m: DisplayMsg) => void;
  onPin: (m: DisplayMsg) => void;
  onRetry: (m: DisplayMsg) => void;
  onDiscard: (m: DisplayMsg) => void;
  onJump: (id: string) => void;
  onMakeTask?: (m: DisplayMsg) => void;
  canModerate: boolean;
}

function Gallery({ items, onOpen }: { items: Attachment[]; onOpen: (i: number) => void }) {
  const images = items.filter((a) => a.mime.startsWith("image/"));
  const n = images.length;
  if (!n) return null;
  if (n === 1) {
    const a = images[0];
    const ratio = a.width && a.height ? Math.min(1.6, Math.max(0.6, a.height / a.width)) : 0.75;
    return (
      <button className="att-single" onClick={() => onOpen(0)} style={{ aspectRatio: `${1 / ratio}` }} aria-label="Open photo">
        <AuthImage path={a.url} alt={a.name ?? "Photo"} />
      </button>
    );
  }
  return (
    <div className={`att-grid att-grid-${Math.min(n, 4)}`}>
      {images.slice(0, 4).map((a, i) => (
        <button key={a.id} className="att-cell" onClick={() => onOpen(i)} aria-label={`Open photo ${i + 1}`}>
          <AuthImage path={a.url} alt="" />
          {i === 3 && n > 4 && <span className="att-more">+{n - 4}</span>}
        </button>
      ))}
    </div>
  );
}

export const Bubble = memo(function Bubble(p: BubbleProps) {
  const { m } = p;
  const ok = useMotionOK();
  const [picker, setPicker] = useState(false);
  const [dx, setDx] = useState(0);
  const [selected, setSelected] = useState(false);
  const [burst, setBurst] = useState(0);
  // Only bubbles that mount while still pending (just sent from the composer) play the lift.
  const [fresh] = useState(() => m.mine && !m.id);
  const rowRef = useRef<HTMLDivElement>(null);
  const dbl = useRef(createDoubleTap());
  const press = useRef<number | null>(null);
  useEffect(() => {
    if (!selected) return;
    const off = (e: Event) => {
      if (!rowRef.current?.contains(e.target as Node)) {
        setSelected(false);
        setPicker(false);
      }
    };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [selected]);
  useEffect(() => () => void (press.current && clearTimeout(press.current)), []);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const text = m.body.text ?? "";
  const atts = m.body.attachments ?? [];
  const bigEmoji = !atts.length && !p.quoted && isEmojiOnly(text);
  const confirmed = !!m.id;
  const mineReacts = m.reactions.filter((r) => r.user_ids.includes(p.myId)).map((r) => r.emoji);

  const react = (emoji: string) => {
    if (!mineReacts.includes(emoji)) setBurst((b) => b + 1);
    p.onReact(m, emoji);
  };
  const openMenu = () => {
    haptic(12);
    setSelected(true);
    setPicker(true);
  };
  const cancelPress = () => {
    if (press.current) clearTimeout(press.current);
    press.current = null;
  };

  // Touch: swipe-to-reply + long-press menu.
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch" || !confirmed || m.deleted) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    cancelPress();
    press.current = window.setTimeout(() => {
      press.current = null;
      start.current = null;
      setDx(0);
      openMenu();
    }, LONG_PRESS_MS);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const ddx = e.clientX - s.x;
    const ddy = e.clientY - s.y;
    if (Math.hypot(ddx, ddy) > 10) cancelPress();
    if (Math.abs(ddy) > 30 && Math.abs(ddx) < 20) {
      start.current = null;
      setDx(0);
      return;
    }
    const next = swipeOffset(ddx);
    if (next > 56 && dx <= 56) haptic();
    setDx(next);
  };
  const onPointerUp = () => {
    cancelPress();
    if (dx > 56) p.onReply(m);
    start.current = null;
    setDx(0);
  };
  // Double-tap (or double-click) the bubble to like.
  const onBubbleClick = (e: React.MouseEvent) => {
    if (!confirmed || m.deleted) return;
    if ((e.target as HTMLElement).closest("a,button")) return;
    if (dbl.current(e.timeStamp, e.clientX, e.clientY) && !mineReacts.includes(LIKE_EMOJI)) {
      haptic(10);
      react(LIKE_EMOJI);
    }
  };

  const copy = () => navigator.clipboard?.writeText(text).catch(() => {});
  const ic = { size: 16, strokeWidth: 1.75 } as const;

  return (
    <div
      ref={rowRef}
      className={`msg-row ${m.mine ? "is-mine" : ""} ${p.groupStart ? "g-start" : ""} ${p.groupEnd ? "g-end" : ""} ${picker ? "has-picker" : ""} ${selected ? "is-selected" : ""}`}
      data-mid={m.id ?? undefined}
      onMouseLeave={() => !selected && setPicker(false)}
      onContextMenu={(e) => {
        if (!confirmed || m.deleted) return;
        if ((e.target as HTMLElement).closest("a")) return;
        e.preventDefault();
        if (!selected) openMenu();
      }}
    >
      {!m.mine && <div className="msg-avatar">{p.showAvatar && <Avatar name={p.sender?.display_name ?? "?"} src={p.sender?.avatar_url} seed={m.sender_id} size={30} />}</div>}
      <div
        className="msg-stack"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={dx ? { transform: `translateX(${dx}px)`, transition: "none" } : undefined}
      >
        {dx > 0 && (
          <span className={`swipe-reply ${dx > 56 ? "is-armed" : ""}`} style={{ opacity: Math.min(1, dx / 56), transform: `translateY(-50%) scale(${0.6 + Math.min(1, dx / 56) * 0.4})` }}>
            <Reply size={16} strokeWidth={1.75} />
          </span>
        )}
        {p.showName && !m.mine && <div className="msg-name">{p.sender?.display_name ?? "Someone"}</div>}
        <motion.div
          className={`bubble ${m.mine ? "bubble-out" : "bubble-in"} ${bigEmoji ? "bubble-emoji" : ""} ${atts.length && !text ? "bubble-media" : ""} ${m.deleted ? "bubble-deleted" : ""} ${m.status === "failed" ? "is-failed" : ""} ${fresh ? "is-fresh" : ""}`}
          onClick={onBubbleClick}
          initial={fresh ? (ok ? { opacity: 0, y: 28, scaleX: 0.92, scaleY: 0.92 } : { opacity: 0 }) : false}
          animate={{ opacity: 1, y: 0, scaleX: fresh && ok ? [0.92, 1.05, 0.99, 1] : 1, scaleY: fresh && ok ? [0.92, 0.94, 1.01, 1] : 1 }}
          transition={
            ok
              ? { y: spring.pop, opacity: { duration: dur.fast, ease: ease.out }, scaleX: { duration: 0.42, times: [0, 0.45, 0.75, 1], ease: ease.out }, scaleY: { duration: 0.42, times: [0, 0.45, 0.75, 1], ease: ease.out } }
              : { duration: dur.fast }
          }
        >
          {m.pinned && (
            <span className="msg-pinned">
              <Pin size={11} strokeWidth={1.75} /> Pinned
            </span>
          )}
          {p.quoted && (
            <button className="quote" onClick={() => m.body.reply_to && p.onJump(m.body.reply_to)}>
              <span className="quote-name">{p.quoted.name}</span>
              <span className="quote-text truncate">{p.quoted.text}</span>
            </button>
          )}
          {m.deleted ? (
            <span className="deleted-text">This message was deleted</span>
          ) : (
            <>
              {atts.length > 0 && <Gallery items={atts} onOpen={(i) => p.onOpenImage(atts.filter((a) => a.mime.startsWith("image/")), i)} />}
              {text && (
                <div className="msg-text">
                  <RichText text={text} />
                  <span className="meta-spacer" aria-hidden />
                </div>
              )}
            </>
          )}
          <span className={`meta ${atts.length && !text ? "meta-overlay" : ""}`}>
            {m.edited && !m.deleted && <span>edited</span>}
            <time dateTime={m.created_at}>{clock(m.created_at)}</time>
            {m.mine && !m.deleted && <TickRing status={m.status} />}
          </span>
          <LikeBurst fire={burst} count={8} radius={34} />
        </motion.div>
        {m.status === "failed" && (
          <div className="msg-failed">
            <span>{m.error ?? "Not sent"}</span>
            <button onClick={() => p.onRetry(m)}>
              <RotateCw size={12} strokeWidth={1.75} /> Retry
            </button>
            <button onClick={() => p.onDiscard(m)}>
              <X size={12} strokeWidth={1.75} /> Discard
            </button>
          </div>
        )}
        {m.reactions.length > 0 && (
          <div className="reactions">
            {m.reactions.map((r) => (
              <motion.button
                key={r.emoji}
                layout={ok ? "position" : false}
                initial={ok ? { scale: 0.4, opacity: 0 } : { opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={ok ? spring.pop : { duration: dur.fast }}
                className={`reaction ${r.user_ids.includes(p.myId) ? "is-mine" : ""}`}
                onClick={() => react(r.emoji)}
                aria-label={`${r.emoji} ${r.user_ids.length}`}
              >
                <span>{r.emoji}</span>
                {r.user_ids.length > 1 && <span className="reaction-n">{r.user_ids.length}</span>}
              </motion.button>
            ))}
          </div>
        )}
      </div>
      {confirmed && !m.deleted && (
        <div className="msg-actions" role="toolbar" aria-label="Message actions">
          <button aria-label="React" title="React" onClick={() => setPicker(!picker)}>
            <SmilePlus {...ic} />
          </button>
          <button aria-label="Reply" title="Reply" onClick={() => p.onReply(m)}>
            <Reply {...ic} />
          </button>
          {p.onMakeTask && (
            <button
              aria-label="Make task"
              title="Make task"
              onClick={() => {
                p.onMakeTask?.(m);
                setSelected(false);
                setPicker(false);
              }}
            >
              <ListTodo {...ic} />
            </button>
          )}
          {text && (
            <button aria-label="Copy" title="Copy text" onClick={copy}>
              <Copy {...ic} size={15} />
            </button>
          )}
          <button aria-label={m.pinned ? "Unpin" : "Pin"} title={m.pinned ? "Unpin" : "Pin"} onClick={() => p.onPin(m)}>
            <Pin {...ic} size={15} />
          </button>
          {m.mine && text && (
            <button aria-label="Edit" title="Edit" onClick={() => p.onEdit(m)}>
              <Pencil {...ic} size={15} />
            </button>
          )}
          {(m.mine || p.canModerate) && (
            <button aria-label="Delete" title="Delete" className="is-danger" onClick={() => p.onDelete(m)}>
              <Trash2 {...ic} size={15} />
            </button>
          )}
          {picker && (
            <ReactionPicker
              mine={mineReacts}
              onPick={(e) => {
                react(e);
                setPicker(false);
                setSelected(false);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
});
