/* Click a face or a name in a chat and their card opens right there, with the next step one
   click away. Esc, a click outside or Tab past the end closes it and returns focus. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import type { User } from "@shared";
import { api, errorMessage } from "../lib/api";
import { useChat } from "../stores/chat";
import { useSession } from "../stores/session";
import { useCalls } from "../stores/calls";
import { toast } from "../stores/toast";
import { Btn } from "./kit";
import { Px } from "./px";
import { ProfileCard } from "./ProfileCard";
import { ProfileConnections } from "./Connections";
import { useFriends, useFriendStatus } from "../stores/friends";

type Peekable = Pick<User, "id" | "display_name" | "username" | "avatar_url" | "about" | "created_at"> &
  Partial<Pick<User, "status" | "banner" | "accent">>;

export function ProfilePeek({ user, children, className, label }: { user?: Peekable | null; children: ReactNode; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  if (!user) return <>{children}</>;
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`peek-trigger ${className ?? ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label ?? `Open ${user.display_name || user.username}'s profile`}
        onClick={() => setOpen((v) => !v)}
      >
        {children}
      </button>
      {open && <PeekCard user={user} anchor={btn.current} onClose={() => (setOpen(false), btn.current?.focus())} />}
    </>
  );
}

function PeekCard({ user, anchor, onClose }: { user: Peekable; anchor: HTMLElement | null; onClose: () => void }) {
  const nav = useNavigate();
  const me = useSession((s) => s.user?.id);
  const online = useChat((s) => !!s.presence[user.id]);
  const full = useChat((s) => s.users[user.id]);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [busy, setBusy] = useState<"msg" | "call" | "friend" | null>(null);
  const status = useFriendStatus(user.id, me);
  useEffect(() => {
    void useFriends.getState().load();
  }, []);

  const befriend = async () => {
    setBusy("friend");
    try {
      const was = status;
      const next = was === "incoming" ? (await useFriends.getState().accept(shown as User), "friends") : await useFriends.getState().add(shown as User);
      toast.success(next === "friends" ? `You and ${shown.display_name} are friends now` : `Request sent to ${shown.display_name}`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  const isMe = me === user.id;
  const shown = { ...user, ...(full ?? {}) } as Peekable;

  useLayoutEffect(() => {
    const r = anchor?.getBoundingClientRect();
    const w = Math.min(340, window.innerWidth - 24);
    const h = ref.current?.offsetHeight ?? 320;
    if (!r) return setPos({ top: 80, left: 12 });
    let left = r.right + 10;
    if (left + w > window.innerWidth - 12) left = Math.max(12, r.left - w - 10);
    if (window.innerWidth < 560) left = (window.innerWidth - w) / 2;
    const top = Math.min(Math.max(12, r.top - 24), window.innerHeight - h - 12);
    setPos({ top, left });
  }, [anchor]);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("button, a")?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), onClose());
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !anchor?.contains(e.target as Node)) onClose();
    };
    addEventListener("keydown", key, true);
    addEventListener("pointerdown", down, true);
    return () => {
      removeEventListener("keydown", key, true);
      removeEventListener("pointerdown", down, true);
    };
  }, [anchor, onClose]);

  const openDm = async () => {
    const c = await api("POST /v1/conversations/dm", { body: { user_id: user.id } });
    useChat.getState().upsertConversation(c);
    return c;
  };

  const message = async () => {
    setBusy("msg");
    try {
      const c = await openDm();
      onClose();
      nav(`/chats/${c.id}`);
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(null);
    }
  };

  const call = async () => {
    setBusy("call");
    try {
      const c = await openDm();
      await useCalls.getState().start({ conversation_id: c.id, kind: "voice", title: user.display_name });
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(null);
    }
  };

  return createPortal(
    <div
      ref={ref}
      className="peek"
      role="dialog"
      aria-label={`${shown.display_name || shown.username}'s profile`}
      style={pos ? { top: pos.top, left: pos.left } : { visibility: "hidden" }}
      onKeyDown={(e) => {
        if (e.key !== "Tab") return;
        const f = ref.current?.querySelectorAll<HTMLElement>("button, a");
        if (!f?.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }}
    >
      <ProfileCard
        user={shown}
        online={!isMe && online}
        compact
        actions={
          isMe ? (
            <Btn tone="primary" onClick={() => (onClose(), nav("/settings/profile"))}>
              <Px name="user" size={13} bevel={false} /> Edit profile
            </Btn>
          ) : (
            status === "friends" ? (
              <>
                <Btn tone="primary" busy={busy === "msg"} disabled={!!busy} onClick={() => void message()}>
                  <Px name="chat" size={13} bevel={false} /> Message
                </Btn>
                <Btn busy={busy === "call"} disabled={!!busy} onClick={() => void call()} aria-label={`Voice call ${shown.display_name}`}>
                  <Px name="phone" size={13} bevel={false} />
                </Btn>
              </>
            ) : status === "outgoing" ? (
              <Btn disabled aria-label="Friend request sent, waiting for them to accept">
                <Px name="clock" size={13} bevel={false} /> Requested
              </Btn>
            ) : (
              <Btn tone="primary" busy={busy === "friend"} disabled={!!busy} onClick={() => void befriend()}>
                <Px name={status === "incoming" ? "check" : "plus"} size={13} bevel={false} /> {status === "incoming" ? "Accept request" : "Add friend"}
              </Btn>
            )
          )
        }
        extra={isMe ? null : <ProfileConnections userId={user.id} />}
        facts={
          <button type="button" className="peek-more" onClick={() => (onClose(), nav(`/u/${shown.username}`))}>
            Full profile <Px name="arrow" size={11} />
          </button>
        }
      />
    </div>,
    document.querySelector(".mx") ?? document.body,
  );
}
