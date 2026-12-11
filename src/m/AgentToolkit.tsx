import { useAiSettings } from "../lib/ai/settings";
import { GROUP_LABEL, GROUP_ORDER, PERMISSION_LABEL, TOOLKIT, defaultMode, modeOf, type ToolMode } from "../lib/ai/toolkit";
import { Toggle } from "./kit";

const MODES: { id: ToolMode; label: string }[] = [
  { id: "on", label: "On" },
  { id: "ask", label: "Ask" },
  { id: "off", label: "Off" },
];

/** Agents settings: every tool in one list, grouped, with On / Ask / Off. */
export function AgentToolkit() {
  const s = useAiSettings();
  const setMode = (name: string, m: ToolMode) => s.set({ toolModes: { ...s.toolModes, [name]: m } });
  const changed = Object.keys(s.toolModes).length > 0;
  return (
    <section className="tk" aria-labelledby="tk-title">
      <div className="tk-head">
        <div>
          <h3 id="tk-title">Agent toolkit</h3>
          <p>Pick what Grace can use. Anything that changes something always asks you first.</p>
        </div>
        {changed && (
          <button type="button" className="tk-reset" onClick={() => s.set({ toolModes: {} })}>
            Reset
          </button>
        )}
      </div>
      <div className="set-card">
        <div className="set-row">
          <div className="row-main">
            <b>Web and research</b>
            <span>Public web search and cited reports. Only your search words leave Mercury.</span>
          </div>
          <Toggle label="Web and research" on={s.tools.web} onChange={(web) => s.set({ tools: { ...s.tools, web } })} />
        </div>
      </div>
      {GROUP_ORDER.filter((g) => g !== "github").map((g) => {
        const tools = TOOLKIT.filter((t) => t.group === g);
        const groupOff = g === "web" && !s.tools.web;
        return (
          <details key={g} className="tk-group" open={g === "web" || g === "docks"}>
            <summary>
              <b>{GROUP_LABEL[g].title}</b>
              <span>{groupOff ? "Off" : `${tools.filter((t) => modeOf(t.name, s.toolModes) !== "off").length} of ${tools.length} on`}</span>
            </summary>
            <p className="tk-blurb">{GROUP_LABEL[g].blurb}</p>
            <ul>
              {tools.map((t) => {
                const mode = modeOf(t.name, s.toolModes);
                const writes = t.permission === "write";
                return (
                  <li key={t.name} className={groupOff ? "is-off" : undefined}>
                    <div className="row-main">
                      <b>{t.title}</b>
                      <span>
                        <em className={`tk-perm tk-${t.permission}`}>{PERMISSION_LABEL[t.permission]}</em> {t.blurb}
                      </span>
                    </div>
                    <div className="seg tk-seg" role="radiogroup" aria-label={`${t.title}: on, ask or off`}>
                      {MODES.filter((m) => !(writes && m.id === "on")).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          role="radio"
                          aria-checked={mode === m.id}
                          aria-pressed={mode === m.id}
                          disabled={groupOff}
                          title={m.id === defaultMode(t) ? "Default" : undefined}
                          onClick={() => setMode(t.name, m.id)}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
      <p className="tk-blurb">
        GitHub stays read-only here: connect it in Plugins to let Grace read repos, code and issues.
      </p>
    </section>
  );
}
