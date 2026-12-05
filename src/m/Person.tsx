import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, MessageSquare } from "lucide-react";
import type { User } from "@shared";
import { api, errorMessage } from "../lib/api";
import { HttpError } from "../lib/httpError";
import { useChat } from "../stores/chat";
import { useSession } from "../stores/session";
import { toast } from "../stores/toast";
import { Avatar, Btn, Empty, Ib, useTitle } from "./kit";

export function PersonScreen() {
  const { username = "" } = useParams();
  const nav = useNavigate();
  const me = useSession((s) => s.user);
  const online = useChat((s) => s.presence);
  const [u, setU] = useState<User | null | undefined>(undefined);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  useTitle(u ? u.display_name : "");

  useEffect(() => {
    setU(undefined);
    setFailed(null);
    api("GET /v1/users/:username", { params: { username } })
      .then((x) => {
        useChat.getState().rememberUsers([x]);
        setU(x);
      })
      .catch((e) => {
        if (e instanceof HttpError && e.status === 404) setU(null);
        else setFailed(errorMessage(e));
      });
  }, [username, attempt]);

  if (failed)
    return (
      <div className="m-page">
        <Empty
          title={`Couldn't load @${username}`}
          action={<Btn onClick={() => setAttempt((n) => n + 1)}>Try again</Btn>}
        >
          {failed}
        </Empty>
      </div>
    );

  if (u === null)
    return (
      <div className="m-page">
        <Empty
          title="No one by that name"
          action={<Btn onClick={() => nav(-1)}>Go back</Btn>}
        >
          @{username} doesn't exist on this server, or their profile is private.
        </Empty>
      </div>
    );

  const message = async () => {
    if (!u) return;
    setBusy(true);
    try {
      const c = await api("POST /v1/conversations/dm", {
        body: { user_id: u.id },
      });
      useChat.getState().upsertConversation(c);
      nav(`/chats/${c.id}`);
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <div className="m-page">
      <div className="page-inner" style={{ maxWidth: 560 }}>
        <Ib
          label="Back"
          onClick={() => nav(-1)}
          style={{ marginLeft: -8, marginBottom: 16 }}
        >
          <ChevronLeft />
        </Ib>
        {!u ? (
          <span className="skel" style={{ width: 200, height: 20 }} />
        ) : (
          <>
            <Avatar user={u} size={72} online={!!online[u.id]} />
            <h1 className="m-page-title" style={{ marginTop: 18 }}>
              {u.display_name}
            </h1>
            <p className="m-mono m-faint" style={{ margin: "6px 0 0" }}>
              @{u.username}
              {online[u.id] ? " · online" : ""}
            </p>
            {u.status && <p style={{ margin: "14px 0 0" }}>{u.status}</p>}
            {u.about && (
              <p
                className="m-dim"
                style={{ margin: "10px 0 0", whiteSpace: "pre-wrap" }}
              >
                {u.about}
              </p>
            )}
            {me?.id !== u.id ? (
              <div style={{ marginTop: 24 }}>
                <Btn tone="primary" busy={busy} onClick={() => void message()}>
                  <MessageSquare /> Message
                </Btn>
              </div>
            ) : (
              <div style={{ marginTop: 24 }}>
                <Btn onClick={() => nav("/settings/profile")}>Edit profile</Btn>
              </div>
            )}
            <p
              className="m-mono m-faint"
              style={{ marginTop: 32, fontSize: 11.5 }}
            >
              Joined{" "}
              {new Date(u.created_at).toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
