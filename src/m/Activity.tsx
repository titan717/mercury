import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FriendRequests } from "./FriendRequests";
import { useNavigate } from "react-router-dom";
import type { NotificationItem } from "@shared";
import { useNotifications } from "../stores/notifications";
import { useCalls, startCall, type CallRecord } from "../stores/calls";
import { NOTIF_TABS, groupNotifications, matchesTab, notifHref, type NotifTab } from "../lib/notifications";
import { toast } from "../stores/toast";
import { errorMessage } from "../lib/api";
import { Avatar, Btn, Ib, shortWhen, useTitle } from "./kit";
import { Px, type PxName } from "./px";

const KIND: Record<NotificationItem["kind"], { icon: PxName; tone: string; label: string }> = {
  mention: { icon: "chat", tone: "sky", label: "Mention" },
  message: { icon: "chat", tone: "lilac", label: "Message" },
  reaction: { icon: "heart", tone: "rose", label: "Reaction" },
  invite: { icon: "people", tone: "peach", label: "Invite" },
  call: { icon: "phone", tone: "mint", label: "Call" },
  system: { icon: "info", tone: "lilac", label: "Mercury" },
};

const TAB_ICON: Record<NotifTab, PxName> = { all: "activity", mentions: "chat", calls: "phone", docks: "people" };

const EMPTY: Record<NotifTab, [string, string]> = {
  all: ["You're all caught up", "Mentions, invites and calls land here. Go make something, we'll keep watch."],
  mentions: ["No mentions", "When someone @mentions you, it shows up here."],
  calls: ["No call activity", "Missed calls show up here."],
  docks: ["Nothing from docks", "Invites and replies from your docks show up here."],
};

export function ActivityScreen() {
  const s = useNotifications();
  const nav = useNavigate();
  const [tab, setTab] = useState<NotifTab>("all");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [leaving, setLeaving] = useState<string[]>([]);
  useTitle("Activity");

  useEffect(() => {
    void useNotifications.getState().load();
  }, []);

  const items = s.items.filter((n) => matchesTab(n, tab));
  const groups = groupNotifications(items);
  const unread = s.items.filter((n) => !n.read_at).length;
  const mentions = s.items.filter((n) => !n.read_at && n.kind === "mention").length;
  const calls = s.items.filter((n) => !n.read_at && n.kind === "call").length;
  const idx = NOTIF_TABS.findIndex((t) => t.id === tab);
  const countFor = (t: NotifTab) => s.items.filter((n) => !n.read_at && matchesTab(n, t)).length;

  const open = (n: NotificationItem) => {
    if (!n.read_at) void s.markRead([n.id]);
    const href = notifHref(n);
    if (href) nav(href);
  };
  const remove = (id: string) => {
    setLeaving((l) => [...l, id]);
    setTimeout(() => {
      void s.remove(id);
      setLeaving((l) => l.filter((x) => x !== id));
    }, 220);
  };

  let row = 0;
  return (
    <div className="m-page vx-page">
      <div className="vx-inner act-inner">
        <header className="vx-hero">
          <div className="vx-hero-copy">
            <span className="vx-kicker">
              <Px name="activity" size={13} /> Activity
            </span>
            <h1>{unread ? "A few things for you" : "All quiet"}</h1>
            <p>
              {unread
                ? `${unread} new since you last looked. Open one to jump straight to it, or clear them all when you're ready.`
                : "Everything that needs you lands here, newest first. Nothing is waiting right now."}
            </p>
            {unread > 0 && (
              <div className="vx-hero-actions">
                <Btn onClick={() => void s.markRead()}>
                  <Px name="check" size={14} /> Mark all read
                </Btn>
              </div>
            )}
          </div>
          <div className="act-bell" data-ring={unread > 0 || undefined} aria-hidden>
            <span className="act-bell-wave" />
            <span className="act-bell-cube">
              <Px name="bell" size={30} />
            </span>
            {unread > 0 && <span className="act-bell-count">{unread}</span>}
          </div>
        </header>

        <div className="vx-stats" aria-label="Unread summary">
          <span>
            <b>{unread}</b> unread
          </span>
          <span>
            <b>{mentions}</b> {mentions === 1 ? "mention" : "mentions"}
          </span>
          <span>
            <b>{calls}</b> missed {calls === 1 ? "call" : "calls"}
          </span>
        </div>

        <FriendRequests hideWhenEmpty />

        <div
          className="plug-tabs act-tabs"
          role="tablist"
          aria-label="Filter activity"
          style={{ "--i": idx, "--n": NOTIF_TABS.length } as CSSProperties}
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            const n = (idx + (e.key === "ArrowRight" ? 1 : NOTIF_TABS.length - 1)) % NOTIF_TABS.length;
            setTab(NOTIF_TABS[n].id);
            tabRefs.current[n]?.focus();
          }}
        >
          <span className="plug-tab-ink" aria-hidden />
          {NOTIF_TABS.map((t, i) => {
            const c = countFor(t.id);
            return (
              <button
                key={t.id}
                ref={(el) => (tabRefs.current[i] = el)}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                tabIndex={tab === t.id ? 0 : -1}
                className="plug-tab"
                onClick={() => setTab(t.id)}
              >
                <Px name={TAB_ICON[t.id]} size={15} /> {t.label}
                {c > 0 && <span className="act-tab-count">{c}</span>}
              </button>
            );
          })}
        </div>

        <div key={tab} className="act-list" role="tabpanel">
          {s.unavailable ? (
            <ActEmpty title="Activity isn't on this server yet" tone="peach">
              Your server doesn't serve notifications. Messages and calls still work.
            </ActEmpty>
          ) : !s.loaded ? (
            <div className="act-day">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="act-card act-skel">
                  <span className="skel" style={{ width: 40, height: 40, borderRadius: 13 }} />
                  <span style={{ display: "grid", gap: 8, flex: 1 }}>
                    <span className="skel" style={{ width: "35%" }} />
                    <span className="skel" style={{ width: "70%" }} />
                  </span>
                </div>
              ))}
            </div>
          ) : !items.length ? (
            <ActEmpty title={EMPTY[tab][0]} tone="mint">
              {EMPTY[tab][1]}
            </ActEmpty>
          ) : (
            groups.map((g) => (
              <section key={g.label} className="act-day" aria-label={g.label}>
                <h2 className="act-day-pill">{g.label}</h2>
                {g.items.map((n) => {
                  const k = KIND[n.kind] ?? KIND.system;
                  const i = row++;
                  return (
                    <div
                      key={n.id}
                      className="act-card"
                      data-unread={!n.read_at || undefined}
                      data-leaving={leaving.includes(n.id) || undefined}
                      data-tone={k.tone}
                      style={{ ["--i" as string]: Math.min(i, 12) }}
                    >
                      <button type="button" className="act-open" onClick={() => open(n)}>
                        <span className="act-face">
                          {n.actor ? (
                            <Avatar user={n.actor} size={40} />
                          ) : (
                            <span className="cube" data-tone={k.tone}>
                              <Px name={k.icon} size={18} />
                            </span>
                          )}
                          {n.actor && (
                            <span className="act-kind" title={k.label}>
                              <Px name={k.icon} size={11} bevel={false} />
                            </span>
                          )}
                        </span>
                        <span className="act-text">
                          <b>{n.title}</b>
                          {n.body && <span>{n.body}</span>}
                        </span>
                        <span className="act-when m-mono">{shortWhen(n.created_at)}</span>
                        <span className="act-led" aria-label={n.read_at ? undefined : "Unread"} />
                      </button>
                      <span className="act-tools">
                        {!n.read_at && (
                          <Ib label="Mark read" onClick={() => void s.markRead([n.id])}>
                            <Px name="check" size={16} />
                          </Ib>
                        )}
                        <Ib label="Remove" onClick={() => remove(n.id)}>
                          <Px name="trash" size={16} />
                        </Ib>
                      </span>
                    </div>
                  );
                })}
              </section>
            ))
          )}
          {s.hasMore && (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 8 }}>
              <Btn busy={s.loadingMore} onClick={() => void s.loadMore()}>
                Load more
              </Btn>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ActEmpty({ title, tone, icon = "check", children, action }: { title: string; tone: string; icon?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="act-empty">
      <div className="act-empty-art" aria-hidden>
        <span className="di-block" data-tone={tone} style={{ left: 30, top: 6, ["--d" as string]: "0s" }}>
          <Px name={icon as never} size={22} />
        </span>
        <span className="di-block sm" data-tone="lilac" style={{ left: 0, top: 52, ["--d" as string]: "-1.6s" }} />
        <span className="di-block sm" data-tone="sky" style={{ left: 74, top: 56, ["--d" as string]: "-3s" }} />
      </div>
      <strong>{title}</strong>
      <span>{children}</span>
      {action}
    </div>
  );
}

/* ---------- Calls ---------- */

const fmtDur = (s?: number) => {
  if (!s) return "";
  const m = Math.floor(s / 60);
  return m ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
};

function outcomeText(c: CallRecord) {
  if (c.outcome === "completed") return fmtDur(c.duration) || "Connected";
  if (c.outcome === "missed") return "Missed";
  return c.reason || "Didn't connect";
}

export function CallsScreen() {
  const history = useCalls((s) => s.history);
  const nav = useNavigate();
  useTitle("Calls");

  const again = async (c: CallRecord) => {
    try {
      await startCall({ conversation_id: c.conversation_id, kind: c.kind, title: c.title });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const talked = history.reduce((n, c) => n + (c.duration ?? 0), 0);
  const missed = history.filter((c) => c.outcome === "missed").length;

  return (
    <div className="m-page vx-page">
      <div className="vx-inner act-inner">
        <header className="vx-hero">
          <div className="vx-hero-copy">
            <span className="vx-kicker">
              <Px name="phone" size={13} /> Calls
            </span>
            <h1>Talk it through</h1>
            <p>Start a voice or video call from any conversation header. Calls you make or miss on this device show up here.</p>
            <div className="vx-hero-actions">
              <Btn tone="primary" onClick={() => nav("/chats")}>
                <Px name="chat" size={14} /> Pick a conversation
              </Btn>
              {history.length > 0 && (
                <Btn
                  tone="ghost"
                  onClick={() =>
                    window.confirm("Clear call history on this device?") && useCalls.getState().clearHistory()
                  }
                >
                  Clear history
                </Btn>
              )}
            </div>
          </div>
          <div className="call-art" aria-hidden>
            <span className="act-bell-wave" />
            <span className="act-bell-wave" style={{ animationDelay: "1.2s" }} />
            <span className="call-art-phone">
              <Px name="phone" size={30} />
            </span>
            <span className="di-block sm" data-tone="sky" style={{ left: 8, top: 14, ["--d" as string]: "-1s" }} />
            <span className="di-block sm" data-tone="peach" style={{ left: 104, top: 90, ["--d" as string]: "-2.4s" }} />
          </div>
        </header>

        {history.length > 0 && (
          <div className="vx-stats">
            <span>
              <b>{history.length}</b> {history.length === 1 ? "call" : "calls"}
            </span>
            <span>
              <b>{fmtDur(talked) || "0s"}</b> talking
            </span>
            <span>
              <b>{missed}</b> missed
            </span>
          </div>
        )}

        {!history.length ? (
          <ActEmpty
            title="No calls yet"
            tone="mint"
            icon="phone"
            action={
              <Btn onClick={() => nav("/chats")}>
                <Px name="chat" size={14} /> Go to chats
              </Btn>
            }
          >
            Whenever you feel like hearing a voice, open a chat and tap the phone.
          </ActEmpty>
        ) : (
          <div className="act-day">
            {history.map((c, i) => {
              const tone = c.outcome === "missed" || c.outcome === "failed" ? "rose" : c.kind === "video" ? "sky" : "mint";
              return (
                <div key={c.id} className="act-card" data-tone={tone} style={{ ["--i" as string]: Math.min(i, 12) }}>
                  <button type="button" className="act-open" onClick={() => nav(`/chats/${c.conversation_id}`)}>
                    <span className="act-face">
                      <Avatar name={c.title} size={40} />
                      <span className="act-kind">
                        <Px name={c.kind === "video" ? "video" : "phone"} size={11} bevel={false} />
                      </span>
                    </span>
                    <span className="act-text">
                      <b>{c.title}</b>
                      <span data-tone={tone === "rose" ? "bad" : undefined}>
                        {c.kind === "video" ? "Video" : "Voice"} · {outcomeText(c)}
                      </span>
                    </span>
                    <span className="act-when m-mono">{shortWhen(c.started_at)}</span>
                  </button>
                  <span className="act-tools" style={{ opacity: 1 }}>
                    <button type="button" className="call-again" onClick={() => void again(c)} aria-label={`Call ${c.title} again`}>
                      <Px name={c.kind === "video" ? "video" : "phone"} size={15} bevel={false} />
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
