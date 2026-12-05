import { useEffect, useMemo, useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Px } from "./px";
import type { Dock, DockRole } from "@shared";
import { api, errorMessage } from "../lib/api";
import {
  channelReadOnly,
  inviteLink,
  isStaff,
  useDocks,
} from "../stores/docks";
import { useChat } from "../stores/chat";
import { useSession } from "../stores/session";
import { toast } from "../stores/toast";
import { Avatar, Btn, Dialog, Empty, Ib, useTitle } from "./kit";
import { Thread } from "./Thread";
import { useMx } from "./state";

const handleOf = (name: string) =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);

export function DockGlyph({
  dock,
  size = 18,
}: {
  dock: Pick<Dock, "name" | "icon_url">;
  size?: number;
}) {
  return <Avatar name={dock.name} url={dock.icon_url} size={size} square />;
}

/* ---------- /docks ---------- */

const DOCK_TONES = ["sky", "mint", "peach", "rose", "lilac"] as const;
export function dockTone(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return DOCK_TONES[h % DOCK_TONES.length];
}

export function DocksIndex() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const mine = useDocks((s) => s.mine);
  const docks = useDocks((s) => s.docks);
  const loaded = useDocks((s) => s.mineLoaded);
  const { openCreateDock, openJoinDock } = useMx();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Dock[] | null>(null);
  useTitle("Docks");

  useEffect(() => {
    void useDocks.getState().loadMine();
  }, []);

  // Invite links land here as /docks?join=CODE.
  useEffect(() => {
    const code = params.get("join");
    if (!code) return;
    setParams({}, { replace: true });
    useDocks
      .getState()
      .joinByCode(code)
      .then((d) => {
        toast.success(`Joined ${d.name}`);
        nav(`/docks/${d.id}`);
      })
      .catch((e) => toast.error(errorMessage(e)));
  }, [params, setParams, nav]);

  useEffect(() => {
    const t = setTimeout(() => {
      api("GET /v1/docks/discover", { query: q.trim() ? { q: q.trim() } : {} })
        .then(setFound)
        .catch(() => setFound([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const myDocks = mine.map((id) => docks[id]).filter(Boolean);
  const discover = (found ?? []).filter((d) => !mine.includes(d.id));
  const people = myDocks.reduce((n, d) => n + (d.member_count ?? 0), 0);

  return (
    <div className="m-page vx-page">
      <div className="vx-inner">
        <header className="vx-hero">
          <div className="vx-hero-copy">
            <span className="vx-kicker">
              <Px name="people" size={13} /> Docks
            </span>
            <h1>Places to gather</h1>
            <p>
              A dock is a shared space for a team or a community, with channels, members and roles. Start your own
              or wander into a public one.
            </p>
            <div className="vx-hero-actions">
              <Btn tone="primary" onClick={openCreateDock}>
                <Px name="plus" size={14} /> New dock
              </Btn>
              <Btn onClick={openJoinDock}>
                <Px name="link" size={14} /> Join with code
              </Btn>
            </div>
          </div>
          <DockIsland docks={myDocks} />
        </header>

        {loaded && myDocks.length > 0 && (
          <div className="vx-stats" aria-label="Your docks at a glance">
            <span>
              <b>{myDocks.length}</b> {myDocks.length === 1 ? "dock" : "docks"}
            </span>
            <span>
              <b>{people}</b> seats across them
            </span>
            <span>
              <b>{myDocks.filter((d) => d.my_role === "owner").length}</b> you run
            </span>
          </div>
        )}

        <section className="vx-section">
          <div className="vx-section-head">
            <h2>Yours</h2>
          </div>
          {!loaded ? (
            <div className="dock-grid">
              {[0, 1, 2].map((i) => (
                <div key={i} className="dock-card dock-skel">
                  <span className="skel" style={{ width: "40%" }} />
                  <span className="skel" style={{ width: "80%" }} />
                </div>
              ))}
            </div>
          ) : myDocks.length ? (
            <div className="dock-grid">
              {myDocks.map((d, i) => (
                <DockCard key={d.id} d={d} i={i} onOpen={() => nav(`/docks/${d.id}`)} />
              ))}
            </div>
          ) : (
            <div className="vx-empty">
              <span className="cube" data-tone="peach" aria-hidden>
                <Px name="people" size={20} />
              </span>
              <div>
                <strong>No docks yet</strong>
                <span>Create one for your team, or join a public dock below. No rush.</span>
              </div>
              <Btn tone="primary" onClick={openCreateDock}>
                New dock
              </Btn>
            </div>
          )}
        </section>

        <section className="vx-section">
          <div className="vx-section-head">
            <h2>Discover</h2>
            <label className="vx-search">
              <Px name="search" size={14} />
              <input
                placeholder="Search public docks"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search public docks"
              />
            </label>
          </div>
          {found === null ? (
            <div className="dock-grid">
              <div className="dock-card dock-skel">
                <span className="skel" style={{ width: "40%" }} />
                <span className="skel" style={{ width: "80%" }} />
              </div>
            </div>
          ) : discover.length ? (
            <div className="dock-grid">
              {discover.map((d, i) => (
                <DockCard key={d.id} d={d} i={i} onOpen={() => nav(`/docks/${d.id}`)} join />
              ))}
            </div>
          ) : (
            <p className="vx-note">
              {q ? `No public dock matches “${q}”. Try a shorter word.` : "No public docks to show right now."}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

/** Header art: one block per dock, stacked into a little floating island. */
function DockIsland({ docks }: { docks: Dock[] }) {
  const spots = [
    [14, 40],
    [108, 30],
    [62, 70],
    [62, 2],
    [124, 84],
  ];
  const fill = ["lilac", "mint", "sky", "peach", "rose"];
  return (
    <div className="dock-island" aria-hidden>
      <span className="di-base" />
      {spots.map(([x, y], i) => {
        const d = docks[i];
        return (
          <span
            key={i}
            className={d ? "di-block" : "di-block sm"}
            data-tone={d ? dockTone(d.name) : fill[i]}
            style={{ left: x, top: y, ["--d" as string]: `${i * -1.1}s` }}
          >
            {d ? d.name.trim().charAt(0).toUpperCase() : ""}
          </span>
        );
      })}
    </div>
  );
}

function DockCard({ d, i, onOpen, join }: { d: Dock; i: number; onOpen: () => void; join?: boolean }) {
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(false);
  const tone = dockTone(d.name);
  return (
    <article className="dock-card" data-tone={tone} style={{ ["--i" as string]: i }} aria-label={d.name}>
      <button type="button" className="dock-open" onClick={onOpen}>
        <span className="dock-cover" aria-hidden>
          <span className="dock-cube">
            {d.icon_url ? <img src={d.icon_url} alt="" /> : d.name.trim().charAt(0).toUpperCase()}
          </span>
        </span>
        <span className="dock-name">
          <strong>{d.name}</strong>
          <span className="m-mono">/{d.handle}</span>
        </span>
        <span className="dock-desc">{d.description || "No description yet."}</span>
      </button>
      <div className="dock-foot">
        <span className="dock-meta">
          <Px name="people" size={12} bevel={false} /> {d.member_count}
          <span className="dot" />
          <Px name={d.visibility === "private" ? "shield" : "eye"} size={12} bevel={false} /> {d.visibility}
        </span>
        {join ? (
          <button
            type="button"
            className="dock-join"
            data-done={joined || undefined}
            disabled={busy || joined}
            onClick={async () => {
              setBusy(true);
              try {
                const j = await useDocks.getState().join(d.id);
                setJoined(true);
                toast.success(`Joined ${j.name}`);
                setTimeout(() => nav(`/docks/${j.id}`), 520);
              } catch (e) {
                toast.error(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Px name={joined ? "check" : "plus"} size={12} bevel={false} />
            {joined ? "Joined" : busy ? "Joining…" : "Join"}
          </button>
        ) : (
          d.my_role && <span className="dock-role" data-role={d.my_role}>{d.my_role}</span>
        )}
      </div>
    </article>
  );
}

/* ---------- /docks/:id/:channelId ---------- */

export function DockScreen() {
  const { id = "", channelId } = useParams();
  const nav = useNavigate();
  const dock = useDocks((s) => s.docks[id]);
  const conversations = useChat((s) => s.conversations);
  const [missing, setMissing] = useState(false);
  const [manage, setManage] = useState(false);
  const [busy, setBusy] = useState(false);
  useTitle(
    dock
      ? channelId
        ? `#${dock.channels.find((c) => c.id === channelId)?.name ?? ""} · ${dock.name}`
        : dock.name
      : "",
  );

  useEffect(() => {
    setMissing(false);
    void useDocks
      .getState()
      .loadDock(id)
      .then((d) => !d && setMissing(true));
  }, [id]);

  if (missing && !dock)
    return (
      <div className="main">
        <Empty
          title="Dock not found"
          action={<Btn onClick={() => nav("/docks")}>All docks</Btn>}
        >
          It may be private, or it was deleted.
        </Empty>
      </div>
    );
  if (!dock)
    return (
      <div className="main">
        <div className="m-empty">
          <span className="skel" style={{ width: 160 }} />
        </div>
      </div>
    );

  const first = dock.channels[0];
  if (
    !channelId &&
    first &&
    typeof window !== "undefined" &&
    window.innerWidth >= 900
  )
    return <Navigate to={`/docks/${id}/${first.id}`} replace />;
  const channel = dock.channels.find((c) => c.id === channelId);
  const role = dock.my_role;
  const readOnly = channelReadOnly(channel, role);

  const join = async () => {
    setBusy(true);
    try {
      await useDocks.getState().join(dock.id);
      toast.success(`Joined ${dock.name}`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="main" data-split={channelId ? "detail" : "list"}>
      <section
        className="pane pane-list"
        aria-label={`${dock.name} channels`}
        style={{ width: 260 }}
      >
        <header className="pane-head">
          <Ib label="All docks" className="back" onClick={() => nav("/docks")}>
            <Px name="back" />
          </Ib>
          <DockGlyph dock={dock} size={24} />
          <h1>{dock.name}</h1>
          {role && (
            <Ib label="Dock settings" onClick={() => setManage(true)}>
              <Px name="settings" />
            </Ib>
          )}
        </header>
        <div className="pane-body dock-side" data-tone={dockTone(dock.name)}>
          <div className="dock-badge">
            <span className="dock-badge-cover" aria-hidden />
            <span className="dock-cube">
              {dock.icon_url ? <img src={dock.icon_url} alt="" /> : dock.name.trim().charAt(0).toUpperCase()}
            </span>
            <span className="m-mono dock-badge-handle">/{dock.handle}</span>
            {dock.description && <p>{dock.description}</p>}
            <span className="dock-meta">
              <Px name="people" size={12} bevel={false} /> {dock.member_count} members
              <span className="dot" />
              <Px name={dock.visibility === "private" ? "shield" : "eye"} size={12} bevel={false} />{" "}
              {dock.visibility}
            </span>
            {role ? (
              <span className="dock-role" data-role={role}>
                You are {role}
              </span>
            ) : (
              <Btn tone="primary" block busy={busy} onClick={() => void join()}>
                Join {dock.name}
              </Btn>
            )}
          </div>
          <div className="side-label" style={{ padding: "0 18px" }}>
            Channels
            {isStaff(role) && (
              <Ib label="Add channel" onClick={() => setManage(true)}>
                <Px name="plus" />
              </Ib>
            )}
          </div>
          <nav className="dock-channels" aria-label="Channels">
            {dock.channels.map((c, i) => {
              const unread = (conversations[c.id]?.unread_count ?? 0) > 0;
              return (
                <Link
                  key={c.id}
                  to={`/docks/${dock.id}/${c.id}`}
                  className="dock-chan"
                  aria-current={c.id === channelId ? "page" : undefined}
                  data-unread={unread || undefined}
                  style={{ ["--i" as string]: i }}
                >
                  <span className="dock-chan-hash" aria-hidden>
                    <Px name="hash" size={13} bevel={false} />
                  </span>
                  <span className="label">{c.name}</span>
                  {unread && <span className="count">{conversations[c.id]!.unread_count}</span>}
                </Link>
              );
            })}
          </nav>
          {!dock.channels.length && (
            <p className="m-faint" style={{ margin: "6px 18px", fontSize: 13 }}>
              No channels yet.
            </p>
          )}
        </div>
      </section>
      <section className="pane pane-detail" aria-label="Channel">
        {channel ? (
          <>
            <header className="pane-head">
              <Ib
                label="Channels"
                className="back"
                onClick={() => nav(`/docks/${dock.id}`)}
              >
                <Px name="back" />
              </Ib>
              <Px name="hash" size={16} className="m-faint" />
              <div className="title-block">
                <h2>{channel.name}</h2>
                {channel.topic && <span className="sub">{channel.topic}</span>}
              </div>
              <Ib label="Members" onClick={() => setManage(true)}>
                <Px name="people" />
              </Ib>
            </header>
            <Thread
              key={channel.id}
              conversationId={channel.id}
              readOnly={readOnly}
              placeholder={`Message #${channel.name}`}
              intro={
                <>
                  <span
                    className="dock-glyph"
                    style={{
                      width: 44,
                      height: 44,
                      fontSize: 18,
                      borderRadius: 10,
                    }}
                  >
                    #
                  </span>
                  <h3>Welcome to #{channel.name}</h3>
                  <p className="m-faint" style={{ fontSize: 13 }}>
                    {channel.topic ||
                      `The start of #${channel.name} in ${dock.name}.`}
                  </p>
                </>
              }
            />
          </>
        ) : (
          <div className="dock-pick" data-tone={dockTone(dock.name)}>
            <div className="dock-pick-art" aria-hidden>
              <span className="di-block" style={{ left: 34, top: 0, ["--d" as string]: "0s" }}>
                <Px name="hash" size={20} />
              </span>
              <span className="di-block sm" data-tone="lilac" style={{ left: 0, top: 46, ["--d" as string]: "-1.4s" }} />
              <span className="di-block sm" data-tone="mint" style={{ left: 78, top: 50, ["--d" as string]: "-2.6s" }} />
            </div>
            <strong>{dock.channels.length ? "Pick a channel to drop in" : "No channels yet"}</strong>
            <span>
              {dock.channels.length
                ? "Conversations in " + dock.name + " live in channels. Take your time, nothing here is going anywhere."
                : isStaff(role)
                  ? "Add one from dock settings."
                  : "Channels will show up here once the hosts add them."}
            </span>
          </div>
        )}
      </section>
      {manage && <ManageDock dock={dock} onClose={() => setManage(false)} />}
    </div>
  );
}

/* ---------- Manage ---------- */

function ManageDock({ dock, onClose }: { dock: Dock; onClose: () => void }) {
  const nav = useNavigate();
  const uid = useSession((s) => s.user?.id ?? "");
  const members = useDocks((s) => s.members[dock.id]);
  const staff = isStaff(dock.my_role);
  const [tab, setTab] = useState<"members" | "invite" | "channels" | "general">(
    "members",
  );
  const [code, setCode] = useState<string | null>(null);
  const [chName, setChName] = useState("");
  const [chTopic, setChTopic] = useState("");
  const [name, setName] = useState(dock.name);
  const [desc, setDesc] = useState(dock.description);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void useDocks
      .getState()
      .loadMembers(dock.id)
      .catch(() => {});
  }, [dock.id]);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast.success(ok);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    ["members", "Members"],
    ["invite", "Invite"],
    ...(staff ? [["channels", "Channels"]] : []),
    ["general", staff ? "General" : "Leave"],
  ] as const;

  return (
    <Dialog title={dock.name} onClose={onClose} width={560}>
      <nav className="m-settings-nav" style={{ marginTop: -6 }}>
        {tabs.map(([k, l]) => (
          <a
            key={k}
            href={`#${k}`}
            aria-current={tab === k ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault();
              setTab(k as typeof tab);
            }}
          >
            {l}
          </a>
        ))}
      </nav>
      {tab === "members" && (
        <div className="lined" style={{ marginTop: -6 }}>
          {(members ?? []).map((m) => (
            <div
              key={m.user.id}
              className="m-person"
              style={{ padding: "10px 0" }}
            >
              <Avatar user={m.user} size={30} />
              <div className="row-main">
                <b>
                  {m.user.id === uid
                    ? `${m.user.display_name} (you)`
                    : m.user.display_name}
                </b>
                <span className="m-mono m-faint">@{m.user.username}</span>
              </div>
              {dock.my_role === "owner" && m.role !== "owner" ? (
                <select
                  className="m-input"
                  style={{ width: 110, height: 30 }}
                  value={m.role}
                  aria-label={`Role for ${m.user.display_name}`}
                  onChange={(e) =>
                    void run(
                      () =>
                        useDocks
                          .getState()
                          .setRole(
                            dock.id,
                            m.user.id,
                            e.target.value as DockRole,
                          ),
                      "Role updated",
                    )
                  }
                >
                  <option value="admin">admin</option>
                  <option value="member">member</option>
                </select>
              ) : (
                <span
                  className="pill"
                  data-tone={m.role === "owner" ? "ember" : undefined}
                >
                  {m.role}
                </span>
              )}
              {staff && m.role !== "owner" && m.user.id !== uid && (
                <Ib
                  label={`Remove ${m.user.display_name}`}
                  onClick={() =>
                    window.confirm(
                      `Remove ${m.user.display_name} from ${dock.name}?`,
                    ) &&
                    void run(
                      () => useDocks.getState().kick(dock.id, m.user.id),
                      "Removed",
                    )
                  }
                >
                  <Px name="trash" />
                </Ib>
              )}
            </div>
          ))}
          {!members && <p className="m-faint">Loading members</p>}
        </div>
      )}
      {tab === "invite" && (
        <div className="form-grid">
          <p className="m-dim" style={{ margin: 0 }}>
            {dock.visibility === "public"
              ? "Anyone can find and join this dock. An invite link skips the search."
              : "This dock is private. People need an invite link or code to join."}
          </p>
          {code ? (
            <div className="m-field">
              <span>Invite link</span>
              <div className="m-input-wrap">
                <input
                  className="m-input m-mono"
                  readOnly
                  value={inviteLink(code)}
                  onFocus={(e) => e.currentTarget.select()}
                  style={{ fontSize: 12.5, paddingRight: 90 }}
                />
                <span className="input-end">
                  <Btn
                    tone="ghost"
                    onClick={() => {
                      void navigator.clipboard?.writeText(inviteLink(code));
                      toast.success("Link copied");
                    }}
                  >
                    <Px name="copy" /> Copy
                  </Btn>
                </span>
              </div>
              <span className="hint">
                Code <span className="m-mono">{code}</span>
              </span>
            </div>
          ) : (
            <div>
              <Btn
                tone="primary"
                busy={busy}
                onClick={() =>
                  void run(async () =>
                    setCode(await useDocks.getState().invite(dock.id)),
                  )
                }
              >
                <Px name="link" /> Create invite link
              </Btn>
            </div>
          )}
        </div>
      )}
      {tab === "channels" && staff && (
        <div className="form-grid">
          <div className="lined">
            {dock.channels.map((c) => (
              <div key={c.id} className="m-person" style={{ padding: "8px 0" }}>
                <span className="m-mono m-faint">#</span>
                <div className="row-main">
                  <b>{c.name}</b>
                  {c.topic && (
                    <span className="m-faint" style={{ fontSize: 12.5 }}>
                      {c.topic}
                    </span>
                  )}
                </div>
                <Ib
                  label={`Delete #${c.name}`}
                  onClick={() =>
                    window.confirm(`Delete #${c.name} and its messages?`) &&
                    void run(
                      () => useDocks.getState().deleteChannel(dock.id, c.id),
                      "Channel deleted",
                    )
                  }
                >
                  <Px name="trash" />
                </Ib>
              </div>
            ))}
          </div>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              const n = handleOf(chName);
              if (!n) return;
              void run(async () => {
                const ch = await useDocks
                  .getState()
                  .addChannel(dock.id, n, chTopic.trim() || undefined);
                setChName("");
                setChTopic("");
                onClose();
                nav(`/docks/${dock.id}/${ch.id}`);
              }, `#${n} created`);
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1.4fr",
                gap: 8,
              }}
            >
              <label className="m-field">
                <span>New channel</span>
                <div className="m-input-wrap">
                  <span className="input-prefix">#</span>
                  <input
                    className="m-input with-prefix"
                    value={chName}
                    onChange={(e) => setChName(e.target.value)}
                    placeholder="design"
                  />
                </div>
              </label>
              <label className="m-field">
                <span>Topic</span>
                <input
                  className="m-input"
                  value={chTopic}
                  onChange={(e) => setChTopic(e.target.value)}
                  placeholder="Optional"
                />
              </label>
            </div>
            <div>
              <Btn
                type="submit"
                tone="primary"
                disabled={!handleOf(chName)}
                busy={busy}
              >
                Add channel
              </Btn>
            </div>
          </form>
        </div>
      )}
      {tab === "general" && (
        <div className="form-grid">
          {staff && (
            <form
              className="form-grid"
              onSubmit={(e) => {
                e.preventDefault();
                void run(
                  () =>
                    useDocks.getState().update(dock.id, {
                      name: name.trim(),
                      description: desc.trim(),
                    }),
                  "Saved",
                );
              }}
            >
              <label className="m-field">
                <span>Name</span>
                <input
                  className="m-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="m-field">
                <span>Description</span>
                <input
                  className="m-input"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="What this dock is for"
                />
              </label>
              <div>
                <Btn
                  type="submit"
                  tone="primary"
                  busy={busy}
                  disabled={!name.trim()}
                >
                  Save
                </Btn>
              </div>
            </form>
          )}
          <div
            className="set-card"
            style={{ borderColor: "rgba(244,80,94,.25)" }}
          >
            {dock.my_role !== "owner" ? (
              <div className="set-row">
                <div className="row-main">
                  <b>Leave {dock.name}</b>
                  <span>
                    You can rejoin a public dock later. Private docks need a new
                    invite.
                  </span>
                </div>
                <Btn
                  tone="danger"
                  busy={busy}
                  onClick={() =>
                    window.confirm(`Leave ${dock.name}?`) &&
                    void run(
                      async () => (
                        await useDocks.getState().leave(dock.id),
                        onClose(),
                        nav("/docks")
                      ),
                      "Left dock",
                    )
                  }
                >
                  <Px name="logout" /> Leave
                </Btn>
              </div>
            ) : (
              <div className="set-row">
                <div className="row-main">
                  <b>Delete dock</b>
                  <span>
                    Removes every channel and message for all members. This
                    can't be undone.
                  </span>
                </div>
                <Btn
                  tone="danger"
                  busy={busy}
                  onClick={() =>
                    window.prompt(
                      `Type ${dock.handle} to delete this dock.`,
                    ) === dock.handle &&
                    void run(
                      async () => (
                        await useDocks.getState().remove(dock.id),
                        onClose(),
                        nav("/docks")
                      ),
                      "Dock deleted",
                    )
                  }
                >
                  <Px name="trash" /> Delete
                </Btn>
              </div>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}

/* ---------- Create / join dialogs ---------- */

export function CreateDockDialog({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [touched, setTouched] = useState(false);
  const [desc, setDesc] = useState("");
  const [vis, setVis] = useState<"public" | "private">("private");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const h = touched ? handle : handleOf(name);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !h) return;
    setBusy(true);
    setErr(null);
    try {
      const d = await useDocks.getState().create({
        name: name.trim(),
        handle: h,
        description: desc.trim() || undefined,
        visibility: vis,
      });
      onClose();
      toast.success(`${d.name} is ready`);
      nav(`/docks/${d.id}`);
    } catch (e2) {
      setErr(errorMessage(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title="New dock" onClose={onClose} width={480}>
      <form className="form-grid" onSubmit={submit} id="create-dock">
        <label className="m-field">
          <span>Name</span>
          <input
            className="m-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Design team"
            data-autofocus
          />
        </label>
        <label className="m-field">
          <span>Handle</span>
          <div className="m-input-wrap">
            <span className="input-prefix">/</span>
            <input
              className="m-input with-prefix"
              value={h}
              onChange={(e) => {
                setTouched(true);
                setHandle(handleOf(e.target.value));
              }}
              placeholder="design-team"
            />
          </div>
          <span className="hint">
            Used in links. Lowercase letters, numbers and dashes.
          </span>
        </label>
        <label className="m-field">
          <span>Description</span>
          <input
            className="m-input"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Optional"
          />
        </label>
        <div className="m-field">
          <span>Who can join</span>
          <div
            className="seg"
            role="radiogroup"
            aria-label="Visibility"
            style={{ width: "fit-content" }}
          >
            <button
              type="button"
              role="radio"
              aria-checked={vis === "private"}
              aria-pressed={vis === "private"}
              onClick={() => setVis("private")}
            >
              Invite only
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={vis === "public"}
              aria-pressed={vis === "public"}
              onClick={() => setVis("public")}
            >
              Anyone
            </button>
          </div>
          <span className="hint">
            {vis === "private"
              ? "Hidden from Discover. People join with an invite link."
              : "Listed in Discover. Anyone on this server can join."}
          </span>
        </div>
        {err && (
          <div className="error" role="alert">
            {err}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Btn tone="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            type="submit"
            tone="primary"
            busy={busy}
            disabled={!name.trim() || !h}
          >
            Create dock
          </Btn>
        </div>
      </form>
    </Dialog>
  );
}

export function JoinDockDialog({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const parsed = useMemo(() => {
    const m = code.match(/[?&]join=([^&\s]+)/);
    return (m ? decodeURIComponent(m[1]) : code).trim();
  }, [code]);
  return (
    <Dialog title="Join a dock" onClose={onClose} width={440}>
      <form
        className="form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!parsed) return;
          setBusy(true);
          setErr(null);
          try {
            const d = await useDocks.getState().joinByCode(parsed);
            onClose();
            toast.success(`Joined ${d.name}`);
            nav(`/docks/${d.id}`);
          } catch (e2) {
            setErr(errorMessage(e2));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="m-field">
          <span>Invite link or code</span>
          <input
            className="m-input m-mono"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Paste the link someone sent you"
            data-autofocus
          />
        </label>
        {err && (
          <div className="error" role="alert">
            {err}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Btn tone="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn type="submit" tone="primary" busy={busy} disabled={!parsed}>
            Join
          </Btn>
        </div>
      </form>
    </Dialog>
  );
}
