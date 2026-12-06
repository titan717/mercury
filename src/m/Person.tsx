import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { User } from "@shared";
import { api, errorMessage } from "../lib/api";
import { useChat } from "../stores/chat";
import { useDocks } from "../stores/docks";
import { useFriends, useFriendStatus } from "../stores/friends";
import { useSession } from "../stores/session";
import { toast } from "../stores/toast";
import { Avatar, Btn, Ib, shortWhen, useTitle } from "./kit";
import { Px } from "./px";
import { dockTone } from "./Docks";
import { ProfileCard, personTone } from "./ProfileCard";
import { ProfileConnections } from "./Connections";

const VIS = {
  public: ["Public", "Anyone on this server can open this page."],
  contacts: ["Friends only", "Only friends see your about and status."],
  private: ["Private", "Only you see your about and status."],
} as const;

export function PersonScreen() {
  const { username = "" } = useParams();
  const nav = useNavigate();
  const me = useSession((s) => s.user);
  const online = useChat((s) => s.presence);
  const convs = useChat((s) => s.conversations);
  const docks = useDocks((s) => s.docks);
  const mine = useDocks((s) => s.mine);
  const members = useDocks((s) => s.members);
  const friends = useFriends((s) => s.friends);
  const friendsLoaded = useFriends((s) => s.loaded);
  const [u, setU] = useState<User | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [fBusy, setFBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  useTitle(u ? u.display_name : "");

  useEffect(() => {
    setU(undefined);
    api("GET /v1/users/:username", { params: { username } })
      .then((x) => {
        useChat.getState().rememberUsers([x]);
        setU(x);
      })
      .catch(() => setU(null));
  }, [username]);

  useEffect(() => {
    if (!friendsLoaded) void useFriends.getState().load();
    const d = useDocks.getState();
    void d.loadMine().then(() => {
      for (const id of useDocks.getState().mine)
        void useDocks
          .getState()
          .loadMembers(id)
          .catch(() => {});
    });
  }, [friendsLoaded]);

  const isMe = !!u && me?.id === u.id;
  const fstatus = useFriendStatus(u?.id, me?.id);
  const official = !!u?.official;
  const isFriend = fstatus === "friends" || (official && !!u);
  void friends;

  const shared = useMemo(() => {
    if (!u) return { docks: [], groups: [], dm: undefined };
    return {
      docks: mine
        .map((id) => docks[id])
        .filter(
          (d) =>
            d &&
            (isMe || (members[d.id] ?? []).some((m) => m.user.id === u.id)),
        ),
      groups: Object.values(convs).filter(
        (c) => c.kind === "group" && c.members.some((m) => m.id === u.id),
      ),
      dm: Object.values(convs).find(
        (c) => c.kind === "dm" && c.members.some((m) => m.id === u.id),
      ),
    };
  }, [u, mine, docks, members, convs, isMe]);

  if (u === null)
    return (
      <div className="m-page vx-page">
        <div className="pp-missing">
          <span className="pp-missing-art" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <h1>No one by that name</h1>
          <p>
            @{username} isn't on this server, or keeps their profile private.
            Check the spelling, or ask them for their username.
          </p>
          <div className="pp-missing-actions">
            <Btn onClick={() => nav(-1)}>
              <Px name="back" /> Go back
            </Btn>
            <Btn tone="primary" onClick={() => nav("/friends/add")}>
              <Px name="search" /> Find people
            </Btn>
          </div>
        </div>
      </div>
    );

  const message = async () => {
    if (!u) return;
    if (shared.dm) return nav(`/chats/${shared.dm.id}`);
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

  const friendAction = async (kind: "add" | "remove" | "decline") => {
    if (!u) return;
    setFBusy(true);
    try {
      const f = useFriends.getState();
      if (kind === "remove") {
        const was = fstatus;
        await f.remove(u.id);
        toast.success(was === "outgoing" ? "Request cancelled" : `Removed ${u.display_name} from friends`);
      } else if (kind === "decline") {
        await f.decline(u.id);
        toast.success("Request declined");
      } else {
        const st = await f.add(u);
        toast.success(st === "friends" ? `You and ${u.display_name} are friends now` : `Request sent to ${u.display_name}`);
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setFBusy(false);
    }
  };

  const copyLink = () => {
    if (!u) return;
    void navigator.clipboard?.writeText(`${location.origin}/u/${u.username}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const vis =
    VIS[(u?.profile_visibility ?? "public") as keyof typeof VIS] ?? VIS.public;

  return (
    <div className="m-page vx-page pp">
      <div className="pp-inner">
        <div className="pp-top">
          <Ib label="Back" onClick={() => nav(-1)}>
            <Px name="back" />
          </Ib>
        </div>
        {!u ? (
          <div className="pp-grid">
            <div className="pc pc-skel">
              <span className="skel" style={{ height: 132, borderRadius: 0 }} />
              <div className="pc-body">
                <span
                  className="skel"
                  style={{
                    width: 96,
                    height: 96,
                    borderRadius: 28,
                    marginTop: -48,
                  }}
                />
                <span
                  className="skel"
                  style={{ width: 200, height: 22, marginTop: 16 }}
                />
                <span
                  className="skel"
                  style={{ width: 120, height: 14, marginTop: 8 }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="pp-grid">
            <ProfileCard
              user={u}
              online={!isMe && !!online[u.id]}
              extra={<ProfileConnections userId={u.id} />}
              actions={
                isMe ? (
                  <>
                    <Btn
                      tone="primary"
                      onClick={() => nav("/settings/profile")}
                    >
                      <Px name="compose" /> Edit profile
                    </Btn>
                    <Ib
                      label={copied ? "Copied" : "Copy profile link"}
                      onClick={copyLink}
                      className="pp-ib"
                    >
                      <Px name={copied ? "check" : "link"} />
                    </Ib>
                  </>
                ) : (
                  <>
                    {isFriend ? (
                      <Btn tone="primary" busy={busy} onClick={() => void message()}>
                        <Px name="chat" /> Message
                      </Btn>
                    ) : fstatus === "incoming" ? (
                      <>
                        <Btn tone="primary" busy={fBusy} onClick={() => void friendAction("add")}>
                          <Px name="check" /> Accept request
                        </Btn>
                        <Btn tone="secondary" disabled={fBusy} onClick={() => void friendAction("decline")}>
                          Decline
                        </Btn>
                      </>
                    ) : fstatus === "outgoing" ? (
                      <Btn tone="secondary" busy={fBusy} className="pp-friend" data-pending onClick={() => void friendAction("remove")} title="Cancel request">
                        <Px name="clock" /> Requested
                      </Btn>
                    ) : (
                      <Btn tone="primary" busy={fBusy} className="pp-friend" onClick={() => void friendAction("add")}>
                        <Px name="plus" /> Add friend
                      </Btn>
                    )}
                    {isFriend && !official && (
                      <Btn
                        tone="secondary"
                        busy={fBusy}
                        className="pp-friend"
                        data-on
                        onClick={() => {
                          if (confirm(`Remove ${u.display_name} from friends? You won't be able to message each other until one of you sends a new request.`)) void friendAction("remove");
                        }}
                        title="Remove friend"
                      >
                        <Px name="check" /> Friends
                      </Btn>
                    )}
                    {isFriend && <Ib
                      label="Call"
                      onClick={() => nav("/calls")}
                      className="pp-ib pp-call"
                    >
                      <Px name="phone" />
                    </Ib>}
                    <Ib
                      label={copied ? "Copied" : "Copy profile link"}
                      onClick={copyLink}
                      className="pp-ib"
                    >
                      <Px name={copied ? "check" : "link"} />
                    </Ib>
                  </>
                )
              }
              facts={
                <>
                  {isFriend && (
                    <span>
                      <Px name="heart" size={11} bevel={false} /> Friends
                    </span>
                  )}
                  {shared.docks.length > 0 && (
                    <span>
                      <Px name="people" size={11} bevel={false} />{" "}
                      {shared.docks.length}{" "}
                      {isMe
                        ? shared.docks.length === 1
                          ? "dock"
                          : "docks"
                        : "in common"}
                    </span>
                  )}
                </>
              }
            />

            <aside className="pp-side">
              {isMe && (
                <section className="pp-card" data-tone={personTone(u)}>
                  <h2>
                    <Px name="eye" size={14} /> This is how others see you
                  </h2>
                  <p className="pp-sub">
                    <strong>{vis[0]}.</strong> {vis[1]}
                  </p>
                  <Link to="/settings/privacy" className="pp-link">
                    Change who can see it <Px name="arrow" size={11} />
                  </Link>
                </section>
              )}

              {!isMe && shared.dm?.last_message && (
                <section className="pp-card">
                  <h2>
                    <Px name="chat" size={14} /> Your chat
                  </h2>
                  <Link to={`/chats/${shared.dm.id}`} className="pp-row">
                    <Avatar user={u} size={32} />
                    <span className="pp-row-copy">
                      <strong>Last message</strong>
                      <span>
                        {shortWhen(shared.dm.last_message.created_at)} ago. Pick
                        it back up.
                      </span>
                    </span>
                    <Px name="arrow" size={12} className="pp-go" />
                  </Link>
                </section>
              )}

              <section className="pp-card">
                <h2>
                  <Px name="people" size={14} />{" "}
                  {isMe ? "Your docks" : "Docks you share"}
                </h2>
                {shared.docks.length ? (
                  <div className="pp-list">
                    {shared.docks.map((d, i) => (
                      <Link
                        key={d.id}
                        to={`/docks/${d.id}`}
                        className="pp-row"
                        style={{ ["--i" as string]: i }}
                      >
                        <span
                          className="cube sm"
                          data-tone={dockTone(d.name)}
                          aria-hidden
                        >
                          {d.name.charAt(0)}
                        </span>
                        <span className="pp-row-copy">
                          <strong>{d.name}</strong>
                          <span>
                            {d.member_count}{" "}
                            {d.member_count === 1 ? "member" : "members"}
                          </span>
                        </span>
                        <Px name="arrow" size={12} className="pp-go" />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="pp-sub">
                    {isMe
                      ? "You haven't joined a dock yet."
                      : "No docks in common yet."}{" "}
                    <Link to="/docks" className="pp-link">
                      Browse docks <Px name="arrow" size={11} />
                    </Link>
                  </p>
                )}
              </section>

              {!isMe && shared.groups.length > 0 && (
                <section className="pp-card">
                  <h2>
                    <Px name="chat" size={14} /> Groups together
                  </h2>
                  <div className="pp-list">
                    {shared.groups.map((g, i) => (
                      <Link
                        key={g.id}
                        to={`/chats/${g.id}`}
                        className="pp-row"
                        style={{ ["--i" as string]: i }}
                      >
                        <span className="cube sm" data-tone="rose" aria-hidden>
                          <Px name="people" size={15} />
                        </span>
                        <span className="pp-row-copy">
                          <strong>{g.title ?? "Group"}</strong>
                          <span>
                            {g.members
                              .filter((m) => m.id !== me?.id)
                              .map((m) => m.display_name.split(" ")[0])
                              .join(", ")}{" "}
                            and you
                          </span>
                        </span>
                        <Px name="arrow" size={12} className="pp-go" />
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
