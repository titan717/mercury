import { useEffect, useMemo, useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ChevronLeft,
  Copy,
  Hash,
  Link2,
  LogOut,
  Plus,
  Search,
  Settings2,
  Trash2,
  Users,
} from "lucide-react";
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
import { Avatar, Btn, Dialog, Empty, Ib, Kbd, useTitle } from "./kit";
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

export function DocksIndex() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const mine = useDocks((s) => s.mine);
  const docks = useDocks((s) => s.docks);
  const loaded = useDocks((s) => s.mineLoaded);
  const mineError = useDocks((s) => s.mineError);
  const { openCreateDock, openJoinDock } = useMx();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Dock[] | null>(null);
  const [findErr, setFindErr] = useState(false);
  const [findTry, setFindTry] = useState(0);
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
        .then((r) => {
          setFound(r);
          setFindErr(false);
        })
        .catch(() => {
          setFound([]);
          setFindErr(true);
        });
    }, 200);
    return () => clearTimeout(t);
  }, [q, findTry]);

  const myDocks = mine.map((id) => docks[id]).filter(Boolean);
  const discover = (found ?? []).filter((d) => !mine.includes(d.id));

  return (
    <div className="m-page">
      <div className="page-inner" style={{ maxWidth: 920 }}>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: 1, minWidth: 240 }}>
            <h1 className="m-page-title">Docks</h1>
            <p className="page-lede">
              Shared spaces for a team or a community: channels, members and
              roles in one place.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Btn onClick={openJoinDock}>
              <Link2 /> Join with code
            </Btn>
            <Btn tone="primary" onClick={openCreateDock}>
              <Plus /> New dock
            </Btn>
          </div>
        </div>

        <section className="section">
          <div className="section-head">
            <h2>Yours</h2>
          </div>
          {!loaded ? (
            <div className="m-dock-grid">
              {[0, 1, 2].map((i) => (
                <div key={i} className="m-dock-card" style={{ height: 120 }}>
                  <span className="skel" style={{ width: "50%" }} />
                </div>
              ))}
            </div>
          ) : myDocks.length ? (
            <div className="m-dock-grid">
              {myDocks.map((d) => (
                <DockCard
                  key={d.id}
                  d={d}
                  onOpen={() => nav(`/docks/${d.id}`)}
                />
              ))}
            </div>
          ) : mineError ? (
            <Empty
              title="Couldn't load your docks"
              action={<Btn onClick={() => void useDocks.getState().loadMine()}>Try again</Btn>}
            >
              {mineError}
            </Empty>
          ) : (
            <Empty
              title="You're not in a dock yet"
              action={
                <Btn onClick={openJoinDock}>
                  <Link2 /> Join with code
                </Btn>
              }
            >
              Paste an invite from your team, or start one with New dock. Press <Kbd>G</Kbd> <Kbd>D</Kbd> to come back here from anywhere.
            </Empty>
          )}
        </section>

        <section className="section">
          <div className="section-head">
            <h2>Discover</h2>
            <div className="m-input-wrap" style={{ width: 260 }}>
              <Search />
              <input
                className="m-input"
                style={{ height: 30 }}
                placeholder="Search public docks"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search public docks"
              />
            </div>
          </div>
          {found === null ? (
            <div className="m-dock-grid" aria-busy="true" aria-label="Loading public docks">
              {[0, 1, 2].map((i) => (
                <div key={i} className="m-dock-card" style={{ height: 120 }}>
                  <span className="skel" style={{ width: "50%" }} />
                </div>
              ))}
            </div>
          ) : findErr ? (
            <div className="error" role="alert">
              Couldn't load public docks. Check your connection.{" "}
              <button type="button" className="m-link" onClick={() => setFindTry((n) => n + 1)}>
                Try again
              </button>
            </div>
          ) : discover.length ? (
            <div className="m-dock-grid">
              {discover.map((d) => (
                <DockCard
                  key={d.id}
                  d={d}
                  onOpen={() => nav(`/docks/${d.id}`)}
                  join
                />
              ))}
            </div>
          ) : (
            <p className="m-faint" style={{ fontSize: 13 }}>
              {q
                ? `No public dock matches “${q}”.`
                : "No public docks to show right now."}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function DockCard({
  d,
  onOpen,
  join,
}: {
  d: Dock;
  onOpen: () => void;
  join?: boolean;
}) {
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  return (
    <div className="m-dock-card" role="group" aria-label={d.name}>
      <button
        type="button"
        onClick={onOpen}
        style={{ display: "grid", gap: 10, textAlign: "left" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <DockGlyph dock={d} size={32} />
          <div style={{ minWidth: 0 }}>
            <h3>{d.name}</h3>
            <span className="m-mono m-faint">/{d.handle}</span>
          </div>
        </div>
        <p>{d.description || "No description yet."}</p>
      </button>
      <div className="foot">
        <span className="m-mono m-faint">
          <Users size={12} style={{ verticalAlign: -1 }} /> {d.member_count} ·{" "}
          {d.visibility}
        </span>
        {join ? (
          <Btn
            tone="primary"
            busy={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const j = await useDocks.getState().join(d.id);
                toast.success(`Joined ${j.name}`);
                nav(`/docks/${j.id}`);
              } catch (e) {
                toast.error(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Join
          </Btn>
        ) : (
          d.my_role && <span className="pill">{d.my_role}</span>
        )}
      </div>
    </div>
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
            <ChevronLeft />
          </Ib>
          <DockGlyph dock={dock} size={24} />
          <h1>{dock.name}</h1>
          {role && (
            <Ib label="Dock settings" onClick={() => setManage(true)}>
              <Settings2 />
            </Ib>
          )}
        </header>
        <div className="pane-body" style={{ paddingTop: 10 }}>
          {dock.description && (
            <p
              className="m-dim"
              style={{ margin: "0 18px 14px", fontSize: 13 }}
            >
              {dock.description}
            </p>
          )}
          <div className="side-label" style={{ padding: "0 18px" }}>
            Channels
            {isStaff(role) && (
              <Ib label="Add channel" onClick={() => setManage(true)}>
                <Plus />
              </Ib>
            )}
          </div>
          {dock.channels.map((c) => {
            const unread = (conversations[c.id]?.unread_count ?? 0) > 0;
            return (
              <Link
                key={c.id}
                to={`/docks/${dock.id}/${c.id}`}
                className="channel"
                aria-current={c.id === channelId ? "page" : undefined}
                data-unread={unread}
              >
                <span className="hash">#</span>
                <span className="label" style={{ flex: 1 }}>
                  {c.name}
                </span>
                {unread && (
                  <span className="count">
                    {conversations[c.id]!.unread_count}
                  </span>
                )}
              </Link>
            );
          })}
          {!dock.channels.length && (
            <p className="m-faint" style={{ margin: "6px 18px", fontSize: 13 }}>
              No channels yet.
            </p>
          )}
          <div
            className="side-label"
            style={{ padding: "0 18px", marginTop: 18 }}
          >
            About
          </div>
          <p
            className="m-mono m-faint"
            style={{ margin: "4px 18px", lineHeight: 1.8 }}
          >
            /{dock.handle}
            <br />
            {dock.member_count} members · {dock.visibility}
            {role ? (
              <>
                <br />
                you are {role}
              </>
            ) : null}
          </p>
          {!role && (
            <div style={{ margin: "14px 18px" }}>
              <Btn tone="primary" block busy={busy} onClick={() => void join()}>
                Join {dock.name}
              </Btn>
            </div>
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
                <ChevronLeft />
              </Ib>
              <Hash size={16} className="m-faint" />
              <div className="title-block">
                <h2>{channel.name}</h2>
                {channel.topic && <span className="sub">{channel.topic}</span>}
              </div>
              <Ib label="Members" onClick={() => setManage(true)}>
                <Users />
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
          <Empty
            title={dock.channels.length ? "Pick a channel" : "No channels yet"}
          >
            {isStaff(role)
              ? "Add one from dock settings."
              : "Channels will show up here."}
          </Empty>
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
                  <Trash2 />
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
                    <Copy /> Copy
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
                <Link2 /> Create invite link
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
                  <Trash2 />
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
                  <LogOut /> Leave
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
                  <Trash2 /> Delete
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
