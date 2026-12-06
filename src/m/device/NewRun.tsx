import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Px } from "../px";
import { useDevice } from "../../lib/device/bridge";
import { AGENT_META, useDeviceChats, type ChatAgent } from "../../lib/device/agentChats";
import { useDevicePrefs } from "../../lib/device/prefs";
import { AGENT_ICON } from "./DeviceRun";
import { Sheet } from "./Sheet";

/** "Who should work on this?" Cloud agent with your own key, or a coding agent on your device. */
export function NewRunSheet({ onClose, onCloud }: { onClose: () => void; onCloud: () => void }) {
  const nav = useNavigate();
  const phase = useDevice((s) => s.phase);
  const info = useDevice((s) => s.info);
  const enabled = useDevicePrefs((s) => s.enabled);
  const chats = useDeviceChats((s) => s.chats);
  const recent = useMemo(() => [...new Set(chats.map((c) => c.cwd).filter((x): x is string => !!x))].slice(0, 4), [chats]);
  const [cwd, setCwd] = useState("");
  const online = phase === "online";

  const startDevice = (agent: ChatAgent) => {
    onClose();
    if (!online) return nav("/ai/device");
    const id = useDeviceChats.getState().create(agent, cwd.trim() || undefined);
    nav(`/ai/d/${id}`);
  };

  const agents = (["claude", "codex", "cursor"] as ChatAgent[]).filter((a) => enabled[a]);

  return (
    <Sheet title="Who should work on this?" onClose={onClose} wide>
      <button type="button" className="d-who" onClick={() => (onClose(), onCloud())}>
        <span className="cube" data-tone="lilac" aria-hidden>
          <Px name="spark" size={16} />
        </span>
        <span className="d-who-copy">
          <span className="d-choice-title">Mercury agent</span>
          <span className="d-choice-sub">Runs in the cloud with your own AI key. Good for questions, GitHub and your phone.</span>
        </span>
        <Px name="arrow" size={12} />
      </button>

      <div className="d-who-label">
        <span>On {info?.name ?? "your device"}</span>
        <span className="d-device-state">
          <span className="d-dot" data-on={online || undefined} aria-hidden />
          {online ? "connected" : phase === "none" ? "not paired" : "offline"}
        </span>
      </div>
      {online && (
        <label className="d-search d-folder">
          <Px name="folder" size={12} />
          <input value={cwd} onChange={(e) => setCwd(e.target.value)} placeholder={`Project folder (default ${info?.workspace ?? "workspace"})`} aria-label="Project folder" />
        </label>
      )}
      {online && recent.length > 0 && (
        <div className="d-recent">
          {recent.map((r) => (
            <button key={r} type="button" className="d-chip" data-on={cwd === r || undefined} onClick={() => setCwd(r)}>
              <Px name="folder" size={11} /> <span className="m-mono">{r}</span>
            </button>
          ))}
        </div>
      )}
      {agents.map((a) => {
        const meta = AGENT_META[a];
        const inst = info?.agents.find((x) => x.id === a)?.installed;
        return (
          <button key={a} type="button" className="d-who" data-off={(online && inst === false) || undefined} onClick={() => (online && inst === false ? (onClose(), nav("/ai/device/tools")) : startDevice(a))}>
            <span className="cube" data-tone={meta.tone} aria-hidden>
              <Px name={AGENT_ICON[a]} size={16} />
            </span>
            <span className="d-who-copy">
              <span className="d-choice-title">{meta.name}</span>
              <span className="d-choice-sub">{!online ? "Pair a device first" : inst === false ? "Not installed yet. Tap to set it up" : meta.blurb}</span>
            </span>
            <Px name="arrow" size={12} />
          </button>
        );
      })}
      {enabled.terminal && (
        <button type="button" className="d-who" onClick={() => (onClose(), nav(online ? "/ai/term" : "/ai/device"))}>
          <span className="cube" data-tone="mint" aria-hidden>
            <Px name="terminal" size={16} />
          </span>
          <span className="d-who-copy">
            <span className="d-choice-title">Terminal</span>
            <span className="d-choice-sub">A shell, or Grok Build, OpenCode, Gemini, DeepSeek Harness and Antigravity in their own apps</span>
          </span>
          <Px name="arrow" size={12} />
        </button>
      )}
    </Sheet>
  );
}
