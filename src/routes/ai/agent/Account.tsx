import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Bell, ChevronDown, ChevronRight, ChevronUp, Clock, Copy, Monitor, Plug, Search, Settings } from "lucide-react";
import { useSession } from "../../../stores/session";
import { useAgent, isRunning, type SessionKind } from "../../../lib/ai/agent";
import { useAiUi } from "../uiState";
import { Popover, MenuItem } from "../Popover";
import { relTime } from "../pages/Shell";
import { RoundBtn } from "./parts";

/** Four soft shapes standing in for the blueprint's teammate art (p8). */
function TeammateArt() {
  return (
    <svg width="84" height="76" viewBox="0 0 84 76" aria-hidden className="a-tm-art">
      <defs>
        <radialGradient id="tmA" cx="35%" cy="35%">
          <stop offset="0" stopColor="#ffe27a" />
          <stop offset="1" stopColor="#f59e0b" />
        </radialGradient>
        <linearGradient id="tmB" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe080" />
          <stop offset="1" stopColor="#fe5a1b" />
        </linearGradient>
        <linearGradient id="tmC" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#67e8f9" />
          <stop offset="1" stopColor="#22b8cf" />
        </linearGradient>
      </defs>
      <g transform="translate(22 30)">
        {[0, 60, 120].map((r) => (
          <ellipse key={r} rx="15" ry="6" fill="url(#tmA)" transform={`rotate(${r})`} />
        ))}
      </g>
      <path d="M52 34 L70 66 Q71 70 66 70 L42 66 Q38 65 40 61 Z" fill="url(#tmB)" />
      <circle cx="58" cy="16" r="7" fill="url(#tmC)" />
      <circle cx="70" cy="9" r="7" fill="url(#tmC)" opacity=".85" />
    </svg>
  );
}

/** Account panel (blueprint p8–9). */
export default function AccountPanel() {
  const nav = useNavigate();
  const user = useSession((s) => s.user);
  const all = useAgent((s) => s.sessions);
  const sessions = all.filter((x) => !x.incognito);
  const teammates = useAgent((s) => s.teammates);
  const [filter, setFilter] = useState<"all" | SessionKind>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [allTm, setAllTm] = useState(false);
  const shown = sessions.filter((s) => filter === "all" || s.kind === filter);
  const handle = user?.username ?? "you";

  return (
    <div className="a-root">
      <header className="a-head">
        <RoundBtn label="AI settings" onClick={() => useAiUi.getState().set({ settingsOpen: true })}>
          <Settings size={22} strokeWidth={1.7} />
        </RoundBtn>
        <RoundBtn label="Notifications" onClick={() => nav("/notifications")}>
          <Bell size={22} strokeWidth={1.7} />
        </RoundBtn>
        <span className="a-user truncate">{handle}</span>
        <span className="grow" />
        <RoundBtn label="Back to Grace" onClick={() => nav("/ai/agent")}>
          <ArrowRight size={23} />
        </RoundBtn>
      </header>
      <div className="a-scroll">
        <div className="a-page a-account">
          <nav className="a-links" aria-label="Library">
            <button type="button" onClick={() => nav("/ai/upcoming")}>
              <Clock size={23} strokeWidth={1.7} /> Automations
            </button>
            <button type="button" onClick={() => nav("/ai/artifacts")}>
              <Copy size={23} strokeWidth={1.7} /> Artifacts
            </button>
            <button type="button" onClick={() => nav("/ai/plugins")}>
              <Plug size={23} strokeWidth={1.7} /> Plugins
            </button>
          </nav>
          <button type="button" className="a-row-link" onClick={() => nav("/ai/projects")}>
            Projects <span className="grow" />
            <ChevronRight size={18} />
          </button>

          <div className="a-sec-head">
            <span>Teammates</span>
            <span className="grow" />
            <button type="button" className="a-viewall" aria-expanded={allTm} onClick={() => setAllTm((v) => !v)}>
              View all {allTm ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
          </div>
          {teammates.length === 0 || !allTm ? (
            <section className="a-tm-card">
              <div className="a-tm-top">
                <div className="grow">
                  <h3>{teammates.length ? `${teammates.length} teammate${teammates.length > 1 ? "s" : ""}` : "Hire your first teammate"}</h3>
                  <p>Teammates are persistent agents that work for you</p>
                </div>
                <TeammateArt />
              </div>
              <button type="button" className="a-pill-btn" onClick={() => nav("/ai/teammates?new=1")}>
                Create new teammate
              </button>
            </section>
          ) : (
            <ul className="a-tm-list">
              {teammates.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => nav("/ai/teammates")}>
                    <span className="a-tm-av">{t.name.slice(0, 1).toUpperCase()}</span>
                    <span className="grow">
                      <strong>{t.name}</strong>
                      <span className="a-faint">{t.role}</span>
                    </span>
                    <ChevronRight size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="a-rule" />
          <div className="a-sec-head">
            <span>Sessions</span>
            <span className="grow" />
            <div className="g-plus-wrap">
              <button type="button" className="a-filter" aria-haspopup="menu" aria-expanded={filterOpen} data-popover-anchor onClick={() => setFilterOpen((v) => !v)}>
                {filter === "all" ? "All" : filter === "ask" ? "Ask" : "Do"} <ChevronDown size={15} />
              </button>
              <Popover open={filterOpen} onClose={() => setFilterOpen(false)} label="Filter sessions" className="g-pop-down a-pop-right">
                {(["all", "ask", "do"] as const).map((f) => (
                  <MenuItem key={f} onClick={() => (setFilter(f), setFilterOpen(false))} hint={filter === f ? "✓" : undefined}>
                    {f === "all" ? "All" : f === "ask" ? "Ask" : "Do"}
                  </MenuItem>
                ))}
              </Popover>
            </div>
          </div>
          {shown.length > 0 && (
            <ul className="a-sess-list">
              {shown.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => nav(`/ai/agent/s/${s.id}`)}>
                    {s.kind === "ask" ? <Search size={18} /> : <Monitor size={18} />}
                    <span className="grow truncate">{s.title}</span>
                    <span className="a-faint">{isRunning(s) ? "Running" : relTime(s.createdAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <section className="a-new-card">
            <div className="a-new-art" aria-hidden />
            <h3>Start something new</h3>
            <p>Create a session and dive into a new world of curiosity and knowledge</p>
            <button type="button" className="a-new-btn" onClick={() => nav("/ai/agent", { state: { mode: "ask" } })}>
              <img src="/logo-mark.webp" width={22} height={22} alt="" /> Ask anything…
            </button>
            <button type="button" className="a-new-btn" onClick={() => nav("/ai/agent", { state: { mode: "do" } })}>
              <Monitor size={18} /> Do anything…
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
