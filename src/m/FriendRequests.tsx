/** Friend requests panel: incoming (accept / decline) and sent (cancel). */
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useChat } from "../stores/chat";
import type { User } from "@shared";
import { useFriends } from "../stores/friends";
import { toast } from "../stores/toast";
import { Avatar, Btn } from "./kit";
import { Px } from "./px";

export function FriendRequests({ hideWhenEmpty }: { hideWhenEmpty?: boolean }) {
  const incoming = useFriends((s) => s.incoming);
  const outgoing = useFriends((s) => s.outgoing);
  const loaded = useFriends((s) => s.loaded);
  const [tab, setTab] = useState<"in" | "out">("in");
  const nav = useNavigate();
  const [leaving, setLeaving] = useState<Record<string, true>>({});
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    void useFriends.getState().load();
  }, []);
  if (!loaded) return null;
  if (hideWhenEmpty && !incoming.length && !outgoing.length) return null;
  const list = tab === "in" ? incoming : outgoing;

  const act = async (u: User, kind: "accept" | "decline" | "cancel") => {
    setBusy(u.id);
    setLeaving((l) => ({ ...l, [u.id]: true }));
    // Let the row slide out before the list changes.
    await new Promise((r) => setTimeout(r, 220));
    try {
      const f = useFriends.getState();
      if (kind === "accept") {
        await f.accept(u);
        toast.success(`You and ${u.display_name} are friends now`, {
          action: {
            label: "Say hi",
            onClick: () =>
              void api("POST /v1/conversations/dm", { body: { user_id: u.id } })
                .then((c) => {
                  useChat.getState().upsertConversation(c);
                  nav(`/chats/${c.id}`);
                })
                .catch(() => toast.error("Couldn't open the chat. Try again from their profile.")),
          },
        });
      } else if (kind === "decline") {
        await f.decline(u.id);
      } else {
        await f.remove(u.id);
        toast.success("Request cancelled");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLeaving((l) => {
        const n = { ...l };
        delete n[u.id];
        return n;
      });
      setBusy(null);
    }
  };

  return (
    <section className="fq" aria-label="Friend requests">
      <div className="fq-head">
        <Px name="people" size={14} bevel={false} />
        Friend requests
        {incoming.length > 0 && (
          <span className="fq-count" aria-label={`${incoming.length} waiting`}>
            {incoming.length}
          </span>
        )}
        <span className="fq-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "in"} onClick={() => setTab("in")}>
            Received
          </button>
          <button type="button" role="tab" aria-selected={tab === "out"} onClick={() => setTab("out")}>
            Sent{outgoing.length ? ` · ${outgoing.length}` : ""}
          </button>
        </span>
      </div>
      {list.length === 0 ? (
        <p className="fq-empty">
          {tab === "in" ? "No requests waiting. When someone adds you, you'll see them here." : "You haven't sent any requests. Open someone's profile and tap Add friend."}
        </p>
      ) : (
        list.map((u) => (
          <div key={u.id} className="fq-row" data-leaving={leaving[u.id] || undefined}>
            <Avatar user={u} size={36} />
            <Link to={`/u/${u.username}`} className="fq-who">
              <b>{u.display_name}</b>
              <span>@{u.username}</span>
            </Link>
            <span className="fq-act">
              {tab === "in" ? (
                <>
                  <Btn tone="primary" className="cn-btn" busy={busy === u.id} onClick={() => void act(u, "accept")}>
                    Accept
                  </Btn>
                  <Btn className="cn-btn" disabled={busy === u.id} onClick={() => void act(u, "decline")} aria-label={`Decline ${u.display_name}`}>
                    <Px name="close" size={11} bevel={false} />
                  </Btn>
                </>
              ) : (
                <Btn className="cn-btn" busy={busy === u.id} onClick={() => void act(u, "cancel")}>
                  Cancel
                </Btn>
              )}
            </span>
          </div>
        ))
      )}
    </section>
  );
}
