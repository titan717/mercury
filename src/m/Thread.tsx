import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as RKE,
} from "react";
import {
  ArrowUp,
  Copy,
  CornerUpLeft,
  MoreHorizontal,
  Pencil,
  Pin,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import type { MessageView, User } from "@shared";
import { openBody } from "@shared";
import { useChat } from "../stores/chat";
import { useSession } from "../stores/session";
import { toast } from "../stores/toast";
import { Avatar, Ib, clock, dayLabel } from "./kit";

const QUICK = ["👍", "❤️", "😂", "🎉", "👀", "🙏"];
const GROUP_MS = 5 * 60_000;
const EMPTY: MessageView[] = [];

type Item =
  | {
      kind: "msg";
      m: MessageView;
      state?: "pending" | "queued" | "failed";
      error?: string;
    }
  | { kind: "day"; label: string; key: string };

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
  // Messages that just went from pending to acknowledged show a short "sent" tick, then settle.
  const [justSent, setJustSent] = useState<Set<string>>(() => new Set());
  const prevPending = useRef<Set<string>>(new Set());
  useEffect(() => {
    const now = new Set(
      Object.values(allPending)
        .filter((p) => p.conversation_id === conversationId)
        .map((p) => p.client_msg_id),
    );
    const acked = [...prevPending.current].filter((id) => !now.has(id));
    prevPending.current = now;
    if (!acked.length) return;
    setJustSent((s) => new Set([...s, ...acked]));
    const t = setTimeout(
      () => setJustSent((s) => new Set([...s].filter((id) => !acked.includes(id)))),
      1400,
    );
    return () => clearTimeout(t);
  }, [allPending, conversationId]);
  const hasMore = useChat((s) => s.hasMore[conversationId]);
  const loadingOlder = useChat((s) => s.loadingOlder[conversationId]);
  const users = useChat((s) => s.users);
  const conv = useChat((s) => s.conversations[conversationId]);
  const typingMap = useChat((s) => s.typing[conversationId]);
  const reads = useChat((s) => s.reads[conversationId]);
  const loaded = useChat((s) => conversationId in s.messages);
  const {
    loadMessages,
    loadOlder,
    setActive,
    send,
    retry,
    discard,
    react,
    remove,
    pin,
    edit,
  } = useChat.getState();

  const [replyTo, setReplyTo] = useState<MessageView | null>(null);
  const [editing, setEditing] = useState<MessageView | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const prevHeight = useRef(0);

  useEffect(() => {
    void loadMessages(conversationId);
    setActive(conversationId);
    setReplyTo(null);
    setEditing(null);
    atBottom.current = true;
    return () => setActive(null);
  }, [conversationId, loadMessages, setActive]);

  const userOf = (id: string): User | undefined =>
    users[id] ??
    conv?.members.find((m) => m.id === id) ??
    (id === uid ? (me ?? undefined) : undefined);
  const byId = useMemo(() => new Map(list.map((m) => [m.id, m])), [list]);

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
            _state: p.status === "failed" ? "failed" : p.status === "queued" ? "queued" : "pending",
            _error: p.error,
          }) as MessageView & { _state: "pending" | "queued" | "failed"; _error?: string },
      );
    const all = [...list, ...pend];
    const out: Item[] = [];
    let lastDay = "";
    for (const m of all) {
      const d = new Date(m.created_at).toDateString();
      if (d !== lastDay) {
        out.push({ kind: "day", label: dayLabel(m.created_at), key: `d:${d}` });
        lastDay = d;
      }
      const x = m as MessageView & {
        _state?: "pending" | "queued" | "failed";
        _error?: string;
      };
      out.push({ kind: "msg", m, state: x._state, error: x._error });
    }
    return out;
  }, [list, allPending, conversationId, uid]);

  // Keep the view pinned to the newest message unless the reader scrolled up.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (
      prevHeight.current &&
      el.scrollTop < 40 &&
      el.scrollHeight > prevHeight.current &&
      !atBottom.current
    ) {
      el.scrollTop += el.scrollHeight - prevHeight.current;
    } else if (atBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
    prevHeight.current = el.scrollHeight;
  }, [items.length]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (el.scrollTop < 120 && hasMore && !loadingOlder) {
      prevHeight.current = el.scrollHeight;
      void loadOlder(conversationId);
    }
  };

  // Last message of mine that the peer has read (DMs and small groups).
  const seenId = useMemo(() => {
    if (!reads) return null;
    const others = Object.entries(reads).filter(([u]) => u !== uid);
    if (!others.length) return null;
    const latestRead = others
      .map(([, at]) => at)
      .sort()
      .pop()!;
    const mine = list.filter(
      (m) => m.sender_id === uid && m.created_at <= latestRead,
    );
    return mine[mine.length - 1]?.id ?? null;
  }, [reads, list, uid]);

  const typers = Object.entries(typingMap ?? {})
    .filter(([u, at]) => u !== uid && Date.now() - at < 6000)
    .map(([u]) => userOf(u)?.display_name.split(" ")[0] ?? "Someone");

  const submit = (text: string) => {
    const t = text.trim();
    if (!t) return false;
    if (editing) {
      void edit(editing.id, { ...openBody(editing), text: t });
      setEditing(null);
      return true;
    }
    send(conversationId, { text: t, reply_to: replyTo?.id ?? null });
    setReplyTo(null);
    atBottom.current = true;
    return true;
  };

  let prev: MessageView | null = null;

  return (
    <>
      <div
        ref={scroller}
        className="thread"
        onScroll={onScroll}
        aria-label="Messages"
        role="log"
      >
        {!hasMore && loaded && <div className="thread-intro">{intro}</div>}
        {loadingOlder && (
          <div
            className="m-faint m-mono"
            style={{ textAlign: "center", padding: 8 }}
          >
            loading earlier messages
          </div>
        )}
        {!loaded && (
          <div
            style={{ padding: "24px", display: "grid", gap: 14 }}
            aria-hidden
          >
            {[60, 42, 70].map((w, i) => (
              <div key={i} style={{ display: "flex", gap: 12 }}>
                <span className="av" style={{ width: 36, height: 36 }} />
                <div
                  style={{ flex: 1, display: "grid", gap: 8, paddingTop: 4 }}
                >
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
          const m = it.m;
          const body = openBody(m);
          const sender = userOf(m.sender_id);
          const first =
            !prev ||
            prev.sender_id !== m.sender_id ||
            new Date(m.created_at).getTime() -
              new Date(prev.created_at).getTime() >
              GROUP_MS ||
            !!body.reply_to;
          prev = m;
          const mine = m.sender_id === uid;
          const quoted = body.reply_to ? byId.get(body.reply_to) : undefined;
          const isPending = !!it.state;
          return (
            // Keyed by client id so the optimistic row is the same element once the server acks it.
            <Fragment key={m.client_msg_id ? `c:${m.sender_id}:${m.client_msg_id}` : m.id}>
              <div
                className={`msg ${first ? "first" : ""}`}
                data-mine={mine}
                data-state={it.state === "queued" ? "pending" : it.state}
                data-settled={justSent.has(m.client_msg_id) || undefined}
                onMouseLeave={() => menuFor === m.id && setMenuFor(null)}
              >
                <div className="gutter">
                  {first ? (
                    <Avatar
                      user={sender}
                      name={sender?.display_name}
                      size={36}
                    />
                  ) : (
                    <span className="time-hover">{clock(m.created_at)}</span>
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  {first && (
                    <div className="msg-head">
                      <b>
                        {mine ? "You" : (sender?.display_name ?? "Unknown")}
                      </b>
                      <span className="m-mono">{clock(m.created_at)}</span>
                      {m.pinned && (
                        <span
                          className="m-mono"
                          style={{ color: "var(--ember-ink)" }}
                        >
                          pinned
                        </span>
                      )}
                    </div>
                  )}
                  {quoted && (
                    <div className="m-quote">
                      <b>
                        {userOf(quoted.sender_id)?.display_name.split(" ")[0] ??
                          "Someone"}
                      </b>
                      <span>
                        {quoted.deleted
                          ? "Message deleted"
                          : (openBody(quoted).text ?? "Attachment")}
                      </span>
                    </div>
                  )}
                  {m.deleted ? (
                    <div className="m-msg-text deleted">Message deleted</div>
                  ) : (
                    <div className="m-msg-text">
                      {body.text}
                      {m.edited_at && <span className="edited">edited</span>}
                      {!body.text && body.attachments?.length ? (
                        <span className="m-dim">
                          {body.attachments.length} attachment
                          {body.attachments.length > 1 ? "s" : ""}
                        </span>
                      ) : null}
                    </div>
                  )}
                  {m.reactions.length > 0 && (
                    <div className="reacts">
                      {m.reactions.map((r) => (
                        <button
                          key={r.emoji}
                          type="button"
                          className="react"
                          aria-pressed={r.user_ids.includes(uid)}
                          onClick={() => void react(m.id, r.emoji)}
                          aria-label={`${r.emoji} ${r.user_ids.length}`}
                        >
                          {r.emoji}
                          <span className="m-mono">{r.user_ids.length}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {it.state === "pending" && (
                    <div className="status-line">sending</div>
                  )}
                  {it.state === "queued" && (
                    <div className="status-line">queued, sends when you're back online</div>
                  )}
                  {!it.state && mine && justSent.has(m.client_msg_id) && (
                    <div className="status-line sent-line">
                      <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
                        <path d="M2.5 6.5 5 9l4.5-6" pathLength={1} />
                      </svg>
                      sent
                    </div>
                  )}
                  {it.state === "failed" && (
                    <div className="status-line">
                      <span style={{ color: "var(--bad)" }}>
                        not sent{it.error ? `: ${it.error}` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => retry(m.client_msg_id)}
                      >
                        retry
                      </button>
                      <button
                        type="button"
                        onClick={() => discard(m.client_msg_id)}
                      >
                        discard
                      </button>
                    </div>
                  )}
                  {seenId === m.id && <div className="status-line">seen</div>}
                </div>
                {!isPending && !m.deleted && (
                  <div className="msg-tools" data-open={menuFor === m.id}>
                    {QUICK.slice(0, 3).map((e) => (
                      <button
                        key={e}
                        type="button"
                        className="emo"
                        aria-label={`React ${e}`}
                        onClick={() => void react(m.id, e)}
                      >
                        {e}
                      </button>
                    ))}
                    <ReactMore onPick={(e) => void react(m.id, e)} />
                    {!readOnly && (
                      <Ib
                        label="Reply"
                        onClick={() => (setEditing(null), setReplyTo(m))}
                      >
                        <CornerUpLeft />
                      </Ib>
                    )}
                    <div style={{ position: "relative" }}>
                      <Ib
                        label="More"
                        pressed={menuFor === m.id}
                        onClick={() =>
                          setMenuFor(menuFor === m.id ? null : m.id)
                        }
                      >
                        <MoreHorizontal />
                      </Ib>
                      {menuFor === m.id && (
                        <div
                          className="menu"
                          style={{ right: 0, top: 34 }}
                          role="menu"
                        >
                          <button
                            type="button"
                            className="opt"
                            role="menuitem"
                            onClick={() => {
                              void navigator.clipboard?.writeText(
                                body.text ?? "",
                              );
                              toast.success("Copied");
                              setMenuFor(null);
                            }}
                          >
                            <Copy /> <span className="label">Copy text</span>
                          </button>
                          <button
                            type="button"
                            className="opt"
                            role="menuitem"
                            onClick={() => (
                              void pin(m.id, !m.pinned),
                              setMenuFor(null)
                            )}
                          >
                            <Pin />{" "}
                            <span className="label">
                              {m.pinned ? "Unpin" : "Pin"}
                            </span>
                          </button>
                          {mine && (
                            <button
                              type="button"
                              className="opt"
                              role="menuitem"
                              onClick={() => (
                                setReplyTo(null),
                                setEditing(m),
                                setMenuFor(null)
                              )}
                            >
                              <Pencil /> <span className="label">Edit</span>
                            </button>
                          )}
                          {mine && (
                            <button
                              type="button"
                              className="opt"
                              role="menuitem"
                              data-tone="bad"
                              onClick={() => {
                                setMenuFor(null);
                                if (
                                  window.confirm(
                                    "Delete this message for everyone?",
                                  )
                                )
                                  void remove(m.id);
                              }}
                            >
                              <Trash2 /> <span className="label">Delete</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </Fragment>
          );
        })}
      </div>
      <div className="m-typing" aria-live="polite">
        {typers.length > 0 && (
          <>
            <i>
              <b />
              <b />
              <b />
            </i>
            {typers.length === 1
              ? `${typers[0]} is typing`
              : `${typers.slice(0, 2).join(" and ")} are typing`}
          </>
        )}
      </div>
      {readOnly ? (
        <div className="m-composer">
          <div className="readonly-note">{readOnly}</div>
        </div>
      ) : (
        <Composer
          key={conversationId}
          conversationId={conversationId}
          placeholder={placeholder}
          replyTo={
            replyTo
              ? {
                  name: userOf(replyTo.sender_id)?.display_name ?? "Someone",
                  text: openBody(replyTo).text ?? "",
                }
              : null
          }
          editing={editing ? (openBody(editing).text ?? "") : null}
          onCancel={() => (setReplyTo(null), setEditing(null))}
          onSubmit={submit}
          onEditLast={() => {
            const last = [...list]
              .reverse()
              .find((m) => m.sender_id === uid && !m.deleted);
            if (last) setEditing(last);
          }}
        />
      )}
    </>
  );
}

function ReactMore({ onPick }: { onPick: (e: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <Ib
        label="More reactions"
        pressed={open}
        onClick={() => setOpen((v) => !v)}
      >
        <SmilePlus />
      </Ib>
      {open && (
        <div
          className="menu"
          style={{ right: 0, top: 34, display: "flex", gap: 2, minWidth: 0 }}
          onMouseLeave={() => setOpen(false)}
        >
          {QUICK.map((e) => (
            <button
              key={e}
              type="button"
              className="emo"
              style={{ width: 32, height: 32, borderRadius: 6, fontSize: 16 }}
              onClick={() => {
                onPick(e);
                setOpen(false);
              }}
            >
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Composer({
  conversationId,
  placeholder,
  replyTo,
  editing,
  onCancel,
  onSubmit,
  onEditLast,
}: {
  conversationId: string;
  placeholder: string;
  replyTo: { name: string; text: string } | null;
  editing: string | null;
  onCancel: () => void;
  onSubmit: (t: string) => boolean;
  onEditLast: () => void;
}) {
  const draftKey = `mercury.draft.${conversationId}`;
  const [text, setText] = useState(
    () => sessionStorage.getItem(draftKey) ?? "",
  );
  const ta = useRef<HTMLTextAreaElement>(null);
  const sendTyping = useChat.getState().sendTyping;

  useEffect(() => {
    if (editing !== null) setText(editing);
  }, [editing]);
  useEffect(() => {
    if (replyTo || editing !== null) ta.current?.focus();
  }, [replyTo, editing]);
  useEffect(() => {
    if (editing === null) sessionStorage.setItem(draftKey, text);
  }, [text, draftKey, editing]);
  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(200, el.scrollHeight)}px`;
  }, [text]);
  useEffect(() => {
    // Typing anywhere in the thread focuses the composer (desktop).
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
      if (t.closest("input,textarea,[contenteditable],.mx-layer")) return;
      ta.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = () => {
    if (onSubmit(text)) {
      setText("");
      sessionStorage.removeItem(draftKey);
    }
  };
  const onKey = (e: RKE<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      go();
    } else if (e.key === "Escape" && (replyTo || editing !== null)) {
      e.preventDefault();
      if (editing !== null) setText("");
      onCancel();
    } else if (e.key === "ArrowUp" && !text) {
      e.preventDefault();
      onEditLast();
    }
  };
  const ready = text.trim().length > 0;
  return (
    <div className="m-composer">
      <div className="composer-box">
        {(replyTo || editing !== null) && (
          <div className="composer-reply">
            {editing !== null ? (
              <>
                <Pencil size={13} />
                <span>
                  <b>Editing message</b> · Esc to cancel
                </span>
              </>
            ) : (
              <>
                <CornerUpLeft size={13} />
                <span>
                  Replying to <b>{replyTo!.name}</b> · {replyTo!.text}
                </span>
              </>
            )}
            <Ib
              label="Cancel"
              onClick={() => {
                if (editing !== null) setText("");
                onCancel();
              }}
              style={{ width: 24, height: 24 }}
            >
              <X />
            </Ib>
          </div>
        )}
        <textarea
          ref={ta}
          rows={1}
          value={text}
          placeholder={placeholder}
          aria-label="Message"
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value) sendTyping(conversationId);
          }}
          onKeyDown={onKey}
        />
        <div className="composer-row">
          <span className="spacer" />
          <span className="hint hide-m">
            <span className="m-mono">Enter</span> to send ·{" "}
            <span className="m-mono">Shift Enter</span> new line
          </span>
          <button
            type="button"
            className="send"
            data-ready={ready}
            aria-label={editing !== null ? "Save edit" : "Send"}
            disabled={!ready}
            onClick={go}
          >
            <ArrowUp />
          </button>
        </div>
      </div>
    </div>
  );
}
