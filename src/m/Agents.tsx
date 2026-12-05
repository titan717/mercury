import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Px } from "./px";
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
  const { id } = useParams();
  const nav = useNavigate();
  const chats = useAiChats((s) => s.chats);
  const live = useAiRuns((s) => s.live);
  const [settings, setSettings] = useState(false);
  const plugins = id === "plugins";
  const chat = plugins ? undefined : chats.find((c) => c.id === id);
  useTitle(chat ? `${chat.title} · Agents` : "Agents");
  const ghOn = useGithub((s) => s.phase === "connected");
  const phoneOn = useAdb((s) => s.phase === "connected");

  const newChat = () => {
    const nid = useAiChats.getState().create();
    nav(`/ai/${nid}`);
  };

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
    <div className="main" data-split={id ? "detail" : "list"}>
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
          <div className="pane-label">Runs</div>
          {chats.map((c) => {
            const running = !!live[c.id];
            const last = c.items[c.items.length - 1];
            return (
              <button
                key={c.id}
                type="button"
                className="m-row"
                aria-current={c.id === id ? "page" : undefined}
                onClick={() => nav(`/ai/${c.id}`)}
              >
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
                    {last
                      ? last.kind === "user"
                        ? last.text
                        : assistantText(last) || statusText(last)
                      : "Empty"}
                  </span>
                </span>
              </button>
            );
          })}
          {!chats.length && (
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
        {plugins ? (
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
              : `${chat.items.filter((i) => i.kind === "user").length} turns`}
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
  const text = assistantText(it);

  return (
    <div className="turn-agent">
      {(reasoning || thinking) && (
        <button
          type="button"
          className="think"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <Px name="arrow"
            size={13}
            style={{
              transform: open ? "rotate(90deg)" : undefined,
              transition: "transform .15s",
            }}
          />
          {thinking ? (
            <span className="shimmer">Thinking</span>
          ) : (
            `Thought for ${secs ?? 1}s`
          )}
        </button>
      )}
      {open && reasoning && <div className="think-body">{reasoning}</div>}
      {body.map((p, i) =>
        p.type === "text" ? (
          <Markdown key={i} text={p.text} className="agent-md" />
        ) : p.type === "tool" ? (
          <ToolRow key={p.call_id} part={p} chatId={chatId} />
        ) : null,
      )}
      {streaming && !text && !thinking && (
        <div className="status-line">
          <span className="shimmer">
            {activity ??
              (it.step
                ? `Step ${it.step.step} of ${it.step.max_steps}`
                : "Working")}
          </span>
        </div>
      )}
      {it.status === "error" && (
        <div className="error" role="alert" style={{ marginTop: 8 }}>
          <span style={{ flex: 1 }}>
            {it.error ?? "The agent hit an error."}
          </span>
          {/API key|provider/i.test(it.error ?? "") && (
            <Btn tone="ghost" onClick={onSettings}>
              Settings
            </Btn>
          )}
        </div>
      )}
      {it.note && (
        <p className="m-faint" style={{ fontSize: 12.5, margin: "8px 0 0" }}>
          {it.note}
        </p>
      )}
      {it.status === "stopped" && (
        <p className="m-faint" style={{ fontSize: 12.5, margin: "8px 0 0" }}>
          Stopped.
        </p>
      )}
      {!streaming && (
        <div className="turn-tools">
          {text && (
            <Ib
              label="Copy"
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
          {it.usage && (
            <span className="m-mono m-faint" style={{ fontSize: 11 }}>
              {it.usage.input + it.usage.output} tokens
              {it.model ? ` · ${it.model}` : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ToolRow({
  part,
  chatId,
}: {
  part: Extract<AssistantPart, { type: "tool" }>;
  chatId: string;
}) {
  const [open, setOpen] = useState(false);
  const pending = part.confirm === "pending";
  const done = part.result !== undefined;
  const state =
    part.denied || part.confirm === "denied"
      ? "Denied"
      : done
        ? "Done"
        : pending
          ? "Needs approval"
          : "Running";
  return (
    <div
      className="tool"
      data-state={pending ? "pending" : done ? "done" : "run"}
    >
      <button
        type="button"
        className="tool-head"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <Px name="bolt" size={13} />
        <span className="label">{toolLabel(part.name)}</span>
        <span className="m-mono m-faint">{state}</span>
      </button>
      {pending && (
        <div className="tool-ask">
          <span>
            This step{" "}
            {part.writes ? "changes something" : "reaches outside Mercury"}.
            Allow it?
          </span>
          <Btn
            tone="ghost"
            onClick={() =>
              answerConfirm(chatId, part.call_id, false).catch((e) =>
                toast.error(String(e.message ?? e)),
              )
            }
          >
            <Px name="close" /> Deny
          </Btn>
          <Btn
            tone="primary"
            onClick={() =>
              answerConfirm(chatId, part.call_id, true).catch((e) =>
                toast.error(String(e.message ?? e)),
              )
            }
          >
            <Px name="check" /> Allow
          </Btn>
        </div>
      )}
      {open && (
        <pre className="tool-body">
          {JSON.stringify(part.args, null, 2)}
          {done
            ? `\n\n→ ${typeof part.result === "string" ? part.result : JSON.stringify(part.result, null, 2)}`
            : ""}
        </pre>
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
              s.set({ keys, models });
              toast.success("Saved");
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
            <b>Ask before every tool call</b>
            <span>
              When off, read-only tools run without asking. Writes always ask.
            </span>
          </div>
          <Toggle
            label="Ask before every tool call"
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
      <p className="m-faint" style={{ margin: 0, fontSize: 12 }}>
        <Kbd>{MOD}</Kbd> <Kbd>Shift</Kbd> <Kbd>O</Kbd> starts a new run.{" "}
        <Kbd>Esc</Kbd> stops one.
      </p>
    </Dialog>
  );
}
