import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Check, ChevronDown, ChevronUp, CircleDashed, CircleUser, LoaderCircle, Monitor, MoreVertical, Pencil, RefreshCw, Search, Trash2 } from "lucide-react";
import { Button, Input, Modal } from "../../../ui";
import { isRunning, resumeRunning, useAgent, type SessionKind } from "../../../lib/ai/agent";
import { SUGGESTIONS, findModel, modelDisplayName } from "../../../lib/ai/catalog";
import { ASSISTANT_NAME, useAiSettings } from "../../../lib/ai/settings";
import { useAiUi } from "../uiState";
import { Popover, MenuItem } from "../Popover";
import { AgentComposer } from "./AgentComposer";
import { IncognitoGlyph, LibraryGlyph, MarkGhost, RoundBtn } from "./parts";

const SETUP = [
  { key: "tool", label: "Connect a tool", hint: "GitHub, Gmail, Notion and more", to: "/ai/plugins" },
  { key: "plugin", label: "Install a plugin or skill", hint: "Extend what Grace can do", to: "/ai/plugins" },
  { key: "session", label: "Start your first session", hint: "Ask or hand Grace a task", to: "" },
] as const;

/** Progress ring for "Set up Grace n/3" (p5, p15). */
function SetupRing({ done }: { done: number }) {
  const r = 10;
  const c = 2 * Math.PI * r;
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden className="a-setup-ring">
      <circle cx="13" cy="13" r={r} fill="none" strokeWidth="2.4" className="a-ring-bg" />
      <circle cx="13" cy="13" r={r} fill="none" strokeWidth="2.4" strokeLinecap="round" className="a-ring-fg" strokeDasharray={`${(c * done) / 3} ${c}`} transform="rotate(-90 13 13)" />
    </svg>
  );
}

function SetupCard({ onStart }: { onStart: () => void }) {
  const nav = useNavigate();
  const setup = useAgent((s) => s.setup);
  const open = useAgent((s) => s.setupOpen);
  const set = useAgent((s) => s.set);
  const done = SETUP.filter((x) => setup[x.key]).length;
  if (done === 3) return null;
  return (
    <section className={`a-setup ${open ? "is-open" : ""}`}>
      <button type="button" className="a-setup-head" aria-expanded={open} onClick={() => set({ setupOpen: !open })}>
        <SetupRing done={done} />
        <span>
          Set up {ASSISTANT_NAME} <span className="a-setup-n">{done}/3</span>
        </span>
        <span className="grow" />
        {open ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
      </button>
      {open && (
        <ol className="a-setup-list">
          {SETUP.map((x) => (
            <li key={x.key}>
              <button type="button" className={setup[x.key] ? "is-done" : ""} onClick={() => (x.to ? nav(x.to) : onStart())}>
                <span className="a-setup-dot">{setup[x.key] && <Check size={14} strokeWidth={3} />}</span>
                <span className="grow">
                  <span className="a-setup-l">{x.label}</span>
                  <span className="a-setup-h">{x.hint}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function RecentRow({ id }: { id: string }) {
  const nav = useNavigate();
  const s = useAgent((st) => st.sessions.find((x) => x.id === id));
  const { rename, remove } = useAgent.getState();
  const [menu, setMenu] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  if (!s) return null;
  const running = isRunning(s);
  return (
    <li className="a-recent">
      <button type="button" className="a-recent-main" onClick={() => nav(`/ai/agent/s/${s.id}`)}>
        <span className={`a-recent-ico ${running ? "is-run" : ""}`}>{running ? <LoaderCircle size={20} className="a-spin" aria-label="Running" /> : s.kind === "ask" ? <Search size={20} /> : <Monitor size={18} />}</span>
        <span className="a-recent-t truncate">{s.title}</span>
      </button>
      <div className="g-plus-wrap">
        <button type="button" className="a-cbtn" aria-label={`Options for ${s.title}`} aria-haspopup="menu" aria-expanded={menu} data-popover-anchor onClick={() => setMenu((v) => !v)}>
          <MoreVertical size={18} />
        </button>
        <Popover open={menu} onClose={() => setMenu(false)} label="Session options" className="g-pop-down a-pop-right">
          <MenuItem icon={<Pencil size={18} />} onClick={() => (setMenu(false), setRenaming(s.title))}>
            Rename session
          </MenuItem>
          <MenuItem icon={<Trash2 size={18} />} danger onClick={() => (setMenu(false), remove(s.id))}>
            Delete
          </MenuItem>
        </Popover>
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
    </li>
  );
}

/** Grace agent home (blueprint p5, p14, p15, p18). */
export default function AgentHome() {
  const nav = useNavigate();
  const loc = useLocation();
  const st = useAgent();
  const pick = useAiSettings((s) => s.pick);
  const openModels = () => useAiUi.getState().set({ modelsOpen: true });
  const [mode, setMode] = useState<SessionKind>((loc.state as { mode?: SessionKind } | null)?.mode ?? "ask");
  const recents = st.sessions.filter((s) => st.incognito === !!s.incognito).slice(0, 6);
  const page = st.suggestionPage % Math.ceil(SUGGESTIONS.length / 3);
  const sugg = SUGGESTIONS.slice(page * 3, page * 3 + 3);
  const m = findModel(pick);

  useEffect(() => resumeRunning(), []);

  const start = (text: string, kind: SessionKind = mode) => {
    const id = st.create(text, kind, { model: pick });
    nav(`/ai/agent/s/${id}`);
  };

  return (
    <div className={`a-root ${st.incognito ? "is-incog" : ""}`}>
      <header className="a-head">
        <RoundBtn label={st.incognito ? "Incognito" : "Account"} onClick={() => nav("/ai/account")}>
          {st.incognito ? <CircleDashed size={23} strokeWidth={1.6} /> : <CircleUser size={23} strokeWidth={1.6} />}
        </RoundBtn>
        <span className="a-word">secrets</span>
        <span className="grow" />
        <RoundBtn label={st.incognito ? "Turn off incognito" : "Turn on incognito"} on={st.incognito} onClick={() => st.set({ incognito: !st.incognito })}>
          <IncognitoGlyph />
        </RoundBtn>
        <RoundBtn label="Library" onClick={() => nav("/ai/library")}>
          <LibraryGlyph />
        </RoundBtn>
      </header>
      <div className="a-scroll">
        <div className="a-home">
          {st.incognito ? (
            <div className="a-incog">
              <h2>Incognito Mode</h2>
              <p>Secrets doesn't save your activity in incognito mode, and sessions won't appear in your library after you close them.</p>
            </div>
          ) : (
            <>
              <SetupCard onStart={() => document.querySelector<HTMLTextAreaElement>(".a-input")?.focus()} />
              <div className="a-center">
                <MarkGhost />
              </div>
              {recents.length > 0 && (
                <ul className="a-recents" aria-label="Recent sessions">
                  {recents.map((s) => (
                    <RecentRow key={s.id} id={s.id} />
                  ))}
                </ul>
              )}
              <div className="a-sugg-head">
                <span>Put {ASSISTANT_NAME} to work</span>
                <button type="button" className="a-cbtn" aria-label="More ideas" onClick={() => st.set({ suggestionPage: st.suggestionPage + 1 })}>
                  <RefreshCw size={18} />
                </button>
              </div>
              <ul className="a-sugg">
                {sugg.map((t) => (
                  <li key={t}>
                    <button type="button" onClick={() => start(t, "do")}>
                      <span className="a-sugg-ico">
                        <Monitor size={15} />
                      </span>
                      {t}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
      <div className="a-dock">
        <AgentComposer mode={mode} onMode={setMode} onSend={(t) => start(t)} onModel={openModels} modelLabel={m ? modelDisplayName(m) : "Best"} autoFocus />
      </div>
    </div>
  );
}
