import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { Px, type PxName } from "../px";
import { Btn, Ib, useTitle } from "../kit";
import { Markdown } from "../../lib/ai/markdown";
import { toast } from "../../stores/toast";
import { useDevice } from "../../lib/device/bridge";
import {
  AGENT_META,
  MODE_WORD,
  answerPermission,
  deriveTurns,
  fetchModels,
  fmtTokens,
  forkChat,
  interrupt,
  sendPrompt,
  setChatConfig,
  useDeviceChats,
  useDeviceRuns,
  watchChat,
  type AgentModel,
  type ApprovalMode,
  type ChatAgent,
  type DeviceChat,
  type Effort,
  type Turn,
  type TurnPart,
} from "../../lib/device/agentChats";
import { useDevicePrefs } from "../../lib/device/prefs";
import { Choice, Sheet } from "./Sheet";

export const AGENT_ICON: Record<ChatAgent, PxName> = {
  claude: "asterisk",
  codex: "brackets",
  cursor: "cursor",
};

/** Small words for "still going", picked per run so they don't flicker. */
const VERBS = [
  "Sussing",
  "Musing",
  "Percolating",
  "Pondering",
  "Tinkering",
  "Noodling",
  "Mulling",
  "Brewing",
  "Untangling",
  "Sifting",
  "Simmering",
  "Piecing it together",
];

function useNow(on: boolean, every = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [on, every]);
  return now;
}

export function fmtDur(ms: number) {
  if (ms < 1000) return `${Math.max(0, Math.round(ms))}ms`;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

/* ---------------------------------------------------------------- run view */

export function DeviceRun({ chatId }: { chatId: string }) {
  const nav = useNavigate();
  const chat = useDeviceChats((s) => s.chats.find((c) => c.id === chatId));
  const live = useDeviceRuns((s) => s.live[chatId]);
  const devName = useDevice((s) => s.info?.name);
  const phase = useDevice((s) => s.phase);
  useTitle(chat ? `${chat.title} · Agents` : "Agents");
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useEffect(() => watchChat(chatId), [chatId]);

  const turns = useMemo(
    () => (chat ? deriveTurns(chat.events) : []),
    [chat?.events],
  );

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  });

  if (!chat) return null;
  const meta = AGENT_META[chat.agent];
  const busy = !!live?.busy;
  const link = live?.link ?? "closed";
  const lastUser = [...turns].reverse().find((t) => t.kind === "user") as
    Extract<Turn, { kind: "user" }> | undefined;

  const send = (text: string) => {
    stick.current = true;
    const ctx = useDevicePrefs.getState().globalContext.trim();
    const first = !chat.events.some((e) => e.ev.type === "user");
    sendPrompt(chatId, first && ctx ? `${ctx}\n\n${text}` : text);
  };

  return (
    <>
      <header className="pane-head">
        <Ib label="All runs" className="back" onClick={() => nav("/ai")}>
          <Px name="back" />
        </Ib>
        <span className="cube d-head-cube" data-tone={meta.tone} aria-hidden>
          <Px name={AGENT_ICON[chat.agent]} size={14} />
        </span>
        <div className="title-block">
          <h2>{chat.title}</h2>
          <span className="sub m-mono d-link-line">
            <span
              className="d-link"
              data-link={phase === "online" ? link : "closed"}
              aria-hidden
            />
            {meta.name} on {devName ?? "your device"}
            {chat.cwd ? ` · ${chat.cwd}` : ""}
          </span>
        </div>
        <Ib
          label="Open a terminal for this chat"
          onClick={() =>
            nav(
              `/ai/term?program=${chat.agent}${chat.cwd ? `&cwd=${encodeURIComponent(chat.cwd)}` : ""}`,
            )
          }
        >
          <Px name="terminal" />
        </Ib>
        <Ib
          label="Delete chat"
          onClick={() => {
            if (
              !window.confirm(
                "Delete this chat from Mercury? The transcript stays on your device.",
              )
            )
              return;
            useDeviceChats.getState().remove(chatId);
            nav("/ai");
          }}
        >
          <Px name="trash" />
        </Ib>
      </header>
      {link === "retrying" && phase === "online" && (
        <div className="d-banner" role="status">
          <span className="rt-dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          Reconnecting to your device. Nothing is lost; the run keeps going
          there.
        </div>
      )}
      {live?.error && link !== "open" && (
        <div className="d-banner" data-tone="bad" role="alert">
          {live.error}
          <Btn tone="ghost" onClick={() => nav("/ai/device")}>
            Check device
          </Btn>
        </div>
      )}
      <div
        className="thread agent-thread"
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        <div className="agent-col">
          {!turns.length ? (
            <Welcome chat={chat} onPick={(t) => send(t)} />
          ) : (
            turns.map((t, i) =>
              t.kind === "user" ? (
                <div key={t.key} className="turn-user">
                  <div className="bubble">{t.text}</div>
                </div>
              ) : t.kind === "notice" ? (
                <SystemNotice key={t.key} text={t.text} />
              ) : (
                <DeviceTurn
                  key={t.key}
                  turn={t}
                  chat={chat}
                  last={i === turns.length - 1}
                  busy={busy && i === turns.length - 1}
                  since={live?.since}
                  label={live?.label}
                  onRetry={lastUser ? () => send(lastUser.text) : undefined}
                />
              ),
            )
          )}
          {busy && turns[turns.length - 1]?.kind !== "agent" && (
            <WorkingLine
              since={live?.since}
              label={live?.label}
              tools={0}
              thoughts={0}
              seed={chat.events.length}
            />
          )}
        </div>
      </div>
      <div className="agent-col d-composer-wrap">
        <DeviceComposer
          chat={chat}
          busy={busy}
          onSend={send}
          onStop={() => interrupt(chatId)}
        />
      </div>
    </>
  );
}

function Welcome({
  chat,
  onPick,
}: {
  chat: DeviceChat;
  onPick: (t: string) => void;
}) {
  const prompts = useDevicePrefs((s) => s.prompts);
  const meta = AGENT_META[chat.agent];
  return (
    <div className="d-welcome">
      <span className="cube d-welcome-cube" data-tone={meta.tone} aria-hidden>
        <Px name={AGENT_ICON[chat.agent]} size={22} />
      </span>
      <h3>How can I help you today?</h3>
      <p className="m-faint">
        {meta.name} runs on your device, in{" "}
        {chat.cwd ? <code>{chat.cwd}</code> : "your workspace"}. It reads and
        changes real files there, and asks before anything risky unless you say
        otherwise.
      </p>
      <div className="d-starters">
        {prompts.slice(0, 3).map((p) => (
          <button
            key={p.id}
            type="button"
            className="d-starter"
            onClick={() => onPick(p.text)}
          >
            <span>{p.title}</span>
            <Px name="arrow" size={12} />
          </button>
        ))}
      </div>
    </div>
  );
}

function SystemNotice({ text }: { text: string }) {
  return (
    <div className="d-notice" role="note">
      <span className="d-notice-line" aria-hidden />
      <span className="d-notice-text m-mono">{text}</span>
      <span className="d-notice-line" aria-hidden />
    </div>
  );
}

/* ---------------------------------------------------------------- one agent turn */

const DeviceTurn = memo(function DeviceTurn({
  turn,
  chat,
  last,
  busy,
  since,
  label,
  onRetry,
}: {
  turn: Extract<Turn, { kind: "agent" }>;
  chat: DeviceChat;
  last: boolean;
  busy: boolean;
  since?: number;
  label?: string;
  onRetry?: () => void;
}) {
  const nav = useNavigate();
  const meta = AGENT_META[chat.agent];
  const tools = turn.parts.filter((p) => p.type === "tool").length;
  const thoughts = turn.parts.filter((p) => p.type === "reasoning").length;
  const waiting = turn.parts.some(
    (p) => p.type === "permission" && !p.resolved,
  );
  const text = turn.parts
    .filter((p): p is Extract<TurnPart, { type: "text" }> => p.type === "text")
    .map((p) => p.text)
    .join("\n\n");
  const phase = waiting
    ? "waiting"
    : busy
      ? "working"
      : !turn.done
        ? "stopped"
        : turn.ok === false
          ? "error"
          : "done";
  const WORD = {
    waiting: "Needs you",
    working: "Working",
    stopped: "Paused",
    error: "Hit a snag",
    done: "Finished",
  } as const;
  const lastPart = turn.parts[turn.parts.length - 1];
  const thinkingNow = busy && lastPart?.type === "reasoning";
  const u = turn.usage;
  const cachePct =
    u && u.input + u.cache > 0
      ? Math.round((u.cache / (u.input + u.cache)) * 100)
      : 0;

  return (
    <div className="turn-agent rt d-turn" data-phase={phase}>
      <div className="rt-head">
        <span className="rt-me" data-tone={meta.tone} aria-hidden>
          <Px name={AGENT_ICON[chat.agent]} size={14} />
        </span>
        <strong>{meta.short}</strong>
        <span className="rt-phase" data-phase={phase}>
          <i aria-hidden />
          {WORD[phase]}
        </span>
      </div>
      <div className="rt-body">
        {turn.parts.map((p, i) => {
          if (p.type === "text")
            return <Markdown key={i} text={p.text} className="agent-md" />;
          if (p.type === "reasoning")
            return (
              <Thought
                key={i}
                part={p}
                live={thinkingNow && i === turn.parts.length - 1}
              />
            );
          if (p.type === "tool")
            return <DeviceTool key={p.id} part={p} live={busy} />;
          if (p.type === "permission")
            return p.tool === "AskUserQuestion" ? (
              <Questionnaire
                key={p.id}
                part={p}
                chatId={chat.id}
                answered={chat.answers?.[p.id]}
              />
            ) : (
              <Permission key={p.id} part={p} chat={chat} />
            );
          return p.tone === "error" ? (
            <div key={i} className="rt-error" role="alert">
              <span className="cube" data-tone="rose" aria-hidden>
                <Px name="info" size={14} />
              </span>
              <span className="rt-error-copy">
                <strong>{meta.short} stopped</strong>
                <span>{p.text}</span>
              </span>
              {/not installed/i.test(p.text) ? (
                <Btn tone="secondary" onClick={() => nav("/ai/device/tools")}>
                  <Px name="download" /> Install
                </Btn>
              ) : /log ?in|auth|login|credential/i.test(p.text) ? (
                <Btn
                  tone="secondary"
                  onClick={() => nav(`/ai/term?program=${chat.agent}`)}
                >
                  <Px name="terminal" /> Sign in
                </Btn>
              ) : null}
            </div>
          ) : (
            <SystemNotice key={i} text={p.text} />
          );
        })}
      </div>
      {busy && !waiting && (
        <WorkingLine
          since={since ?? turn.at}
          label={label}
          tools={tools}
          thoughts={thoughts}
          thinking={thinkingNow}
          seed={turn.at}
        />
      )}
      {turn.done &&
        turn.ok === false &&
        turn.message &&
        !turn.parts.some((p) => p.type === "notice") && (
          <p className="rt-note">{turn.message}</p>
        )}
      {!busy && last && !turn.done && (
        <p className="rt-note">
          This turn didn't finish. Send a message to pick up where it stopped.
        </p>
      )}
      {!busy && (turn.done || !last) && (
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
          {chat.agent !== "cursor" && chat.agentSessionId && (
            <Ib
              label="Fork into a new chat"
              onClick={() => {
                const nid = forkChat(chat.id);
                if (nid) nav(`/ai/d/${nid}`);
              }}
            >
              <Px name="branch" />
            </Ib>
          )}
          {last && onRetry && (
            <Ib label="Ask again" onClick={onRetry}>
              <Px name="repost" />
            </Ib>
          )}
          {u && (
            <span
              className="rt-chip m-mono"
              title={`${u.input.toLocaleString()} in, ${u.output.toLocaleString()} out, ${u.cache.toLocaleString()} from cache`}
            >
              {fmtTokens(u.input)} in · {fmtTokens(u.output)} out
              {cachePct ? ` · ${cachePct}% cache` : ""}
            </span>
          )}
          {turn.durationMs !== undefined && (
            <span className="rt-chip m-mono">{fmtDur(turn.durationMs)}</span>
          )}
          {u && u.cost > 0 && (
            <span className="rt-chip m-mono">
              ${u.cost.toFixed(u.cost < 0.1 ? 3 : 2)}
            </span>
          )}
          {chat.model && <span className="rt-chip m-mono">{chat.model}</span>}
        </div>
      )}
    </div>
  );
});

function WorkingLine({
  since,
  label,
  tools,
  thoughts,
  thinking,
  seed,
}: {
  since?: number;
  label?: string;
  tools: number;
  thoughts: number;
  thinking?: boolean;
  seed: number;
}) {
  const now = useNow(true);
  const secs = since ? Math.max(0, Math.round((now - since) / 1000)) : 0;
  // A new word every ~7s, starting from a per-run offset, so it reads alive but calm.
  const verb =
    VERBS[(Math.floor(seed / 997) + Math.floor(secs / 7)) % VERBS.length];
  const bits = [`${secs}s`];
  if (tools) bits.push(`${tools} tool ${tools === 1 ? "call" : "calls"}`);
  if (thoughts)
    bits.push(`${thoughts} ${thoughts === 1 ? "thought" : "thoughts"}`);
  if (thinking) bits.push("thinking");
  else if (label && !/^(working|starting)$/i.test(label))
    bits.push(label.toLowerCase());
  return (
    <div
      className="status-line rt-status d-working"
      role="status"
      aria-live="polite"
    >
      <span className="d-cube-spin" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="shimmer" key={verb}>
        {verb}…
      </span>
      <span className="d-working-meta m-mono">{bits.join(" · ")}</span>
    </div>
  );
}

function Thought({
  part,
  live,
}: {
  part: Extract<TurnPart, { type: "reasoning" }>;
  live: boolean;
}) {
  const [open, setOpen] = useState(false);
  const secs = Math.max(1, Math.round((part.end - part.at) / 1000));
  return (
    <div className="d-thought" data-open={open || undefined}>
      <button
        type="button"
        className="think rt-think"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Px name="arrow" size={12} className="rt-caret" />
        {live ? (
          <span className="shimmer">Thinking…</span>
        ) : (
          `Thought for ${secs}s`
        )}
      </button>
      {open && <div className="think-body">{part.text}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- tools */

function toolLook(name: string): [PxName, string, string] {
  const n = name.toLowerCase();
  if (/^(read|view|notebookread)/.test(n)) return ["doc", "sky", "Read file"];
  if (/write|create/.test(n)) return ["compose", "peach", "Write file"];
  if (/edit|patch|apply|multiedit|filechange/.test(n))
    return ["compose", "peach", "Edit file"];
  if (/bash|shell|command|exec/.test(n))
    return ["terminal", "mint", "Run command"];
  if (/grep|glob|search|find|ls/.test(n)) return ["search", "lilac", "Search"];
  if (/web|fetch|url/.test(n)) return ["link", "sky", "Fetch page"];
  if (/todo/.test(n)) return ["check", "mint", "Update plan"];
  if (/task|agent/.test(n)) return ["spark", "rose", "Sub-agent"];
  if (/mcp/.test(n)) return ["plug", "lilac", name];
  return ["bolt", "lilac", name];
}

function inputSummary(input: unknown): string | undefined {
  if (!input || typeof input !== "object")
    return typeof input === "string" ? input : undefined;
  const o = input as Record<string, unknown>;
  for (const k of [
    "file_path",
    "path",
    "notebook_path",
    "command",
    "pattern",
    "url",
    "query",
    "description",
    "prompt",
  ]) {
    const v = o[k];
    if (typeof v === "string" && v.trim())
      return v.length > 140 ? `${v.slice(0, 140)}…` : v;
  }
  return undefined;
}

function DeviceTool({
  part,
  live,
}: {
  part: Extract<TurnPart, { type: "tool" }>;
  live: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [icon, tone, verb] = toolLook(part.name);
  const state =
    part.output === undefined
      ? live
        ? "running"
        : "stopped"
      : part.error
        ? "error"
        : "done";
  const sub =
    part.title && part.title !== part.name
      ? part.title
      : inputSummary(part.input);
  const took = part.doneAt ? part.doneAt - part.at : undefined;
  return (
    <div className="tool rt-tool d-tool" data-state={state}>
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
          <span className="label">{verb}</span>
          {sub && <span className="rt-tool-sub m-mono">{sub}</span>}
        </span>
        <span className="rt-state m-mono" data-state={state}>
          {state === "running" ? (
            <span className="shimmer">running</span>
          ) : state === "error" ? (
            "failed"
          ) : state === "stopped" ? (
            "stopped"
          ) : took !== undefined ? (
            fmtDur(took)
          ) : (
            "done"
          )}
        </span>
        <Px name="arrow" size={12} className="rt-caret" />
      </button>
      {open && (
        <div className="rt-detail">
          <div>
            <span className="rt-detail-k">Asked with</span>
            <pre className="d-pre">
              {typeof part.input === "string"
                ? part.input
                : JSON.stringify(part.input, null, 2)}
            </pre>
          </div>
          {part.output !== undefined && (
            <div>
              <span className="rt-detail-k">
                {part.error ? "Failed with" : "Came back with"}
              </span>
              <pre className="d-pre" data-error={part.error || undefined}>
                {part.output.length > 6000
                  ? `${part.output.slice(0, 6000)}\n…`
                  : part.output || "(nothing)"}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- permission + questions */

function Permission({
  part,
  chat,
}: {
  part: Extract<TurnPart, { type: "permission" }>;
  chat: DeviceChat;
}) {
  const [icon, tone, verb] = toolLook(part.tool);
  const sub = part.title ?? inputSummary(part.input);
  const meta = AGENT_META[chat.agent];
  if (part.resolved)
    return (
      <div className="d-perm-done" data-allow={part.allow ? "yes" : "no"}>
        <Px name={part.allow ? "check" : "close"} size={10} />
        {part.allow === undefined
          ? "Request expired"
          : part.allow
            ? "You allowed"
            : "You declined"}
        : {verb}
        {sub ? <span className="m-mono"> {sub}</span> : null}
      </div>
    );
  return (
    <div
      className="d-perm"
      role="group"
      aria-label={`${meta.short} asks to ${verb}`}
    >
      <div className="d-perm-head">
        <span className="cube" data-tone={tone} aria-hidden>
          <Px name={icon} size={14} />
        </span>
        <span>
          <strong>
            {meta.short} wants to {verb.toLowerCase()}
          </strong>
          <span className="d-perm-sub">
            Have a look first. Nothing runs until you choose.
          </span>
        </span>
      </div>
      {sub && <pre className="d-pre d-perm-what">{sub}</pre>}
      <div className="rt-ask-actions">
        <Btn
          tone="ghost"
          onClick={() => answerPermission(chat.id, part.id, false)}
        >
          Not now
        </Btn>
        <Btn
          tone="ghost"
          onClick={() => {
            setChatConfig(chat.id, { mode: "all" });
            answerPermission(chat.id, part.id, true);
          }}
        >
          Allow all in this chat
        </Btn>
        <Btn
          tone="primary"
          onClick={() => answerPermission(chat.id, part.id, true)}
        >
          <Px name="check" /> Allow once
        </Btn>
      </div>
    </div>
  );
}

interface Q {
  question: string;
  header?: string;
  multiSelect?: boolean;
  options?: { label: string; description?: string }[];
}

function Questionnaire({
  part,
  chatId,
  answered,
}: {
  part: Extract<TurnPart, { type: "permission" }>;
  chatId: string;
  answered?: Record<string, string>;
}) {
  const qs = (
    ((part.input as { questions?: Q[] })?.questions ?? []) as Q[]
  ).filter((q) => q && typeof q.question === "string");
  const [pick, setPick] = useState<Record<string, string[]>>({});
  const [other, setOther] = useState<Record<string, string>>({});
  if (part.resolved || answered)
    return (
      <div className="d-qa">
        {qs.map((q) => (
          <div key={q.question} className="d-qa-row">
            <span className="d-qa-q">{q.question}</span>
            <span className="d-qa-a">
              {answered?.[q.question] ??
                (part.allow === false ? "Skipped" : "Answered")}
            </span>
          </div>
        ))}
      </div>
    );
  const answer = (q: Q) =>
    [
      ...(pick[q.question] ?? []),
      ...(other[q.question]?.trim() ? [other[q.question].trim()] : []),
    ].join(", ");
  const ready = qs.every((q) => answer(q));
  const submit = () => {
    const answers = Object.fromEntries(qs.map((q) => [q.question, answer(q)]));
    const st = useDeviceChats.getState();
    const cur = st.chats.find((c) => c.id === chatId);
    st.patch(chatId, {
      answers: { ...(cur?.answers ?? {}), [part.id]: answers },
    });
    answerPermission(chatId, part.id, true, answers);
  };
  return (
    <div
      className="d-quiz"
      role="group"
      aria-label="The agent has a few questions"
    >
      {qs.map((q) => {
        const sel = pick[q.question] ?? [];
        return (
          <fieldset key={q.question} className="d-quiz-q">
            <legend>
              {q.header && <span className="d-quiz-tag">{q.header}</span>}
              {q.question}
            </legend>
            <div
              className="d-quiz-opts"
              role={q.multiSelect ? "group" : "radiogroup"}
            >
              {(q.options ?? []).map((o) => {
                const on = sel.includes(o.label);
                return (
                  <button
                    key={o.label}
                    type="button"
                    role={q.multiSelect ? "checkbox" : "radio"}
                    aria-checked={on}
                    className="d-quiz-opt"
                    onClick={() =>
                      setPick((p) => ({
                        ...p,
                        [q.question]: q.multiSelect
                          ? on
                            ? sel.filter((x) => x !== o.label)
                            : [...sel, o.label]
                          : on
                            ? []
                            : [o.label],
                      }))
                    }
                  >
                    <span className="d-quiz-mark" aria-hidden>
                      <Px name="check" size={9} />
                    </span>
                    <span>
                      <span className="d-quiz-label">{o.label}</span>
                      {o.description && (
                        <span className="d-quiz-desc">{o.description}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <input
              className="m-input d-quiz-other"
              placeholder="Or say it in your own words"
              value={other[q.question] ?? ""}
              onChange={(e) =>
                setOther((o) => ({ ...o, [q.question]: e.target.value }))
              }
            />
          </fieldset>
        );
      })}
      <div className="rt-ask-actions">
        <Btn
          tone="ghost"
          onClick={() =>
            answerPermission(
              chatId,
              part.id,
              false,
              undefined,
              "The user skipped these questions.",
            )
          }
        >
          Skip
        </Btn>
        <Btn tone="primary" disabled={!ready} onClick={submit}>
          <Px name="up" /> Send answers
        </Btn>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- composer */

const EFFORTS: { id: Effort; label: string; sub: string }[] = [
  { id: "low", label: "Low", sub: "Quick answers, fewer tokens" },
  { id: "medium", label: "Medium", sub: "A balanced default" },
  { id: "high", label: "High", sub: "Thinks longer on hard problems" },
  {
    id: "xhigh",
    label: "Extra high",
    sub: "For tricky bugs and big refactors",
  },
  { id: "max", label: "Max", sub: "Everything it has. Slow and costly" },
];

const APPROVALS: {
  id: Exclude<ApprovalMode, "plan">;
  label: string;
  sub: string;
  icon: PxName;
}[] = [
  {
    id: "ask",
    label: "Ask first",
    sub: "Checks with you before edits and commands",
    icon: "shield",
  },
  {
    id: "edits",
    label: "Allow edits",
    sub: "Edits files freely, asks before running commands",
    icon: "compose",
  },
  {
    id: "all",
    label: "Allow all",
    sub: "Never asks. Best inside a throwaway folder",
    icon: "bolt",
  },
];

type SheetId = "agent" | "approvals" | "effort" | "model" | "prompts" | null;

function DeviceComposer({
  chat,
  busy,
  onSend,
  onStop,
}: {
  chat: DeviceChat;
  busy: boolean;
  onSend: (t: string) => void;
  onStop: () => void;
}) {
  const [text, setText] = useState("");
  const [sheet, setSheet] = useState<SheetId>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const cfg = chat.config;
  const plan = cfg.mode === "plan";
  const lastBuild = useRef<Exclude<ApprovalMode, "plan">>(
    plan ? "ask" : (cfg.mode as Exclude<ApprovalMode, "plan">),
  );
  if (!plan) lastBuild.current = cfg.mode as Exclude<ApprovalMode, "plan">;
  const set = (p: Parameters<typeof setChatConfig>[1]) =>
    setChatConfig(chat.id, p);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(240, el.scrollHeight)}px`;
  }, [text]);

  const submit = () => {
    const t = text.trim();
    if (!t || busy) return;
    setText("");
    onSend(t);
  };
  const close = () => setSheet(null);

  return (
    <div className="m-composer" style={{ padding: 0 }}>
      <div className="composer-box d-composer">
        <textarea
          ref={ref}
          rows={1}
          value={text}
          autoFocus
          placeholder={
            busy
              ? `${AGENT_META[chat.agent].short} is working. Stop it to change course.`
              : plan
                ? "Describe what to plan"
                : "Ask for a change, a fix or an answer"
          }
          aria-label={`Message ${AGENT_META[chat.agent].name}`}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              submit();
            }
            if (e.key === "Escape" && busy) onStop();
          }}
        />
        <div className="composer-row d-chips-row">
          <div className="d-chips">
            <button
              type="button"
              className="d-chip"
              data-on={plan || undefined}
              onClick={() => setSheet("agent")}
            >
              <Px name={plan ? "eye" : "rocket"} size={12} />
              {plan ? "Plan" : "Build"}
            </button>
            {!plan && (
              <button
                type="button"
                className="d-chip"
                onClick={() => setSheet("approvals")}
              >
                <Px name="shield" size={12} />
                {MODE_WORD[cfg.mode][0].toUpperCase() +
                  MODE_WORD[cfg.mode].slice(1)}
              </button>
            )}
            {chat.agent !== "cursor" && (
              <button
                type="button"
                className="d-chip"
                onClick={() => setSheet("effort")}
              >
                <Px name="bolt" size={12} />
                {EFFORTS.find((e) => e.id === cfg.effort)?.label ?? "Default"}
              </button>
            )}
            {chat.agent === "claude" && (
              <button
                type="button"
                className="d-chip"
                aria-pressed={cfg.thinking}
                data-on={cfg.thinking || undefined}
                onClick={() => set({ thinking: !cfg.thinking })}
              >
                <Px name="spark" size={12} />
                Thinking
              </button>
            )}
            <button
              type="button"
              className="d-chip"
              onClick={() => setSheet("model")}
            >
              <Px name="frame" size={12} />
              <span className="d-chip-model">
                {cfg.model || chat.model || "Default model"}
              </span>
            </button>
            <button
              type="button"
              className="d-chip"
              onClick={() => setSheet("prompts")}
              aria-label="Saved prompts"
            >
              <Px name="bookmark" size={12} />
              Prompts
            </button>
          </div>
          {busy ? (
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
              onClick={submit}
            >
              <Px name="up" />
            </button>
          )}
        </div>
      </div>

      {sheet === "agent" && (
        <Sheet title="How should it work?" onClose={close}>
          <div role="radiogroup">
            <Choice
              on={!plan}
              icon="rocket"
              tone="mint"
              title="Build"
              sub="Makes changes and runs commands, within the approvals you set"
              onPick={() => (set({ mode: lastBuild.current }), close())}
            />
            <Choice
              on={plan}
              icon="eye"
              tone="sky"
              title="Plan"
              sub="Reads and proposes a plan. Changes nothing until you switch back"
              onPick={() => (set({ mode: "plan" }), close())}
            />
          </div>
        </Sheet>
      )}
      {sheet === "approvals" && (
        <Sheet title="Approvals" onClose={close}>
          <div role="radiogroup">
            {APPROVALS.map((a) => (
              <Choice
                key={a.id}
                on={cfg.mode === a.id}
                icon={a.icon}
                tone={a.id === "all" ? "peach" : "lilac"}
                title={a.label}
                sub={a.sub}
                onPick={() => (set({ mode: a.id }), close())}
              />
            ))}
          </div>
          {chat.agent === "cursor" && (
            <p className="d-sheet-note">
              Cursor's CLI can't pause for each step, so Ask first and Allow
              edits both keep it read-only and Allow all lets it change files.
            </p>
          )}
        </Sheet>
      )}
      {sheet === "effort" && (
        <Sheet title="Effort" onClose={close}>
          <div role="radiogroup">
            <Choice
              on={!cfg.effort}
              title="Default"
              sub="Whatever the model picks"
              onPick={() => (set({ effort: undefined }), close())}
            />
            {EFFORTS.map((e) => (
              <Choice
                key={e.id}
                on={cfg.effort === e.id}
                title={e.label}
                sub={e.sub}
                onPick={() => (set({ effort: e.id }), close())}
              />
            ))}
          </div>
        </Sheet>
      )}
      {sheet === "model" && (
        <ModelSheet
          chat={chat}
          onClose={close}
          onPick={(m) => (set({ model: m || undefined }), close())}
        />
      )}
      {sheet === "prompts" && (
        <PromptsSheet
          onClose={close}
          onPick={(t) => {
            setText((cur) => (cur.trim() ? `${cur}\n${t}` : t));
            close();
            requestAnimationFrame(() => ref.current?.focus());
          }}
          draft={text}
        />
      )}
    </div>
  );
}

function ModelSheet({
  chat,
  onClose,
  onPick,
}: {
  chat: DeviceChat;
  onClose: () => void;
  onPick: (id: string) => void;
}) {
  const [models, setModels] = useState<AgentModel[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const load = (fresh = false) => {
    setErr(null);
    fetchModels(chat.agent, fresh)
      .then(setModels)
      .catch((e) => setErr(String((e as Error).message ?? e)));
  };
  useEffect(() => load(), [chat.agent]);
  const cur = chat.config.model ?? "";
  const list = (models ?? []).filter(
    (m) =>
      !q ||
      `${m.id} ${m.label} ${m.note ?? ""}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const custom =
    q.trim() && !(models ?? []).some((m) => m.id === q.trim())
      ? q.trim()
      : null;
  return (
    <Sheet
      title={`${AGENT_META[chat.agent].short} models`}
      onClose={onClose}
      wide
      foot={
        <button type="button" className="d-linkbtn" onClick={() => load(true)}>
          <Px name="repost" size={11} /> Ask the CLI again
        </button>
      }
    >
      <label className="d-search">
        <Px name="search" size={12} />
        <input
          data-autofocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search, or type any model id"
          aria-label="Search models"
        />
      </label>
      {err && (
        <p className="d-sheet-note" data-tone="bad">
          {err}
        </p>
      )}
      {!models && !err && (
        <div className="d-sheet-note">
          <span className="shimmer">
            Asking {AGENT_META[chat.agent].name} which models you can use…
          </span>
        </div>
      )}
      <div role="radiogroup" className="d-models">
        {list.map((m) => (
          <Choice
            key={m.id || "default"}
            on={cur === m.id}
            title={m.label}
            sub={
              m.note ??
              (m.id ? (
                <span className="m-mono">{m.id}</span>
              ) : (
                "Your account's default"
              ))
            }
            trail={
              m.isDefault ? <span className="d-tag">default</span> : undefined
            }
            onPick={() => onPick(m.id)}
          />
        ))}
        {custom && (
          <Choice
            on={false}
            icon="plus"
            title={
              <>
                Use <span className="m-mono">{custom}</span>
              </>
            }
            sub="Any id the CLI accepts works here"
            onPick={() => onPick(custom)}
          />
        )}
        {models && !list.length && !custom && (
          <p className="d-sheet-note">No models match.</p>
        )}
      </div>
    </Sheet>
  );
}

function PromptsSheet({
  onClose,
  onPick,
  draft,
}: {
  onClose: () => void;
  onPick: (t: string) => void;
  draft: string;
}) {
  const prompts = useDevicePrefs((s) => s.prompts);
  const set = useDevicePrefs((s) => s.set);
  return (
    <Sheet
      title="Prompts"
      onClose={onClose}
      foot={
        draft.trim() ? (
          <Btn
            tone="secondary"
            onClick={() => {
              const title = window.prompt(
                "Name this prompt",
                draft.trim().slice(0, 40),
              );
              if (!title) return;
              set({
                prompts: [
                  { id: crypto.randomUUID(), title, text: draft.trim() },
                  ...prompts,
                ],
              });
              toast.success("Saved");
            }}
          >
            <Px name="bookmark" /> Save what you typed
          </Btn>
        ) : (
          <span className="d-sheet-note" style={{ margin: 0 }}>
            Type something in the box, then save it here to reuse it.
          </span>
        )
      }
    >
      {prompts.map((p) => (
        <div key={p.id} className="d-prompt">
          <button
            type="button"
            className="d-prompt-main"
            onClick={() => onPick(p.text)}
          >
            <span className="d-choice-title">{p.title}</span>
            <span className="d-choice-sub">{p.text}</span>
          </button>
          <Ib
            label={`Delete ${p.title}`}
            onClick={() =>
              set({ prompts: prompts.filter((x) => x.id !== p.id) })
            }
          >
            <Px name="trash" />
          </Ib>
        </div>
      ))}
      {!prompts.length && <p className="d-sheet-note">No saved prompts yet.</p>}
    </Sheet>
  );
}
