import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Check, ChevronRight, Clock, Globe, LoaderCircle, Monitor, MoreVertical, Pencil, Plug, Shield, Square, SquarePen, Trash2, X } from "lucide-react";
import { Button, Input, Modal, Toggle } from "../../../ui";
import { activeConnectors, fmtWorked, isRunning, lastTurn, resumeRunning, useAgent, workedMs } from "../../../lib/ai/agent";
import { toast } from "../../../stores/toast";
import { Markdown } from "../../../lib/ai/markdown";
import { BrandIcon } from "../BrandIcon";
import { Popover, MenuItem } from "../Popover";
import { RoundBtn } from "./parts";

function useNow(on: boolean) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [on]);
  return Date.now();
}

/** Sources tab (p17): Web and the connectors that are switched on. */
function Sources() {
  const nav = useNavigate();
  const installed = useAgent((s) => s.installed);
  const conns = activeConnectors(installed);
  return (
    <div className="a-sources">
      <button type="button" className="a-src" onClick={() => toast.info("Web search is on for every session")}>
        <Globe size={22} strokeWidth={1.7} />
        <span className="grow">Web</span>
        <ChevronRight size={18} />
      </button>
      <button type="button" className="a-src" onClick={() => nav("/ai/plugins", { state: { tab: "installed", kind: "plugin" } })}>
        <Plug size={22} strokeWidth={1.7} />
        <span className="grow">Connectors</span>
        {conns.slice(0, 3).map((c) => (
          <BrandIcon key={c.id} name={c.icon} size={20} />
        ))}
        <span className="a-src-n">{conns.length}</span>
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

/** Agent session (blueprint p16–17). */
export default function AgentSession() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const s = useAgent((st) => st.sessions.find((x) => x.id === id));
  const { rename, remove, stop, followUp, setShared } = useAgent.getState();
  const [tab, setTab] = useState<"work" | "sources">("work");
  const [menu, setMenu] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [privacy, setPrivacy] = useState(false);
  const [text, setText] = useState("");
  const [atEnd, setAtEnd] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const running = !!s && isRunning(s);
  const now = useNow(running);

  useEffect(() => resumeRunning(), []);
  // Incognito sessions vanish once you close them (p14).
  useEffect(() => () => {
    const cur = useAgent.getState().sessions.find((x) => x.id === id);
    if (cur?.incognito) useAgent.getState().remove(id);
  }, [id]);
  const steps = s ? s.turns.reduce((n, t) => n + t.steps.length + (t.answer ? 1 : 0), 0) : 0;
  useEffect(() => {
    const el = scroller.current;
    if (el && atEnd) el.scrollTop = el.scrollHeight;
  }, [steps, atEnd]);

  if (!s) return <Navigate to="/ai/agent" replace />;
  const t = lastTurn(s);
  const close = () => nav("/ai/agent");
  const send = () => {
    const v = text.trim();
    if (!v) return;
    setText("");
    followUp(s.id, v);
  };

  return (
    <div className="a-root a-session">
      <header className="a-head">
        <RoundBtn label="Close session" onClick={close}>
          <X size={23} />
        </RoundBtn>
        <span className="grow" />
        <div className="a-tabs" role="tablist" aria-label="Session view">
          <button type="button" role="tab" aria-selected={tab === "work"} aria-label="Work" className={tab === "work" ? "is-on" : ""} onClick={() => setTab("work")}>
            <Monitor size={20} />
          </button>
          <button type="button" role="tab" aria-selected={tab === "sources"} aria-label="Sources" className={tab === "sources" ? "is-on" : ""} onClick={() => setTab("sources")}>
            <Globe size={20} />
          </button>
        </div>
        <span className="grow" />
        <div className="g-plus-wrap">
          <RoundBtn label="Session options" onClick={() => setMenu((v) => !v)} className="" >
            <MoreVertical size={22} />
          </RoundBtn>
          <Popover open={menu} onClose={() => setMenu(false)} label="Session options" className="g-pop-down a-pop-right a-pop-big">
            <MenuItem icon={<Clock size={18} />} disabled>
              Worked for: {fmtWorked(workedMs(s, now))}
            </MenuItem>
            <MenuItem icon={<Pencil size={18} />} onClick={() => (setMenu(false), setRenaming(s.title))}>
              Rename session
            </MenuItem>
            <MenuItem icon={<Shield size={18} />} onClick={() => (setMenu(false), setPrivacy(true))}>
              Privacy
            </MenuItem>
            <MenuItem icon={<Trash2 size={18} />} danger onClick={() => (remove(s.id), close())}>
              Delete
            </MenuItem>
          </Popover>
        </div>
      </header>

      {tab === "sources" ? (
        <div className="a-scroll">
          <Sources />
        </div>
      ) : (
        <div className="a-scroll" ref={scroller} onScroll={(e) => {
          const el = e.currentTarget;
          setAtEnd(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
        }}>
          <div className="a-thread">
            {s.turns.map((turn, i) => (
              <section key={turn.id} className="a-turn">
                <div className="a-prompt">{turn.prompt}</div>
                <div className="a-working">
                  {turn.endedAt ? (turn.stopped ? `Stopped after ${fmtWorked(turn.endedAt - turn.startedAt)}` : `Worked for ${fmtWorked(turn.endedAt - turn.startedAt)}`) : `Working ${fmtWorked(now - turn.startedAt)}`}
                </div>
                {turn.steps.length > 0 && (
                  <ol className="a-steps">
                    {turn.steps.map((x) => (
                      <li key={x.id} className={x.done ? "is-done" : "is-run"}>
                        <span className="a-step-ico">{x.done ? <Check size={14} strokeWidth={3} /> : <LoaderCircle size={14} className="a-spin" />}</span>
                        <span>
                          {x.label}
                          {x.detail && <span className="a-step-d"> · {x.detail}</span>}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                {turn.answer && (
                  <div className="a-answer">
                    <Markdown text={turn.answer} />
                  </div>
                )}
                {i === s.turns.length - 1 && !turn.endedAt && turn.steps.length === 0 && <div className="a-working is-pulse">Thinking…</div>}
              </section>
            ))}
          </div>
        </div>
      )}

      {!atEnd && tab === "work" && (
        <button type="button" className="a-tobottom" aria-label="Scroll to latest" onClick={() => setAtEnd(true)}>
          <ArrowDown size={22} />
        </button>
      )}

      <div className="a-follow">
        <form
          className="a-follow-pill"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask follow-up…" aria-label="Ask follow-up" />
          {text.trim() ? (
            <button type="submit" className="a-follow-btn is-send" aria-label="Send follow-up">
              <ArrowUp size={18} />
            </button>
          ) : running && !t.endedAt ? (
            <button type="button" className="a-follow-btn" aria-label="Stop" onClick={() => stop(s.id)}>
              <Square size={14} fill="currentColor" />
            </button>
          ) : null}
        </form>
        <button type="button" className="a-new" aria-label="New session" onClick={close}>
          <SquarePen size={22} />
        </button>
      </div>

      <Modal
        open={renaming !== null}
        onClose={() => setRenaming(null)}
        title="Rename session"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRenaming(null)}>
              Cancel
            </Button>
            <Button onClick={() => (rename(s.id, renaming ?? ""), setRenaming(null))}>Save</Button>
          </>
        }
      >
        <Input label="Name" value={renaming ?? ""} onChange={(e) => setRenaming(e.target.value)} autoFocus />
      </Modal>
      <Modal open={privacy} onClose={() => setPrivacy(false)} title="Privacy" size="sm">
        <div className="a-privacy">
          <div className="a-privacy-row">
            <span className="grow">
              <strong>Anyone with the link</strong>
              <span className="a-faint">{s.shared ? "Can view this session" : "Only you can see this session"}</span>
            </span>
            <Toggle checked={!!s.shared} onChange={(v) => setShared(s.id, v)} label="Share with link" />
          </div>
          {s.shared && (
            <Button
              variant="secondary"
              onClick={() => {
                void navigator.clipboard?.writeText(`${location.origin}/ai/agent/s/${s.id}`);
                toast.success("Link copied");
              }}
            >
              Copy link
            </Button>
          )}
          {s.incognito && <p className="a-faint">This is an incognito session. It disappears when you close it.</p>}
        </div>
      </Modal>
    </div>
  );
}
