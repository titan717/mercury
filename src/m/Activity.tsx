import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AtSign,
  Check,
  Phone,
  PhoneMissed,
  PhoneOff,
  SmilePlus,
  Trash2,
  UserPlus,
  Video,
  MessageSquare,
  Info,
} from "lucide-react";
import type { NotificationItem } from "@shared";
import { useNotifications } from "../stores/notifications";
import { useCalls, startCall, type CallRecord } from "../stores/calls";
import {
  NOTIF_TABS,
  groupNotifications,
  matchesTab,
  notifHref,
  type NotifTab,
} from "../lib/notifications";
import { toast } from "../stores/toast";
import { errorMessage } from "../lib/api";
import {
  Avatar,
  Btn,
  Empty,
  Ib,
  SkeletonRows,
  shortWhen,
  useTitle,
} from "./kit";

const KIND_ICON: Record<NotificationItem["kind"], typeof AtSign> = {
  mention: AtSign,
  message: MessageSquare,
  reaction: SmilePlus,
  invite: UserPlus,
  call: Phone,
  system: Info,
};

const EMPTY: Record<NotifTab, [string, string]> = {
  all: ["You're all caught up", "Mentions, invites and calls land here."],
  mentions: ["No mentions", "When someone @mentions you, it shows up here."],
  calls: ["No call activity", "Missed calls show up here."],
  docks: [
    "Nothing from docks",
    "Invites and replies from your docks show up here.",
  ],
};

export function ActivityScreen() {
  const s = useNotifications();
  const nav = useNavigate();
  const [tab, setTab] = useState<NotifTab>("all");
  useTitle("Activity");

  useEffect(() => {
    void useNotifications.getState().load();
  }, []);

  const items = s.items.filter((n) => matchesTab(n, tab));
  const groups = groupNotifications(items);
  const unread = s.items.filter((n) => !n.read_at).length;

  const open = (n: NotificationItem) => {
    if (!n.read_at) void s.markRead([n.id]);
    const href = notifHref(n);
    if (href) nav(href);
  };

  return (
    <div className="m-page">
      <div className="page-inner">
        <div style={{ display: "flex", alignItems: "flex-end", gap: 12 }}>
          <div style={{ flex: 1 }}>
            <h1 className="m-page-title">Activity</h1>
            <p className="page-lede">
              {unread
                ? `${unread} unread`
                : "Everything that needs you, newest first."}
            </p>
          </div>
          {unread > 0 && (
            <Btn onClick={() => void s.markRead()}>
              <Check /> Mark all read
            </Btn>
          )}
        </div>
        <div
          className="seg"
          role="tablist"
          aria-label="Filter activity"
          style={{ marginTop: 20, width: "fit-content" }}
        >
          {NOTIF_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ marginTop: 8 }}>
          {s.unavailable ? (
            <Empty title="Activity isn't on this server yet">
              Your server doesn't serve notifications. Messages and calls still
              work.
            </Empty>
          ) : !s.loaded ? (
            <SkeletonRows n={5} />
          ) : !items.length ? (
            <Empty title={EMPTY[tab][0]}>{EMPTY[tab][1]}</Empty>
          ) : (
            groups.map((g) => (
              <section
                key={g.label}
                className="section"
                style={{ marginTop: 24 }}
              >
                <div className="section-head">
                  <h2>{g.label}</h2>
                </div>
                <div className="lined">
                  {g.items.map((n) => {
                    const Icon = KIND_ICON[n.kind] ?? Info;
                    return (
                      <div
                        key={n.id}
                        className="act-row"
                        data-unread={!n.read_at}
                      >
                        <button
                          type="button"
                          className="act-main"
                          onClick={() => open(n)}
                        >
                          <span className="act-av">
                            {n.actor ? (
                              <Avatar user={n.actor} size={32} />
                            ) : (
                              <span className="act-ic">
                                <Icon size={15} />
                              </span>
                            )}
                            {n.actor && (
                              <span className="act-badge" data-kind={n.kind}>
                                <Icon size={10} strokeWidth={2.2} />
                              </span>
                            )}
                          </span>
                          <span className="row-main">
                            <b>{n.title}</b>
                            {n.body && <span className="m-dim">{n.body}</span>}
                          </span>
                          <span className="m-mono m-faint act-when">
                            {shortWhen(n.created_at)}
                          </span>
                        </button>
                        <span className="act-tools">
                          {!n.read_at && (
                            <Ib
                              label="Mark read"
                              onClick={() => void s.markRead([n.id])}
                            >
                              <Check />
                            </Ib>
                          )}
                          <Ib
                            label="Remove"
                            onClick={() => void s.remove(n.id)}
                          >
                            <Trash2 />
                          </Ib>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
          {s.hasMore && (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginTop: 16,
              }}
            >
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
      await startCall({
        conversation_id: c.conversation_id,
        kind: c.kind,
        title: c.title,
      });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="m-page">
      <div className="page-inner">
        <div style={{ display: "flex", alignItems: "flex-end", gap: 12 }}>
          <div style={{ flex: 1 }}>
            <h1 className="m-page-title">Calls</h1>
            <p className="page-lede">
              Start a voice or video call from any conversation header.
            </p>
          </div>
          {history.length > 0 && (
            <Btn
              tone="ghost"
              onClick={() =>
                window.confirm("Clear call history on this device?") &&
                useCalls.getState().clearHistory()
              }
            >
              Clear history
            </Btn>
          )}
        </div>
        {!history.length ? (
          <Empty
            title="No calls yet"
            action={<Btn onClick={() => nav("/chats")}>Go to chats</Btn>}
          >
            Calls you make or miss on this device show up here.
          </Empty>
        ) : (
          <div className="lined" style={{ marginTop: 20 }}>
            {history.map((c) => {
              const Icon =
                c.outcome === "missed"
                  ? PhoneMissed
                  : c.outcome === "failed"
                    ? PhoneOff
                    : c.kind === "video"
                      ? Video
                      : Phone;
              return (
                <div key={c.id} className="act-row">
                  <button
                    type="button"
                    className="act-main"
                    onClick={() => nav(`/chats/${c.conversation_id}`)}
                  >
                    <span className="act-av">
                      <Avatar name={c.title} size={32} />
                    </span>
                    <span className="row-main">
                      <b>{c.title}</b>
                      <span
                        className="m-dim"
                        data-tone={c.outcome === "missed" ? "bad" : undefined}
                        style={{
                          display: "inline-flex",
                          gap: 6,
                          alignItems: "center",
                        }}
                      >
                        <Icon size={13} />{" "}
                        {c.kind === "video" ? "Video" : "Voice"} ·{" "}
                        {outcomeText(c)}
                      </span>
                    </span>
                    <span className="m-mono m-faint act-when">
                      {shortWhen(c.started_at)}
                    </span>
                  </button>
                  <span className="act-tools" style={{ opacity: 1 }}>
                    <Ib
                      label={`Call ${c.title} again`}
                      onClick={() => void again(c)}
                    >
                      {c.kind === "video" ? <Video /> : <Phone />}
                    </Ib>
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
