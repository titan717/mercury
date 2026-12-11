import { AgentToolkit } from "./AgentToolkit";
import "./toolkit.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { lazy, Suspense } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { DeviceRun, AGENT_ICON } from "./device/DeviceRun";
import { DevicePage } from "./device/DevicePage";
import { NewRunSheet } from "./device/NewRun";
import { useDevice } from "../lib/device/bridge";
import { AGENT_META, useDeviceChats, useDeviceRuns, type DeviceChat } from "../lib/device/agentChats";

const TerminalScreen = lazy(() => import("./device/Terminal").then((m) => ({ default: m.TerminalScreen })));
import { Px, type PxName } from "./px";
import { PluginsPanel } from "./Plugins";
import { useGithub } from "../lib/agents/github";
import { useAdb } from "../lib/agents/adb";
import type { AiProvider, EffortPreset } from "@shared";
import {
  useAiChats,
  assistantText,
  thoughtSeconds,
  type AiItem,
  type AssistantItem,
  type AssistantPart,
} from "../lib/ai/chats";
import {
  useAiRuns,
  sendMessage,
  regenerate,
  stopChat as stopAgent,
  answerConfirm,
} from "../lib/ai/runner";
import {
  useAiSettings,
  PROVIDER_LABEL,
  DEFAULT_MODELS,
} from "../lib/ai/settings";
import { EFFORT_META } from "../lib/ai/effort";
import { toolLabel } from "../lib/ai/tools";
import { Markdown } from "../lib/ai/markdown";
import { toast } from "../stores/toast";
import { MemoryList, ModelSwitch } from "./AgentExtras";
import { Btn, Dialog, Ib, Kbd, MOD, Toggle, shortWhen, useTitle } from "./kit";

const EFFORTS: EffortPreset[] = ["instant", "medium", "high"];

const STARTERS = [
  [
    "Review a pull request",
    "Review this diff for bugs, missing tests and unclear names:\n\n",
  ],
  ["Explain a stack trace", "Explain this error and the most likely fix:\n\n"],
  [
    "Plan a feature",
    "Break this feature into small, shippable steps with risks for each:\n\n",
  ],
  ["Write a migration", "Write a reversible SQL migration that "],
] as const;

export function AgentsScreen() {
  const params = useParams();
  const { id } = params;
  const loc = useLocation();
  const nav = useNavigate();
  const chats = useAiChats((s) => s.chats);
  const live = useAiRuns((s) => s.live);
  const dchats = useDeviceChats((s) => s.chats);
  const dlive = useDeviceRuns((s) => s.live);
  const devPhase = useDevice((s) => s.phase);
  const devName = useDevice((s) => s.info?.name);
  const devUrl = useDevice((s) => s.url);
  const [settings, setSettings] = useState(false);
  const [chooser, setChooser] = useState(false);
  const view = loc.pathname.startsWith("/ai/d/")
    ? "device-chat"
    : loc.pathname.startsWith("/ai/term")
      ? "term"
      : loc.pathname.startsWith("/ai/device")
        ? "device"
        : id === "plugins"
          ? "plugins"
          : "cloud";
  const plugins = view === "plugins";
  const chat = view === "cloud" ? chats.find((c) => c.id === id) : undefined;
  const dchat = view === "device-chat" ? dchats.find((c) => c.id === params.chatId) : undefined;
  useTitle(chat ? `${chat.title} · Agents` : "Agents");
  const ghOn = useGithub((s) => s.phase === "connected");
  const phoneOn = useAdb((s) => s.phase === "connected");

  useEffect(() => {
    if (devUrl) void useDevice.getState().refresh();
  }, [devUrl]);

  const newChat = () => setChooser(true);
  const newCloud = () => {
    const nid = useAiChats.getState().create();
    nav(`/ai/${nid}`);
  };
  type Row = { kind: "cloud"; c: (typeof chats)[number]; at: number } | { kind: "device"; c: DeviceChat; at: number };
  const rows: Row[] = [
    ...chats.map((c) => ({ kind: "cloud" as const, c, at: Date.parse(c.updatedAt) || 0 })),
    ...dchats.map((c) => ({ kind: "device" as const, c, at: c.updatedAt })),
  ].sort((a, b) => b.at - a.at);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "o"
      ) {
        e.preventDefault();
        newChat();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="main" data-split={view !== "cloud" || id ? "detail" : "list"}>
      <section className="pane pane-list" aria-label="Agent runs">
        <header className="pane-head">
          <h1>Agents</h1>
          <Ib label="Agent settings" onClick={() => setSettings(true)}>
            <Px name="settings" />
          </Ib>
          <Ib label={`New run (${MOD} Shift O)`} onClick={newChat}>
            <Px name="compose" />
          </Ib>
        </header>
        <div className="pane-body" style={{ paddingTop: 6 }}>
          <button
            type="button"
            className="m-row plug-row"
            aria-current={plugins ? "page" : undefined}
            onClick={() => nav("/ai/plugins")}
          >
            <span className="cube" data-tone="lilac" aria-hidden>
              <Px name="plug" size={16} />
            </span>
            <span className="row-main">
              <span className="row-top">
                <span className="row-title">Plugins</span>
                <span className="plug-leds" aria-hidden>
                  <span className="led" data-on={ghOn || undefined} />
                  <span className="led" data-on={phoneOn || undefined} />
                </span>
              </span>
              <span className="row-sub">GitHub, Android and coding agents</span>
            </span>
          </button>
          <button
            type="button"
            className="m-row plug-row"
            aria-current={view === "device" ? "page" : undefined}
            onClick={() => nav("/ai/device")}
          >
            <span className="cube" data-tone={devPhase === "online" ? "mint" : "sky"} aria-hidden>
              <Px name="link" size={16} />
            </span>
            <span className="row-main">
              <span className="row-top">
                <span className="row-title">{devName ?? "Your device"}</span>
                <span className="plug-leds" aria-hidden>
                  <span className="led" data-on={devPhase === "online" || undefined} />
                </span>
              </span>
              <span className="row-sub">
                {devPhase === "online"
                  ? "Claude Code, Codex and Cursor run here"
                  : devPhase === "none"
                    ? "Pair a PC, VPS or phone to run coding agents"
                    : devPhase === "checking"
                      ? "Checking the connection"
                      : "Offline. Is secrets-ai still running?"}
              </span>
            </span>
          </button>
          <button
            type="button"
            className="m-row plug-row"
            aria-current={view === "term" ? "page" : undefined}
            onClick={() => nav("/ai/term")}
          >
            <span className="cube" data-tone="mint" aria-hidden>
              <Px name="terminal" size={16} />
            </span>
            <span className="row-main">
              <span className="row-top">
                <span className="row-title">Terminal</span>
              </span>
              <span className="row-sub">A real shell on your device, with agent TUIs</span>
            </span>
          </button>
          <div className="pane-label">Runs</div>
          {rows.map((r) => {
            if (r.kind === "device") {
              const c = r.c;
              const l = dlive[c.id];
              const lastEv = [...c.events].reverse().find((e) => e.ev.type === "text" || e.ev.type === "user");
              const preview = lastEv ? plainPreview(lastEv.ev.type === "text" || lastEv.ev.type === "user" ? lastEv.ev.text : "") : "Empty";
              return (
                <button
                  key={c.id}
                  type="button"
                  className="m-row d-run-row"
                  aria-current={c.id === params.chatId ? "page" : undefined}
                  onClick={() => nav(`/ai/d/${c.id}`)}
                >
                  <span className="cube d-run-cube" data-tone={AGENT_META[c.agent].tone} aria-hidden>
                    <Px name={AGENT_ICON[c.agent]} size={13} />
                  </span>
                  <span className="row-main">
                    <span className="row-top">
                      <span className="row-title">{c.title}</span>
                      <span className="row-meta m-mono">
                        {l?.busy ? <span className="live-dot" aria-label="Running" /> : shortWhen(new Date(c.updatedAt).toISOString())}
                      </span>
                    </span>
                    <span className="row-sub">
                      <span className="d-run-agent">{AGENT_META[c.agent].short}</span> {preview.slice(0, 120)}
                    </span>
                  </span>
                </button>
              );
            }
            const c = r.c;
            const running = !!live[c.id];
            const last = c.items[c.items.length - 1];
            return (
              <button
                key={c.id}
                type="button"
                className="m-row d-run-row"
                aria-current={c.id === id ? "page" : undefined}
                onClick={() => nav(`/ai/${c.id}`)}
              >
                <span className="cube d-run-cube" data-tone="lilac" aria-hidden>
                  <Px name="spark" size={13} />
                </span>
                <span className="row-main">
                  <span className="row-top">
                    <span className="row-title">{c.title}</span>
                    <span className="row-meta m-mono">
                      {running ? (
                        <span className="live-dot" aria-label="Running" />
                      ) : (
                        shortWhen(c.updatedAt)
                      )}
                    </span>
                  </span>
                  <span className="row-sub">
                    <span className="d-run-agent">Cloud</span>{" "}
                    {last
                      ? plainPreview(
                          last.kind === "user"
                            ? last.text
                            : assistantText(last) || statusText(last),
                        )
                      : "Empty"}
                  </span>
                </span>
              </button>
            );
          })}
          {!rows.length && (
            <p
              className="m-faint"
              style={{ margin: "10px 18px", fontSize: 13 }}
            >
              Runs you start show up here. They're stored on this device.
              <br />
              <span className="m-only">
                <Btn tone="primary" onClick={newChat}>
                  New run
                </Btn>
              </span>
            </p>
          )}
        </div>
      </section>
      <section className="pane pane-detail m-agent" aria-label="Agent run">
        {view === "device-chat" ? (
          dchat ? (
            <DeviceRun key={dchat.id} chatId={dchat.id} />
          ) : (
            <div className="d-term-empty">
              <h3>This chat isn't here anymore</h3>
              <Btn tone="secondary" onClick={() => nav("/ai")}>
                Back to runs
              </Btn>
            </div>
          )
        ) : view === "term" ? (
          <Suspense fallback={<div className="d-term-empty"><span className="shimmer">Loading the terminal</span></div>}>
            <TerminalScreen />
          </Suspense>
        ) : view === "device" ? (
          <DevicePage />
        ) : plugins ? (
          <PluginsPanel />
        ) : chat ? (
          <Run
            key={chat.id}
            chatId={chat.id}
            onSettings={() => setSettings(true)}
          />
        ) : (
          <Lobby
            onStart={(text) => {
              const nid = useAiChats.getState().create();
              nav(`/ai/${nid}`);
              void sendMessage(nid, text);
            }}
          />
        )}
      </section>
      {settings && <AgentSettings onClose={() => setSettings(false)} />}
      {chooser && <NewRunSheet onClose={() => setChooser(false)} onCloud={newCloud} />}
    </div>
  );
}

function statusText(it: AssistantItem) {
  if (it.status === "error") return it.error ?? "Failed";
  if (it.status === "stopped") return "Stopped";
  if (it.status === "streaming") return "Working";
  return "";
}

/* ---------- Lobby (no run selected) ---------- */

const ORBIT = [
  ["cursor", "sky"],
  ["brackets", "mint"],
  ["frame", "peach"],
  ["rocket", "lilac"],
  ["asterisk", "rose"],
] as const;

function Lobby({ onStart }: { onStart: (text: string) => void }) {
  const nav = useNavigate();
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const gh = useGithub((s) => s.profile?.login);
  const phone = useAdb((s) => s.info?.model);
  return (
    <div className="m-page lobby" style={{ display: "grid", alignContent: "center" }}>
      <div
        className="page-inner"
        style={{ width: "100%", maxWidth: 680, paddingTop: 24 }}
      >
        <div className="lobby-orbit" aria-hidden>
          {ORBIT.map(([g, tone], i) => (
            <span key={g} className="lobby-tile" data-tone={tone} style={{ ["--i" as string]: i }}>
              <Px name={g} size={20} />
            </span>
          ))}
        </div>
        <h1 className="m-page-title">What should the agent work on?</h1>
        <p className="page-lede">
          Agents read, reason in steps and call tools. Anything that writes asks
          you first.
        </p>
        <div style={{ marginTop: 24 }}>
          <AgentComposer
            ref_={ref}
            text={text}
            setText={setText}
            onSend={() => text.trim() && onStart(text.trim())}
            running={false}
            autoFocus
          />
        </div>
        <div className="starter-grid">
          {STARTERS.map(([label, prompt]) => (
            <button
              key={label}
              type="button"
              className="starter"
              onClick={() => {
                setText(prompt);
                requestAnimationFrame(() => {
                  ref.current?.focus();
                  ref.current?.setSelectionRange(prompt.length, prompt.length);
                });
              }}
            >
              {label}
              <Px name="arrow" size={14} />
            </button>
          ))}
        </div>
        <div className="lobby-shop">
          {(
            [
              ["agents", "terminal", "lilac", "Coding agents", "Cursor, Codex, OpenCode and more"],
              ["github", "branch", "sky", gh ? `@${gh}` : "GitHub", gh ? "Connected for agents" : "Repos, issues and PRs"],
              ["android", "android", "mint", phone ? phone : "Android", phone ? "Connected over USB" : "ADB from this tab"],
            ] as const
          ).map(([tab, icon, tone, title, sub], i) => (
            <button
              key={tab}
              type="button"
              className="shop-card"
              style={{ ["--i" as string]: i }}
              onClick={() => nav(`/ai/plugins?tab=${tab}`)}
            >
              <span className="cube" data-tone={tone} aria-hidden>
                <Px name={icon} size={16} />
              </span>
              <span className="shop-copy">
                <strong>{title}</strong>
                <span>{sub}</span>
              </span>
              <Px name="arrow" size={13} className="shop-go" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Run ---------- */

function Run({
  chatId,
  onSettings,
}: {
  chatId: string;
  onSettings: () => void;
}) {
  const nav = useNavigate();
  const chat = useAiChats((s) => s.chats.find((c) => c.id === chatId));
  const running = useAiRuns((s) => !!s.live[chatId]);
  const provider = useAiSettings((s) => s.provider);
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  });

  if (!chat) return null;

  const send = () => {
    const t = text.trim();
    if (!t || running) return;
    setText("");
    stick.current = true;
    void sendMessage(chatId, t);
  };

  return (
    <>
      <header className="pane-head">
        <Ib label="All runs" className="back" onClick={() => nav("/ai")}>
          <Px name="back" />
        </Ib>
        <div className="title-block">
          <h2>{chat.title}</h2>
          <span className="sub m-mono">
            {PROVIDER_LABEL[provider]} ·{" "}
            {running
              ? "working"
              : (() => {
                  const n = chat.items.filter((i) => i.kind === "user").length;
                  return `${n} ${n === 1 ? "turn" : "turns"}`;
                })()}
          </span>
        </div>
        <Ib
          label="Delete run"
          onClick={() => {
            if (!window.confirm("Delete this run?")) return;
            useAiChats.getState().remove(chatId);
            nav("/ai");
          }}
        >
          <Px name="trash" />
        </Ib>
      </header>
      <div
        className="thread agent-thread"
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        <div className="agent-col">
          {!chat.items.length && (
            <div className="thread-intro">
              <h3>New run</h3>
              <p className="m-faint" style={{ fontSize: 13 }}>
                Describe the task. Paste code, logs or a diff straight in.
              </p>
            </div>
          )}
          {chat.items.map((it) =>
            it.kind === "user" ? (
              <UserTurn key={it.id} it={it} />
            ) : (
              <AgentTurn
                key={it.id}
                it={it}
                chatId={chatId}
                onSettings={onSettings}
              />
            ),
          )}
        </div>
      </div>
      <div
        className="agent-col"
        style={{
          padding: "0 16px 16px",
          boxSizing: "border-box",
          width: "min(792px, 100%)",
        }}
      >
        <AgentComposer
          ref_={ref}
          text={text}
          setText={setText}
          onSend={send}
          running={running}
          onStop={() => void stopAgent(chatId)}
          autoFocus
        />
      </div>
    </>
  );
}

function UserTurn({ it }: { it: Extract<AiItem, { kind: "user" }> }) {
  return (
    <div className="turn-user">
      <div className="bubble">{it.text}</div>
    </div>
  );
}

type ToolPart = Extract<AssistantPart, { type: "tool" }>;

/** Each tool family gets one tone and one glyph so a run reads at a glance. */
function toolLook(name: string, writes: boolean): [PxName, string] {
  if (/github/.test(name)) return ["branch", "sky"];
  if (/adb|android/.test(name)) return ["android", "mint"];
  if (/search|find|read|list|get/.test(name)) return ["search", "sky"];
  if (/draft|message|send|post/.test(name)) return ["compose", "peach"];
  if (/memory|note/.test(name)) return ["bookmark", "lilac"];
  return writes ? ["bolt", "peach"] : ["eye", "lilac"];
}

function toolState(p: ToolPart) {
  if (p.denied || p.confirm === "denied") return "denied";
  if (p.result !== undefined) return "done";
  if (p.confirm === "pending") return "pending";
  return "run";
}

const STATE_WORD = {
  done: "Done",
  denied: "Skipped",
  pending: "Waiting for you",
  run: "Running",
} as const;

function StepMeter({ step, max }: { step: number; max: number }) {
  const n = Math.max(1, Math.min(12, max));
  return (
    <span className="rt-meter" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} data-on={i < step || undefined} data-now={i === step - 1 || undefined} />
      ))}
    </span>
  );
}

function AgentTurn({
  it,
  chatId,
  onSettings,
}: {
  it: AssistantItem;
  chatId: string;
  onSettings: () => void;
}) {
  const [open, setOpen] = useState(false);
  const reasoning = it.parts
    .filter(
      (p): p is Extract<AssistantPart, { type: "reasoning" }> =>
        p.type === "reasoning",
    )
    .map((p) => p.text)
    .join("");
  const secs = thoughtSeconds(it);
  const streaming = it.status === "streaming";
  const thinking = streaming && it.thinkStart && !it.thinkEnd;
  const activity = it.activity?.[it.activity.length - 1]?.label;
  const body = useMemo(
    () => it.parts.filter((p) => p.type !== "reasoning"),
    [it.parts],
  );
  const tools = body.filter((p): p is ToolPart => p.type === "tool");
  const waiting = tools.some((t) => t.confirm === "pending");
  const text = assistantText(it);
  const phase =
    it.status === "error"
      ? "error"
      : it.status === "stopped"
        ? "stopped"
        : waiting
          ? "waiting"
          : streaming
            ? "working"
            : "done";
  const PHASE_WORD = {
    error: "Hit a snag",
    stopped: "Stopped",
    waiting: "Needs you",
    working: thinking ? "Thinking" : "Working",
    done: "Finished",
  } as const;

  return (
    <div className="turn-agent rt" data-phase={phase}>
      <div className="rt-head">
        <span className="rt-me" data-tone="lilac" aria-hidden>
          <Px name="spark" size={14} />
        </span>
        <strong>Agent</strong>
        <span className="rt-phase" data-phase={phase}>
          <i aria-hidden />
          {PHASE_WORD[phase]}
        </span>
        {it.step && (streaming || tools.length > 0) && (
          <span className="rt-steps m-mono">
            <StepMeter
              step={it.step.step}
              max={streaming ? it.step.max_steps : it.step.step}
            />
            {streaming
              ? `Step ${it.step.step} of ${it.step.max_steps}`
              : `${it.step.step} ${it.step.step === 1 ? "step" : "steps"}`}
          </span>
        )}
      </div>
      {(reasoning || thinking) && (
        <button
          type="button"
          className="think rt-think"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <Px name="arrow" size={12} className="rt-caret" />
          {thinking ? (
            <span className="shimmer">Thinking it through</span>
          ) : (
            `Thought for ${secs ?? 1}s`
          )}
        </button>
      )}
      {open && reasoning && <div className="think-body">{reasoning}</div>}
      <div className="rt-body">
        {body.map((p, i) =>
          p.type === "text" ? (
            <Markdown key={i} text={p.text} className="agent-md" />
          ) : p.type === "tool" ? (
            <ToolRow key={p.call_id} part={p} chatId={chatId} />
          ) : null,
        )}
      </div>
      {streaming && !text && !thinking && !waiting && (
        <div className="status-line rt-status">
          <span className="rt-dots" aria-hidden>
            <i /><i /><i />
          </span>
          <span className="shimmer">{activity ?? "Working on it"}</span>
        </div>
      )}
      {it.status === "error" && (
        <div className="rt-error" role="alert">
          <span className="cube" data-tone="rose" aria-hidden>
            <Px name="info" size={14} />
          </span>
          <span className="rt-error-copy">
            <strong>The run stopped early</strong>
            <span>{it.error ?? "The agent hit an error."}</span>
          </span>
          {/API key|provider/i.test(it.error ?? "") ? (
            <Btn tone="secondary" onClick={onSettings}>
              <Px name="key" /> Add a key
            </Btn>
          ) : (
            <Btn tone="secondary" onClick={() => void regenerate(chatId, it.id)}>
              <Px name="repost" /> Try again
            </Btn>
          )}
        </div>
      )}
      {it.note && <p className="rt-note">{it.note}</p>}
      {it.status === "stopped" && (
        <p className="rt-note">You stopped this run. Nothing after that point ran.</p>
      )}
      {!streaming && (
        <div className="turn-tools rt-foot">
          {text && (
            <Ib
              label="Copy answer"
              onClick={() => {
                void navigator.clipboard?.writeText(text);
                toast.success("Copied");
              }}
            >
              <Px name="copy" />
            </Ib>
          )}
          <Ib label="Run again" onClick={() => void regenerate(chatId, it.id)}>
            <Px name="repost" />
          </Ib>
          {tools.length > 0 && (
            <span className="rt-chip">
              <Px name="bolt" size={11} />
              {tools.length} {tools.length === 1 ? "tool" : "tools"}
            </span>
          )}
          {it.usage && (
            <span className="rt-chip m-mono">
              {(it.usage.input + it.usage.output).toLocaleString()} tokens
            </span>
          )}
          {it.model && <span className="rt-chip m-mono">{it.model}</span>}
        </div>
      )}
    </div>
  );
}

function Fields({ v }: { v: unknown }) {
  if (v === null || v === undefined) return <span className="m-faint">Nothing</span>;
  if (typeof v !== "object")
    return <span className="rt-val">{String(v)}</span>;
  const entries = Object.entries(v as Record<string, unknown>);
  if (!entries.length) return <span className="m-faint">Nothing</span>;
  return (
    <dl className="rt-fields">
      {entries.map(([k, val]) => (
        <div key={k}>
          <dt>{k.replace(/_/g, " ")}</dt>
          <dd>
            {typeof val === "object" && val !== null
              ? JSON.stringify(val)
              : String(val)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ToolRow({ part, chatId }: { part: ToolPart; chatId: string }) {
  const state = toolState(part);
  const [open, setOpen] = useState(false);
  const [icon, tone] = toolLook(part.name, part.writes);
  const answer = (yes: boolean) =>
    answerConfirm(chatId, part.call_id, yes).catch((e) =>
      toast.error(String(e.message ?? e)),
    );
  return (
    <div className="tool rt-tool" data-state={state}>
      <span className="rt-rail" aria-hidden />
      <button
        type="button"
        className="tool-head rt-tool-head"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className="cube rt-cube" data-tone={tone} aria-hidden>
          <Px name={icon} size={14} />
          {state === "done" && (
            <span className="rt-tick">
              <Px name="check" size={8} />
            </span>
          )}
        </span>
        <span className="rt-tool-copy">
          <span className="label">{toolLabel(part.name)}</span>
          <span className="rt-tool-sub">
            {part.writes ? "Changes something" : "Looks things up"}
          </span>
        </span>
        <span className="rt-state" data-state={state}>
          {STATE_WORD[state]}
        </span>
        <Px name="arrow" size={12} className="rt-caret" />
      </button>
      {state === "pending" && (
        <div className="rt-ask">
          <p>
            {part.writes
              ? "This step would change something. Have a look, then decide."
              : "This step reaches outside Mercury. Have a look, then decide."}
          </p>
          <Fields v={part.args} />
          <div className="rt-ask-actions">
            <Btn tone="ghost" onClick={() => void answer(false)}>
              Not now
            </Btn>
            <Btn tone="primary" onClick={() => void answer(true)}>
              <Px name="check" /> Allow once
            </Btn>
          </div>
        </div>
      )}
      {open && state !== "pending" && (
        <div className="rt-detail">
          <div>
            <span className="rt-detail-k">Asked with</span>
            <Fields v={part.args} />
          </div>
          {part.result !== undefined && (
            <div>
              <span className="rt-detail-k">Came back with</span>
              <Fields v={part.result} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Composer ---------- */

function AgentComposer({
  ref_,
  text,
  setText,
  onSend,
  running,
  onStop,
  autoFocus,
}: {
  ref_: React.RefObject<HTMLTextAreaElement>;
  text: string;
  setText: (t: string) => void;
  onSend: () => void;
  running: boolean;
  onStop?: () => void;
  autoFocus?: boolean;
}) {
  const effort = useAiSettings((s) => s.effort);
  const agentMode = useAiSettings((s) => s.agentMode);
  const set = useAiSettings((s) => s.set);
  useLayoutEffect(() => {
    const el = ref_.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(240, el.scrollHeight)}px`;
  }, [text, ref_]);
  return (
    <div className="m-composer" style={{ padding: 0 }}>
      <div className="composer-box">
        <textarea
          ref={ref_}
          rows={1}
          value={text}
          autoFocus={autoFocus}
          placeholder={
            running
              ? "The agent is working. You can queue your next message."
              : "Describe the task"
          }
          aria-label="Message the agent"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              if (!running) onSend();
            }
            if (e.key === "Escape" && running) onStop?.();
          }}
        />
        <div className="composer-row">
          <div className="seg" role="radiogroup" aria-label="Effort">
            {EFFORTS.map((lv) => (
              <button
                key={lv}
                type="button"
                role="radio"
                aria-checked={effort === lv}
                aria-pressed={effort === lv}
                title={EFFORT_META[lv].blurb}
                onClick={() => set({ effort: lv })}
              >
                {lv === "instant" ? "Fast" : lv === "medium" ? "Think" : "Deep"}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="mode"
            aria-pressed={agentMode}
            onClick={() => set({ agentMode: !agentMode })}
            title="When on, the agent can call tools"
          >
            Tools {agentMode ? "on" : "off"}
          </button>
          <ModelSwitch />
          <span style={{ flex: 1 }} />
          {running ? (
            <button
              type="button"
              className="send"
              data-ready="true"
              aria-label="Stop (Esc)"
              title="Stop  Esc"
              onClick={onStop}
            >
              <Px name="stop" size={12} />
            </button>
          ) : (
            <button
              type="button"
              className="send"
              data-ready={text.trim().length > 0}
              aria-label="Send"
              disabled={!text.trim()}
              onClick={onSend}
            >
              <Px name="up" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** One readable line for run lists: Markdown, links and extra spaces removed. */
function plainPreview(md: string, max = 110): string {
  const t = md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_`~>]+/g, "")
    .replace(/^\s*[-+]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/* ---------- Settings ---------- */

function AgentSettings({ onClose }: { onClose: () => void }) {
  const s = useAiSettings();
  const [keys, setKeys] = useState(s.keys);
  const [models, setModels] = useState(s.models);
  const providers: AiProvider[] = ["mock", "gemini", "openrouter"];
  return (
    <Dialog
      title="Agent settings"
      onClose={onClose}
      width={500}
      foot={
        <>
          <Btn tone="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            tone="primary"
            onClick={() => {
              const prov = s.provider as "gemini" | "openrouter";
              const typed = (models[prov] ?? "").trim();
              const changed = typed && typed !== s.models[prov];
              // A model typed here is the one agents use: pin it so "Best" doesn't override it.
              s.set({ keys, models: { ...models, [prov]: typed || DEFAULT_MODELS[prov] }, ...(changed ? { modelChoice: "pinned" as const } : {}) });
              toast.success(changed ? `Agents now use ${typed}` : "Saved");
              onClose();
            }}
          >
            Save
          </Btn>
        </>
      }
    >
      <div className="m-field">
        <span>Provider</span>
        <div
          className="seg"
          role="radiogroup"
          aria-label="Provider"
          style={{ width: "fit-content" }}
        >
          {providers.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={s.provider === p}
              aria-pressed={s.provider === p}
              onClick={() => s.set({ provider: p })}
            >
              {p === "mock" ? "Demo" : PROVIDER_LABEL[p]}
            </button>
          ))}
        </div>
        <span className="hint">
          {s.provider === "mock"
            ? "Scripted replies for trying the flow. No key needed."
            : "Requests go through your agent service with your own key."}
        </span>
      </div>
      {s.provider !== "mock" && (
        <>
          <label className="m-field">
            <span>{PROVIDER_LABEL[s.provider]} API key</span>
            <input
              className="m-input m-mono"
              type="password"
              autoComplete="off"
              value={keys[s.provider as "gemini" | "openrouter"]}
              onChange={(e) =>
                setKeys({ ...keys, [s.provider]: e.target.value })
              }
              placeholder="Stored only in this browser"
            />
          </label>
          <label className="m-field">
            <span>Model</span>
            <input
              className="m-input m-mono"
              value={models[s.provider as "gemini" | "openrouter"]}
              onChange={(e) =>
                setModels({ ...models, [s.provider]: e.target.value })
              }
              placeholder={
                DEFAULT_MODELS[s.provider as "gemini" | "openrouter"]
              }
            />
          </label>
        </>
      )}
      <div className="set-card">
        <div className="set-row">
          <div className="row-main">
            <b>Approve changes myself</b>
            <span>
              Turn off to let this session send, create and rename without
              asking. It turns back on when you reload.
            </span>
          </div>
          <Toggle
            label="Approve changes myself"
            on={!s.autoApprove}
            onChange={(v) => s.set({ autoApprove: !v })}
          />
        </div>
        <div className="set-row">
          <div className="row-main">
            <b>Remember facts</b>
            <span>Let agents recall things you've approved across runs.</span>
          </div>
          <Toggle
            label="Remember facts"
            on={s.memoryEnabled}
            onChange={(v) => s.set({ memoryEnabled: v })}
          />
        </div>
      </div>
      {s.memoryEnabled && <MemoryList />}
      <AgentToolkit />
      <p className="m-faint" style={{ margin: 0, fontSize: 12 }}>
        <Kbd>{MOD}</Kbd> <Kbd>Shift</Kbd> <Kbd>O</Kbd> starts a new run.{" "}
        <Kbd>Esc</Kbd> stops one.
      </p>
    </Dialog>
  );
}
