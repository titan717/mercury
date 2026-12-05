import { useNavigate } from "react-router-dom";
import { Phone, PhoneMissed, PhoneOff, Video } from "lucide-react";
import { useCalls, startCall, type CallRecord } from "../stores/calls";
import { toast } from "../stores/toast";
import { errorMessage } from "../lib/api";
import { Avatar, Btn, Empty, Ib, shortWhen, useTitle } from "./kit";
import { CallsSetup } from "./CallsSetup";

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
        <CallsSetup />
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
