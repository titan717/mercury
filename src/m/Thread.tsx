import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Attachment, MessageView, User } from "@shared";
import { openBody } from "@shared";
import { useChat } from "../stores/chat";
import { useSession } from "../stores/session";
import { useDocks } from "../stores/docks";
import { useFriends } from "../stores/friends";
import { toast } from "../stores/toast";
import { Avatar, Dialog, Btn, Ib, clock, dayLabel } from "./kit";
import { ProfilePeek } from "./ProfilePeek";
import { Px } from "./px";
import { E2EBar } from "./E2EStatus";
import { RichMessage, isEmojiOnly, mentionsMe } from "./chat/rich";
import { AttachmentGrid } from "./chat/Media";
import { MessageSheet, QUICK, useMessageGestures, type SheetAction } from "./chat/Actions";
import { Composer } from "./chat/Composer";

const GROUP_MS = 5 * 60_000;
const EMPTY: MessageView[] = [];
const NO_USERS: User[] = [];

type Item =
  | { kind: "msg"; m: MessageView; state?: "pending" | "failed"; error?: string }
  | { kind: "day"; label: string; key: string }
  | { kind: "unread"; key: string };

const fullTime = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

export function Thread({
  conversationId,
  intro,
  readOnly,
  placeholder,
}: {
  conversationId: string;
  intro: React.ReactNode;
  readOnly?: string | null;
  placeholder: string;
}) {
  const uid = useSession((s) => s.user?.id ?? "");
  const me = useSession((s) => s.user);
  const list = useChat((s) => s.messages[conversationId] ?? EMPTY);
  const allPending = useChat((s) => s.pending);
  const hasMore = useChat((s) => s.hasMore[conversationId]);
  const loadingOlder = useChat((s) => s.loadingOlder[conversationId]);
  const users = useChat((s) => s.users);
  const conv = useChat((s) => s.conversations[conversationId]);
  const typingMap = useChat((s) => s.typing[conversationId]);
  const reads = useChat((s) => s.reads[conversationId]);
  const loaded = useChat((s) => conversationId in s.messages);
  const dockMembers = useDocks((s) => (conv?.dock_id ? s.members[conv.dock_id] : undefined));
  const friends = useFriends((s) => s.friends);
  const { loadMessages, loadOlder, setActive, send, retry, discard, react, remove, pin, edit } = useChat.getState();

  const [replyTo, setReplyTo] = useState<MessageView | null>(null);
  const [editing, setEditing] = useState<MessageView | null>(null);
  const [sheet, setSheet] = useState<{ m: MessageView; at: { x: number; y: number; touch: boolean } } | null>(null);
  const [confirmDel, setConfirmDel] = useState<MessageView | null>(null);
  const [inject, setInject] = useState<{ text: string; n: number } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [hearts, setHearts] = useState<Record<string, number>>({});
  const [away, setAway] = useState(false);
  const [fresh, setFresh] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const prevHeight = useRef(0);
  const prevCount = useRef(0);
  const unreadAt = useRef<{ conv: string; n: number; id: string | null } | null>(null);

  useEffect(() => {
    void loadMessages(conversationId);
    setActive(conversationId);
    setReplyTo(null);
    setEditing(null);
    setSheet(null);
    setFresh(0);
    setAway(false);
    atBottom.current = true;
    prevCount.current = 0;
    unreadAt.current = { conv: conversationId, n: useChat.getState().conversations[conversationId]?.unread_count ?? 0, id: null };
    if (conv?.dock_id && !useDocks.getState().members[conv.dock_id]) void useDocks.getState().loadMembers(conv.dock_id).catch(() => {});
    return () => setActive(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, loadMessages, setActive]);

  const userOf = useCallback(
    (id: string): User | undefined => users[id] ?? conv?.members.find((m) => m.id === id) ?? (id === uid ? (me ?? undefined) : undefined),
    [users, conv, uid, me],
  );
  const byId = useMemo(() => new Map(list.map((m) => [m.id, m])), [list]);

  // People you can @mention here: members, Dock members, people who spoke, then friends.
  const members = useMemo<User[]>(() => {
    const seen = new Map<string, User>();
    const add = (u?: User) => u && u.id !== uid && !seen.has(u.id) && seen.set(u.id, u);
    conv?.members.forEach(add);
    dockMembers?.forEach((d) => add(d.user));
    list.forEach((m) => add(users[m.sender_id]));
    if (conv?.kind !== "dm") friends.forEach(add);
    return [...seen.values()].filter((u) => u?.username);
  }, [conv, dockMembers, list, users, friends, uid]);
  const mentionable = useMemo(() => (me ? [...members, me] : members), [members, me]);

  // First unread message, captured once when the thread opens.
  if (unreadAt.current && unreadAt.current.conv === conversationId && unreadAt.current.id === null && loaded && list.length) {
    const n = unreadAt.current.n;
    const others = list.filter((m) => m.sender_id !== uid);
    unreadAt.current.id = n > 0 && n <= list.length ? (others[others.length - n]?.id ?? "") : "";
  }
  const unreadId = unreadAt.current?.id || null;

  const items = useMemo<Item[]>(() => {
    const pend = Object.values(allPending)
      .filter((p) => p.conversation_id === conversationId)
      .map(
        (p) =>
          ({
            id: `p:${p.client_msg_id}`,
            conversation_id: conversationId,
            sender_id: uid,
            device_id: "",
            ciphertext: p.ciphertext,
            nonce: p.nonce,
            created_at: p.created_at,
            client_msg_id: p.client_msg_id,
            reactions: [],
            _state: p.status === "failed" ? "failed" : "pending",
            _error: p.error,
          }) as MessageView & { _state: "pending" | "failed"; _error?: string },
      );
    const out: Item[] = [];
    let lastDay = "";
    for (const m of [...list, ...pend]) {
      const d = new Date(m.created_at).toDateString();
      if (d !== lastDay) {
        out.push({ kind: "day", label: dayLabel(m.created_at), key: `d:${d}` });
        lastDay = d;
      }
      if (unreadId && m.id === unreadId) out.push({ kind: "unread", key: "unread" });
      const x = m as MessageView & { _state?: "pending" | "failed"; _error?: string };
      out.push({ kind: "msg", m, state: x._state, error: x._error });
    }
    return out;
  }, [list, allPending, conversationId, uid, unreadId]);

  // Pin to the newest message unless the reader scrolled up; count what arrives meanwhile.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const grew = items.length - prevCount.current;
    if (prevHeight.current && el.scrollTop < 40 && el.scrollHeight > prevHeight.current && !atBottom.current) {
      el.scrollTop += el.scrollHeight - prevHeight.current;
    } else if (atBottom.current) {
      if (prevCount.current === 0 && unreadId) {
        document.getElementById("unread-line")?.scrollIntoView({ block: "center" });
        atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        setAway(!atBottom.current);
      } else el.scrollTop = el.scrollHeight;
    } else if (grew > 0 && prevCount.current > 0) {
      const last = list[list.length - 1];
      if (last && last.sender_id !== uid) setFresh((f) => f + 1);
    }
    prevHeight.current = el.scrollHeight;
    prevCount.current = items.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 320);
    if (atBottom.current) setFresh(0);
    if (el.scrollTop < 120 && hasMore && !loadingOlder) {
      prevHeight.current = el.scrollHeight;
      void loadOlder(conversationId);
    }
  };
  const toBottom = () => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setFresh(0);
  };
  const jumpTo = (id: string) => {
    const el = document.getElementById(`m-${id}`);
    if (!el) return toast.error("That message is further back. Scroll up to load it.");
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    setFlash(id);
    setTimeout(() => setFlash((f) => (f === id ? null : f)), 1600);
  };

  const seenId = useMemo(() => {
    if (!reads) return null;
    const others = Object.entries(reads).filter(([u]) => u !== uid);
    if (!others.length) return null;
    const latestRead = others.map(([, at]) => at).sort().pop()!;
    const mine = list.filter((m) => m.sender_id === uid && m.created_at <= latestRead);
    return mine[mine.length - 1]?.id ?? null;
  }, [reads, list, uid]);

  const typers = Object.entries(typingMap ?? {})
    .filter(([u, at]) => u !== uid && Date.now() - at < 6000)
    .map(([u]) => userOf(u)?.display_name.split(" ")[0] ?? "Someone");

  const submit = (text: string, attachments: Attachment[]) => {
    const t = text.trim();
    if (!t && !attachments.length) return false;
    if (editing) {
      if (!t) return false;
      void edit(editing.id, { ...openBody(editing), text: t });
      setEditing(null);
      return true;
    }
    send(conversationId, { text: t || undefined, reply_to: replyTo?.id ?? null, ...(attachments.length ? { attachments } : {}) });
    setReplyTo(null);
    atBottom.current = true;
    setFresh(0);
    return true;
  };

  const heart = (m: MessageView) => {
    const has = m.reactions.find((r) => r.emoji === "❤️")?.user_ids.includes(uid);
    if (!has) void react(m.id, "❤️");
    setHearts((h) => ({ ...h, [m.id]: Date.now() }));
  };
  const startReply = (m: MessageView) => {
    if (readOnly) return;
    setEditing(null);
    setReplyTo(m);
  };

  const actionsFor = (m: MessageView): SheetAction[] => {
    const b = openBody(m);
    const mine = m.sender_id === uid;
    const sender = userOf(m.sender_id);
    const a: SheetAction[] = [];
    if (!readOnly) a.push({ icon: "reply", label: "Reply", hint: "swipe →", run: () => startReply(m) });
    if (b.text) a.push({ icon: "copy", label: "Copy text", run: () => (void navigator.clipboard?.writeText(b.text ?? ""), toast.success("Copied")) });
    if (sender && !mine && !readOnly) a.push({ icon: "user", label: `Mention @${sender.username}`, run: () => setInject({ text: `@${sender.username} `, n: Date.now() }) });
    if (sender) a.push({ icon: "copy", label: `Copy @${sender.username}`, run: () => (void navigator.clipboard?.writeText(`@${sender.username}`), toast.success(`Copied @${sender.username}`)) });
    a.push({
      icon: "link",
      label: "Copy message link",
      run: () => (void navigator.clipboard?.writeText(`${location.origin}${location.pathname}#m-${m.id}`), toast.success("Link copied")),
    });
    if (b.text && !readOnly) a.push({ icon: "repost", label: "Quote", run: () => setInject({ text: `> ${b.text!.split("\n").join("\n> ")}\n`, n: Date.now() }) });
    a.push({ icon: "pin", label: m.pinned ? "Unpin" : "Pin", run: () => void pin(m.id, !m.pinned) });
    if (mine && b.text !== undefined) a.push({ icon: "compose", label: "Edit", hint: "↑", run: () => (setReplyTo(null), setEditing(m)) });
    if (mine) a.push({ icon: "trash", label: "Delete", tone: "bad", run: () => setConfirmDel(m) });
    return a;
  };

  // Deep links like #m-<id> scroll to the message once it is loaded.
  useEffect(() => {
    const h = location.hash.match(/^#m-(.+)$/);
    if (h && byId.has(h[1])) setTimeout(() => jumpTo(h[1]), 120);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  let prev: MessageView | null = null;

  return (
    <>
      <div className="thread-wrap">
        <div ref={scroller} className="thread" onScroll={onScroll} aria-label="Messages" role="log">
          {!hasMore && loaded && <div className="thread-intro">{intro}</div>}
          {loadingOlder && (
            <div className="m-faint m-mono" style={{ textAlign: "center", padding: 8 }}>
              loading earlier messages
            </div>
          )}
          {!loaded && (
            <div style={{ padding: "24px", display: "grid", gap: 14 }} aria-hidden>
              {[60, 42, 70].map((w, i) => (
                <div key={i} style={{ display: "flex", gap: 12 }}>
                  <span className="av" style={{ width: 36, height: 36 }} />
                  <div style={{ flex: 1, display: "grid", gap: 8, paddingTop: 4 }}>
                    <span className="skel" style={{ width: 90 }} />
                    <span className="skel" style={{ width: `${w}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {items.map((it) => {
            if (it.kind === "day") {
              prev = null;
              return (
                <div key={it.key} className="day">
                  {it.label}
                </div>
              );
            }
            if (it.kind === "unread") {
              prev = null;
              return (
                <div key={it.key} id="unread-line" className="unread-line" role="separator">
                  <span>New messages</span>
                </div>
              );
            }
            const m = it.m;
            const body = openBody(m);
            const sender = userOf(m.sender_id);
            const first =
              !prev || prev.sender_id !== m.sender_id || new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() > GROUP_MS || !!body.reply_to;
            prev = m;
            const mine = m.sender_id === uid;
            return (
              <Fragment key={m.id}>
                <Row
                  m={m}
                  body={body}
                  first={first}
                  mine={mine}
                  sender={sender}
                  state={it.state}
                  error={it.error}
                  uid={uid}
                  myUsername={me?.username}
                  quoted={body.reply_to ? byId.get(body.reply_to) : undefined}
                  quotedName={body.reply_to && byId.get(body.reply_to) ? (userOf(byId.get(body.reply_to)!.sender_id)?.display_name.split(" ")[0] ?? "Someone") : ""}
                  mentionable={mentionable}
                  seen={seenId === m.id}
                  flash={flash === m.id}
                  heartAt={hearts[m.id]}
                  readOnly={!!readOnly}
                  menuOpen={sheet?.m.id === m.id}
                  onReact={(e) => void react(m.id, e)}
                  onReply={() => startReply(m)}
                  onHeart={() => heart(m)}
                  onMenu={(at) => setSheet({ m, at })}
                  onJump={jumpTo}
                  onRetry={() => retry(m.client_msg_id)}
                  onDiscard={() => discard(m.client_msg_id)}
                  reactorName={(id) => (id === uid ? "You" : (userOf(id)?.display_name ?? "Someone"))}
                />
              </Fragment>
            );
          })}
        </div>
        <AnimatePresence>
          {(away || fresh > 0) && (
            <motion.button
              type="button"
              className="jump"
              data-fresh={fresh > 0}
              onClick={toBottom}
              initial={{ opacity: 0, y: 12, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 520, damping: 30 }}
              aria-label={fresh ? `${fresh} new message${fresh > 1 ? "s" : ""}, jump to latest` : "Jump to latest"}
            >
              {fresh > 0 ? `${fresh} new` : "Latest"}
              <Px name="up" size={11} className="jump-ic" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <div className="m-typing" aria-live="polite">
        {typers.length > 0 && (
          <>
            <i>
              <b />
              <b />
              <b />
            </i>
            {typers.length === 1 ? `${typers[0]} is typing` : `${typers.slice(0, 2).join(" and ")} are typing`}
          </>
        )}
      </div>
      {readOnly ? (
        <div className="m-composer">
          <div className="readonly-note">{readOnly}</div>
        </div>
      ) : (
        <>
          <E2EBar conv={conv} />
          <Composer
            key={conversationId}
            conversationId={conversationId}
            placeholder={placeholder}
            members={members.length ? members : NO_USERS}
            inject={inject}
            replyTo={replyTo ? { name: userOf(replyTo.sender_id)?.display_name ?? "Someone", text: openBody(replyTo).text ?? "" } : null}
            editing={editing ? (openBody(editing).text ?? "") : null}
            onCancel={() => (setReplyTo(null), setEditing(null))}
            onSubmit={submit}
            onEditLast={() => {
              const last = [...list].reverse().find((m) => m.sender_id === uid && !m.deleted);
              if (last) setEditing(last);
            }}
          />
        </>
      )}
      <AnimatePresence>
        {sheet && (
          <MessageSheet
            key={sheet.m.id}
            at={sheet.at}
            mine={sheet.m.sender_id === uid}
            preview={(openBody(sheet.m).text ?? (openBody(sheet.m).attachments?.length ? "Photo" : "")).slice(0, 140)}
            reacted={sheet.m.reactions.filter((r) => r.user_ids.includes(uid)).map((r) => r.emoji)}
            onReact={(e) => void react(sheet.m.id, e)}
            actions={actionsFor(sheet.m)}
            onClose={() => setSheet(null)}
          />
        )}
      </AnimatePresence>
      {confirmDel && (
        <Dialog
          title="Delete this message?"
          onClose={() => setConfirmDel(null)}
          width={400}
          foot={
            <>
              <Btn tone="ghost" onClick={() => setConfirmDel(null)}>
                Keep it
              </Btn>
              <Btn
                tone="danger"
                onClick={() => {
                  void remove(confirmDel.id);
                  setConfirmDel(null);
                  toast.success("Deleted");
                }}
              >
                Delete for everyone
              </Btn>
            </>
          }
        >
          <p className="m-dim" style={{ margin: 0 }}>
            Everyone in this chat will see “Message deleted” instead.
          </p>
        </Dialog>
      )}
    </>
  );
}

function Row({
  m,
  body,
  first,
  mine,
  sender,
  state,
  error,
  uid,
  myUsername,
  quoted,
  quotedName,
  mentionable,
  seen,
  flash,
  heartAt,
  readOnly,
  menuOpen,
  onReact,
  onReply,
  onHeart,
  onMenu,
  onJump,
  onRetry,
  onDiscard,
  reactorName,
}: {
  m: MessageView;
  body: ReturnType<typeof openBody>;
  first: boolean;
  mine: boolean;
  sender?: User;
  state?: "pending" | "failed";
  error?: string;
  uid: string;
  myUsername?: string;
  quoted?: MessageView;
  quotedName: string;
  mentionable: User[];
  seen: boolean;
  flash: boolean;
  heartAt?: number;
  readOnly: boolean;
  menuOpen: boolean;
  onReact: (e: string) => void;
  onReply: () => void;
  onHeart: () => void;
  onMenu: (at: { x: number; y: number; touch: boolean }) => void;
  onJump: (id: string) => void;
  onRetry: () => void;
  onDiscard: () => void;
  reactorName: (id: string) => string;
}) {
  const live = !state && !m.deleted;
  const g = useMessageGestures({ onReply, onHold: onMenu, onDouble: onHeart, disabled: !live || readOnly });
  const pinged = !mine && mentionsMe(body.text, myUsername);
  const big = !!body.text && !body.attachments?.length && isEmojiOnly(body.text);
  return (
    <div
      id={`m-${m.id}`}
      className={`msg ${first ? "first" : ""}`}
      data-mine={mine}
      data-state={state}
      data-ping={pinged || undefined}
      data-flash={flash || undefined}
      data-menu={menuOpen || undefined}
      {...(live ? g : {})}
    >
      <span className="swipe-cue" aria-hidden>
        <Px name="reply" size={14} />
      </span>
      <div className="gutter">
        {first ? (
          <ProfilePeek user={sender} className="peek-av">
            <Avatar user={sender} name={sender?.display_name} size={36} />
          </ProfilePeek>
        ) : (
          <span className="time-hover" title={fullTime(m.created_at)}>
            {clock(m.created_at)}
          </span>
        )}
      </div>
      <div className="msg-body" style={{ minWidth: 0 }}>
        {first && (
          <div className="msg-head">
            <ProfilePeek user={sender} className="peek-name" label={sender ? `${sender.display_name}'s profile` : undefined}>
              <b>{mine ? "You" : (sender?.display_name ?? "Unknown")}</b>
            </ProfilePeek>
            <span className="m-mono" title={fullTime(m.created_at)}>
              {clock(m.created_at)}
            </span>
            {m.pinned && (
              <span className="m-mono" style={{ color: "var(--ember-ink)" }}>
                pinned
              </span>
            )}
          </div>
        )}
        {quoted && (
          <button type="button" className="m-quote" onClick={() => onJump(quoted.id)} aria-label={`Jump to ${quotedName}'s message`}>
            <b>{quotedName}</b>
            <span>{quoted.deleted ? "Message deleted" : (openBody(quoted).text ?? (openBody(quoted).locked ? "Encrypted message" : "Photo"))}</span>
          </button>
        )}
        {m.deleted ? (
          <div className="m-msg-text deleted">Message deleted</div>
        ) : body.locked ? (
          <div className="m-msg-text locked" data-lock={body.locked}>
            <Px name="lock" size={12} />
            {body.locked === "opening"
              ? "Opening encrypted message…"
              : body.locked === "locked"
                ? "Encrypted. Unlock this device to read it."
                : "Encrypted for another device or an older key. It can’t be opened here."}
          </div>
        ) : (
          <>
            {body.text && (
              <div className="m-msg-text" data-big={big || undefined}>
                <RichMessage text={body.text} users={mentionable} me={uid} />
                {m.edited_at && <span className="edited">edited</span>}
              </div>
            )}
            {body.attachments?.length ? <AttachmentGrid items={body.attachments} /> : null}
          </>
        )}
        {m.reactions.length > 0 && (
          <div className="reacts">
            <AnimatePresence initial={false}>
              {m.reactions.map((r) => (
                <motion.button
                  key={r.emoji}
                  layout
                  type="button"
                  className="react"
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  whileTap={{ scale: 0.85 }}
                  transition={{ type: "spring", stiffness: 600, damping: 24 }}
                  aria-pressed={r.user_ids.includes(uid)}
                  onClick={() => onReact(r.emoji)}
                  title={`${r.user_ids.slice(0, 6).map(reactorName).join(", ")}${r.user_ids.length > 6 ? ` and ${r.user_ids.length - 6} more` : ""} reacted ${r.emoji}`}
                  aria-label={`${r.emoji} ${r.user_ids.length}`}
                >
                  {r.emoji}
                  <motion.span key={r.user_ids.length} className="m-mono" initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                    {r.user_ids.length}
                  </motion.span>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        )}
        {state === "pending" && <div className="status-line">sending</div>}
        {state === "failed" && (
          <div className="status-line">
            <span style={{ color: "var(--bad)" }}>not sent{error ? `: ${error}` : ""}</span>
            <button type="button" onClick={onRetry}>
              retry
            </button>
            <button type="button" onClick={onDiscard}>
              discard
            </button>
          </div>
        )}
        {seen && <div className="status-line">seen</div>}
      </div>
      <AnimatePresence>
        {heartAt && Date.now() - heartAt < 1200 && (
          <motion.span
            key={heartAt}
            className="heart-pop"
            aria-hidden
            initial={{ scale: 0.2, opacity: 0, y: 0 }}
            animate={{ scale: [0.2, 1.4, 1], opacity: [0, 1, 0], y: -24 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          >
            ❤️
          </motion.span>
        )}
      </AnimatePresence>
      {live && (
        <div className="msg-tools" data-open={menuOpen}>
          {QUICK.slice(0, 3).map((e) => (
            <button key={e} type="button" className="emo" aria-label={`React ${e}`} onClick={() => onReact(e)}>
              {e}
            </button>
          ))}
          {!readOnly && (
            <Ib label="Reply" onClick={onReply}>
              <Px name="reply" />
            </Ib>
          )}
          <Ib
            label="More"
            pressed={menuOpen}
            onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
              const r = e.currentTarget.getBoundingClientRect();
              onMenu({ x: r.right - 260, y: r.bottom + 6, touch: false });
            }}
          >
            <Px name="more" />
          </Ib>
        </div>
      )}
    </div>
  );
}
