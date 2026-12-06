import { useEffect, useMemo, useRef, type PointerEvent as RPointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { useShallow } from "zustand/react/shallow";
import { useSession } from "../stores/session";
import { conversationTitle, previewText, useChat } from "../stores/chat";
import { useDocks } from "../stores/docks";
import { useNotifications } from "../stores/notifications";
import { useChangelog } from "../lib/changelog";
import { useFlags } from "../lib/flags";
import { useAiChats, assistantText, type AiChat, type AssistantItem } from "../lib/ai/chats";
import { useAiRuns } from "../lib/ai/runner";
import { Avatar, shortWhen, useTitle } from "./kit";
import { DockGlyph } from "./Docks";
import { useMx } from "./state";
import { ProfileNudge } from "./Connected";
import { Px, type PxName } from "./px";
import island from "../assets/island.webp";

function partOfDay(h: number) {
  if (h < 5) return "Still up";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 22) return "Good evening";
  return "Winding down";
}

function lastAssistant(c: AiChat): AssistantItem | undefined {
  for (let i = c.items.length - 1; i >= 0; i--) {
    const it = c.items[i];
    if (it.kind === "assistant") return it;
  }
  return undefined;
}

function pendingApprovals(c: AiChat) {
  let n = 0;
  for (const it of c.items)
    if (it.kind === "assistant")
      for (const p of it.parts) if (p.type === "tool" && p.confirm === "pending") n++;
  return n;
}

function firstPrompt(c: AiChat) {
  const u = c.items.find((i) => i.kind === "user");
  return u && u.kind === "user" ? u.text : "";
}

/** Stagger children in gently, the way a room fills with light. */
const rise = {
  hidden: { opacity: 0, y: 14 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.06 + i * 0.07, duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  }),
};

export function HomeScreen() {
  useTitle("Home · Mercury");
  const nav = useNavigate();
  const reduce = useReducedMotion();
  const mx = useMx();
  const flags = useFlags((s) => s.flags);
  const user = useSession((s) => s.user);
  const uid = user?.id ?? "";
  const { conversations, users } = useChat(useShallow((s) => ({ conversations: s.conversations, users: s.users })));
  const { mine, docks } = useDocks(useShallow((s) => ({ mine: s.mine, docks: s.docks })));
  const notifUnread = useNotifications((s) => s.unread);
  const changelog = useChangelog((s) => s.entries[0]);
  const aiChats = useAiChats((s) => s.chats);
  const live = useAiRuns((s) => s.live);

  useEffect(() => {
    void useChangelog.getState().load();
  }, []);

  const recent = useMemo(
    () =>
      Object.values(conversations)
        .filter((c) => c.kind !== "channel" || c.unread_count > 0)
        .sort((a, b) =>
          (b.last_message?.created_at ?? b.created_at).localeCompare(a.last_message?.created_at ?? a.created_at),
        )
        .slice(0, 4),
    [conversations],
  );
  const unread = useMemo(
    () => Object.values(conversations).reduce((n, c) => n + (c.kind === "channel" ? 0 : c.unread_count || 0), 0),
    [conversations],
  );

  const runs = useMemo(
    () =>
      [...aiChats]
        .filter((c) => !c.incognito && c.items.some((i) => i.kind === "assistant"))
        .sort((a, b) => {
          const la = live[a.id] ? 1 : 0;
          const lb = live[b.id] ? 1 : 0;
          return lb - la || b.updatedAt.localeCompare(a.updatedAt);
        }),
    [aiChats, live],
  );
  const running = Object.keys(live).length;
  const approvals = useMemo(() => aiChats.reduce((n, c) => n + pendingApprovals(c), 0), [aiChats]);
  const focus = runs[0];

  const now = new Date();
  const first = (user?.display_name ?? user?.username ?? "").split(" ")[0];
  const pills: { tone: string; icon: PxName; label: string; to: string }[] = [];
  if (unread) pills.push({ tone: "mint", icon: "chat", label: `${unread} unread`, to: "/chats" });
  if (flags.ai && running) pills.push({ tone: "lilac", icon: "spark", label: `${running} agent${running > 1 ? "s" : ""} working`, to: `/ai/${focus?.id ?? ""}` });
  if (flags.ai && approvals) pills.push({ tone: "peach", icon: "shield", label: `${approvals} waiting on you`, to: `/ai/${focus?.id ?? ""}` });
  if (notifUnread) pills.push({ tone: "rose", icon: "bell", label: `${notifUnread} in activity`, to: "/activity" });

  const line = pills.length
    ? "Here is what moved while you were away."
    : "Nothing needs you right now. Take your time.";

  // Island parallax: follows the pointer a few pixels, eased like a held breath.
  const mxv = useMotionValue(0);
  const myv = useMotionValue(0);
  const sx = useSpring(mxv, { stiffness: 60, damping: 18, mass: 0.8 });
  const sy = useSpring(myv, { stiffness: 60, damping: 18, mass: 0.8 });
  const ix = useTransform(sx, (v) => v * 14);
  const iy = useTransform(sy, (v) => v * 10);
  const cx = useTransform(sx, (v) => v * -6);
  const card = useRef<HTMLDivElement>(null);
  const onMove = (e: RPointerEvent) => {
    if (reduce || e.pointerType !== "mouse" || !card.current) return;
    const r = card.current.getBoundingClientRect();
    mxv.set((e.clientX - r.left) / r.width - 0.5);
    myv.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    mxv.set(0);
    myv.set(0);
  };

  let i = 0;
  return (
    <main className="m-page home" aria-label="Home">
      <div className="home-grid">
        <div className="home-main">
          <motion.section
            ref={card}
            className="hello-card"
            variants={rise}
            initial="hidden"
            animate="show"
            custom={i++}
            onPointerMove={onMove}
            onPointerLeave={onLeave}
          >
            <motion.div className="hello-cloud" style={{ x: cx }} aria-hidden />
            <div className="hello-copy">
              <p className="hello-when m-mono">
                {now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
              </p>
              <h1>
                {partOfDay(now.getHours())}
                {first ? `, ${first}` : ""}.
              </h1>
              <p className="hello-line">{line}</p>
              {pills.length > 0 && (
                <ul className="hello-pills">
                  {pills.map((p) => (
                    <li key={p.label}>
                      <Link to={p.to} className="tpill" data-tone={p.tone}>
                        <Px name={p.icon} size={13} />
                        {p.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <motion.img
              src={island}
              alt=""
              className="hello-island"
              style={{ x: ix, y: iy }}
              draggable={false}
              width={360}
              height={344}
            />
          </motion.section>

          <motion.div className="quick" variants={rise} initial="hidden" animate="show" custom={i++}>
            <button type="button" className="quick-tile" onClick={mx.openCompose}>
              <span className="cube" data-tone="lilac">
                <Px name="compose" size={18} />
              </span>
              <b>New message</b>
              <span>Write to a person or a group</span>
            </button>
            {flags.ai && (
              <button type="button" className="quick-tile" onClick={() => nav("/ai")}>
                <span className="cube" data-tone="sky">
                  <Px name="spark" size={18} />
                </span>
                <b>Ask an agent</b>
                <span>Describe a task, review the plan</span>
              </button>
            )}
            {flags.docks && (
              <button type="button" className="quick-tile" onClick={() => nav("/docks")}>
                <span className="cube" data-tone="mint">
                  <Px name="people" size={18} />
                </span>
                <b>Find a dock</b>
                <span>Spaces for your teams and friends</span>
              </button>
            )}
          </motion.div>

          {flags.ai && (
            <motion.section className="panel run-panel" variants={rise} initial="hidden" animate="show" custom={i++}>
              <header className="panel-head">
                <h2>{focus && live[focus.id] ? "Building now" : "Latest agent run"}</h2>
                {runs.length > 1 && (
                  <Link to="/ai" className="panel-more">
                    All runs <Px name="arrow" size={11} />
                  </Link>
                )}
              </header>
              {focus ? <RunCard chat={focus} live={!!live[focus.id]} /> : <RunEmpty />}
            </motion.section>
          )}

          <motion.section className="panel" variants={rise} initial="hidden" animate="show" custom={i++}>
            <header className="panel-head">
              <h2>Pick up where you left off</h2>
              <Link to="/chats" className="panel-more">
                Messages <Px name="arrow" size={11} />
              </Link>
            </header>
            {recent.length ? (
              <ul className="resume">
                {recent.map((c) => {
                  const peer = c.kind === "dm" ? c.members.find((m) => m.id !== uid) : undefined;
                  const title = conversationTitle(c, users, uid);
                  const who = c.last_message ? users[c.last_message.sender_id] : undefined;
                  const prev = previewText(c.last_message);
                  return (
                    <li key={c.id}>
                      <Link to={`/chats/${c.id}`} className="resume-row" data-unread={c.unread_count > 0}>
                        <Avatar user={peer} name={peer ? undefined : title} url={c.avatar_url} size={40} square={c.kind !== "dm"} />
                        <span className="resume-text">
                          <b>{title}</b>
                          <span>
                            {who && c.kind !== "dm" ? `${who.id === uid ? "You" : who.display_name.split(" ")[0]}: ` : ""}
                            {prev || "No messages yet. Say hello."}
                          </span>
                        </span>
                        <span className="resume-meta">
                          <span className="m-mono">{shortWhen(c.last_message?.created_at ?? c.created_at)}</span>
                          {c.unread_count > 0 && <span className="count">{c.unread_count}</span>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="soft-empty">
                <p>Your conversations will show up here.</p>
                <button type="button" className="m-btn m-btn-secondary" onClick={mx.openCompose}>
                  <Px name="plus" size={12} /> Start one
                </button>
              </div>
            )}
          </motion.section>
        </div>

        <aside className="home-rail" aria-label="At a glance">
          <motion.div variants={rise} initial="hidden" animate="show" custom={0}>
            <ProfileNudge />
          </motion.div>
          {flags.ai && runs.length > 0 && (
            <motion.section className="panel" variants={rise} initial="hidden" animate="show" custom={1}>
              <header className="panel-head">
                <h2>Agent runs</h2>
              </header>
              <ul className="rail-list">
                {runs.slice(0, 4).map((c) => {
                  const a = lastAssistant(c);
                  const on = !!live[c.id];
                  const state = on ? "Running" : pendingApprovals(c) ? "Needs you" : a?.status === "error" ? "Stopped" : "Done";
                  return (
                    <li key={c.id}>
                      <Link to={`/ai/${c.id}`} className="rail-row">
                        <span className="cube sm" data-tone={on ? "lilac" : state === "Needs you" ? "peach" : "mint"}>
                          <Px name={on ? "spark" : state === "Needs you" ? "shield" : "check"} size={13} />
                        </span>
                        <span className="rail-text">
                          <b>{c.title || "Untitled run"}</b>
                          <span className="m-mono">{state} · {shortWhen(c.updatedAt)}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </motion.section>
          )}

          {flags.docks && (
            <motion.section className="panel" variants={rise} initial="hidden" animate="show" custom={2}>
              <header className="panel-head">
                <h2>Your docks</h2>
                <button type="button" className="ib" aria-label="New dock" onClick={mx.openCreateDock}>
                  <Px name="plus" size={12} />
                </button>
              </header>
              {mine.length ? (
                <ul className="rail-list">
                  {mine.slice(0, 5).map((id) => {
                    const d = docks[id];
                    if (!d) return null;
                    const n = d.channels.reduce((s, ch) => s + (conversations[ch.id]?.unread_count ?? 0), 0);
                    return (
                      <li key={id}>
                        <Link to={`/docks/${id}`} className="rail-row">
                          <DockGlyph dock={d} size={30} />
                          <span className="rail-text">
                            <b>{d.name}</b>
                            <span className="m-mono">
                              {d.member_count} member{d.member_count === 1 ? "" : "s"}
                            </span>
                          </span>
                          {n > 0 && <span className="count">{n}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="soft-empty sm">
                  <p>Docks hold channels for a team or a circle of friends.</p>
                  <Link to="/docks" className="m-btn m-btn-secondary">
                    Browse docks
                  </Link>
                </div>
              )}
            </motion.section>
          )}

          {changelog && (
            <motion.section className="panel news" variants={rise} initial="hidden" animate="show" custom={3}>
              <header className="panel-head">
                <h2>New this week</h2>
                <span className="m-mono m-faint">{changelog.version}</span>
              </header>
              <Link to="/changelog" className="news-body">
                <b>{changelog.title}</b>
                <span>{changelog.summary}</span>
                <span className="panel-more">
                  Read the changelog <Px name="arrow" size={11} />
                </span>
              </Link>
            </motion.section>
          )}
        </aside>
      </div>
    </main>
  );
}

function RunCard({ chat, live }: { chat: AiChat; live: boolean }) {
  const a = lastAssistant(chat);
  const total = Math.max(a?.step?.max_steps ?? 0, a?.activity?.length ?? 0, 1);
  const done = a?.step ? a.step.step : a?.activity?.length ?? 0;
  const finished = !live && a?.status === "done";
  const segs = Math.min(Math.max(total, 5), 10);
  const filled = finished ? segs : Math.min(segs, Math.round((done / total) * segs));
  const need = pendingApprovals(chat);
  const acts = (a?.activity ?? []).slice(-3);
  const summary = a ? assistantText(a).replace(/\s+/g, " ").trim().slice(0, 180) : "";
  return (
    <div className="run">
      <div className="run-top">
        <span className="cube" data-tone={live ? "lilac" : need ? "peach" : "mint"}>
          <Px name={live ? "bolt" : need ? "shield" : "check"} size={18} />
        </span>
        <div className="run-title">
          <b>{chat.title || firstPrompt(chat).slice(0, 60) || "Agent run"}</b>
          <span className="m-mono m-faint">
            {live ? "Working" : need ? `${need} approval${need > 1 ? "s" : ""} waiting` : a?.status === "error" ? "Stopped with an error" : "Finished"}
            {a?.model ? ` · ${a.model}` : ""} · {shortWhen(chat.updatedAt)}
          </span>
        </div>
      </div>
      <div className="segs" role="progressbar" aria-valuemin={0} aria-valuemax={segs} aria-valuenow={filled} aria-label="Run progress">
        {Array.from({ length: segs }, (_, k) => (
          <i key={k} data-on={k < filled} data-now={live && k === filled} style={{ animationDelay: `${k * 50}ms` }} />
        ))}
      </div>
      {acts.length > 0 ? (
        <ol className="run-steps">
          {acts.map((s, k) => (
            <li key={`${s.at}-${k}`} data-last={k === acts.length - 1 && live}>
              <Px name={k === acts.length - 1 && live ? "clock" : "check"} size={11} />
              {s.label}
            </li>
          ))}
        </ol>
      ) : (
        summary && <p className="run-summary">{summary}</p>
      )}
      <div className="run-actions">
        <Link to={`/ai/${chat.id}`} className="m-btn m-btn-primary">
          {need ? "Review and approve" : live ? "Watch it work" : "Open run"}
          <Px name="arrow" size={12} />
        </Link>
      </div>
    </div>
  );
}

function RunEmpty() {
  return (
    <div className="run run-empty">
      <div className="segs" aria-hidden>
        {Array.from({ length: 7 }, (_, k) => (
          <i key={k} data-ghost style={{ animationDelay: `${k * 60}ms` }} />
        ))}
      </div>
      <p>
        Agents work in the open here. Give one a task, read its plan, and approve each change
        before it touches your code.
      </p>
      <Link to="/ai" className="m-btn m-btn-primary">
        Start a run <Px name="arrow" size={12} />
      </Link>
    </div>
  );
}
