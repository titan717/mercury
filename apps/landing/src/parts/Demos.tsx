import { useEffect, useRef, useState } from "react";
import { Px, type PxName } from "./Px";
import { Cube, type Tone } from "./Voxel";
import { sleep, useInView } from "../lib/hooks";
import { CHANGELOG_ENTRIES } from "../../../../src/lib/changelogData";
import { AGENTS, detectPlatform, downloadInstaller, type AgentId } from "../../../../src/lib/agents/installers";

/* ---------------------------------------------------------------- Messages */

type Line = { id: number; who: "me" | "maya"; text: string; react?: boolean };

const REPLIES = [
  "Oh nice. No rush, I will look tonight.",
  "Love that. Send it over when it feels ready.",
  "Got it. Talk tomorrow?",
];

export function TryMessage() {
  const [lines, setLines] = useState<Line[]>([
    { id: 1, who: "maya", text: "How did the sketches turn out?" },
    { id: 2, who: "me", text: "Better than I hoped. The little bell is my favourite." },
    { id: 3, who: "maya", text: "Show me whenever you are ready. No rush." },
  ]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const n = useRef(4);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" });
  }, [lines, typing]);

  const send = async () => {
    const t = text.trim();
    if (!t || typing) return;
    setText("");
    setLines((l) => [...l, { id: n.current++, who: "me", text: t }]);
    await sleep(700);
    setTyping(true);
    await sleep(1200 + Math.random() * 600);
    setTyping(false);
    setLines((l) => [...l, { id: n.current++, who: "maya", text: REPLIES[(n.current / 2) % REPLIES.length | 0] }]);
  };

  return (
    <div className="demo thread-demo">
      <div className="demo-head">
        <span className="av" data-tone="peach">MO</span>
        <span className="card-title">
          <strong>Maya Ortiz</strong>
          <span>{typing ? "typing" : "online"}</span>
        </span>
      </div>
      <div className="demo-lines" ref={box} aria-live="polite">
        {lines.map((l) => (
          <p
            key={l.id}
            className="bub"
            data-who={l.who === "me" ? "me" : "noor"}
            onDoubleClick={() => setLines((s) => s.map((x) => (x.id === l.id ? { ...x, react: !x.react } : x)))}
          >
            {l.text}
            {l.react && (
              <span className="bub-react" aria-label="Liked">
                <Px name="heart" size={10} />
              </span>
            )}
          </p>
        ))}
        {typing && (
          <p className="bub dots" data-who="noor" aria-label="Maya is typing">
            <i /><i /><i />
          </p>
        )}
      </div>
      <form
        className="demo-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write back to Maya"
          aria-label="Write a message"
          maxLength={160}
        />
        <button type="submit" className="send" disabled={!text.trim()} aria-label="Send">
          <Px name="up" size={14} />
        </button>
      </form>
      <p className="demo-hint">Double click a bubble to like it.</p>
    </div>
  );
}

/* ---------------------------------------------------------------- Docks */

const CHANNELS: { id: string; name: string; tone: Tone; lines: [string, string, string][] }[] = [
  {
    id: "general",
    name: "general",
    tone: "lilac",
    lines: [
      ["Ava", "lilac", "Welcome to Night Owls. Grab a coffee and say hi."],
      ["Jun", "sky", "Hi all. Here for the late night build sessions."],
      ["Noor", "rose", "Pinned the schedule for this week."],
    ],
  },
  {
    id: "design",
    name: "design",
    tone: "peach",
    lines: [
      ["Maya", "peach", "New icon set is up. Every glyph sits on a 7 by 7 grid."],
      ["Ava", "lilac", "The bell is so cute now."],
      ["Maya", "peach", "Next up: softer shadows on cards."],
    ],
  },
  {
    id: "ship-log",
    name: "ship-log",
    tone: "mint",
    lines: [
      ["Jun", "sky", "Plugins are live. One script installs your agents."],
      ["Noor", "rose", "Changelog goes out Monday morning."],
      ["Ava", "lilac", "Onboarding takes about a minute now."],
    ],
  },
];

export function DockDemo() {
  const [ch, setCh] = useState(0);
  const [copied, setCopied] = useState(false);
  const c = CHANNELS[ch];
  return (
    <div className="demo dock-demo">
      <div className="dock-top">
        <Cube tone="lilac" size={40} />
        <span className="card-title">
          <strong>Night Owls</strong>
          <span>214 members, 12 here now</span>
        </span>
        <button
          type="button"
          className="chip-btn"
          data-done={copied || undefined}
          onClick={() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
        >
          <Px name={copied ? "check" : "link"} size={12} />
          {copied ? "Invite copied" : "Invite"}
        </button>
      </div>
      <div className="tabs" role="tablist" style={{ ["--i" as string]: ch, ["--n" as string]: CHANNELS.length }}>
        <span className="tabs-ink" aria-hidden />
        {CHANNELS.map((x, i) => (
          <button key={x.id} type="button" role="tab" aria-selected={i === ch} onClick={() => setCh(i)}>
            <Px name="hash" size={11} />
            {x.name}
          </button>
        ))}
      </div>
      <div className="dock-lines" key={c.id}>
        {c.lines.map(([who, tone, text], i) => (
          <div className="dock-line" key={i} style={{ ["--i" as string]: i }}>
            <span className="av sm" data-tone={tone}>{who[0]}</span>
            <span>
              <strong>{who}</strong>
              <span>{text}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Agents */

const AGENT_ICON: Record<AgentId, PxName> = {
  cursor: "cursor",
  codex: "brackets",
  opencode: "terminal",
  antigravity: "rocket",
  claude: "asterisk",
};

type Phase = "idle" | "reading" | "waiting" | "writing" | "done";

export function AgentDemo() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [ref, inView] = useInView<HTMLDivElement>("0px 0px -30% 0px");
  const started = useRef(false);
  useEffect(() => {
    if (inView && !started.current) {
      started.current = true;
      void (async () => {
        await sleep(500);
        await run();
      })();
    }
    // run is stable enough for a one-shot start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);
  const run = async () => {
    setPhase("reading");
    await sleep(1400);
    setPhase("waiting");
  };
  const allow = async () => {
    setPhase("writing");
    await sleep(1200);
    setPhase("done");
  };
  const step = { idle: 0, reading: 1, waiting: 2, writing: 2, done: 3 }[phase];
  const rows: [PxName, Tone, string, string, boolean][] = [
    ["search", "sky", "Read the launch thread", "Looks things up", step > 1],
    ["compose", "peach", "Draft a reply to Noor", "Changes something", phase === "done"],
  ];
  return (
    <div className="demo run-demo" data-phase={phase} ref={ref}>
      <div className="run-ask">
        <span className="bub" data-who="me">Find what the team said about the launch and draft a reply</span>
      </div>
      <div className="run-head">
        <span className="cube-ic" data-tone="lilac"><Px name="spark" size={13} /></span>
        <strong>Agent</strong>
        <span className="phase" data-phase={phase}>
          <i />
          {{ idle: "Ready", reading: "Working", waiting: "Needs you", writing: "Working", done: "Finished" }[phase]}
        </span>
        <span className="meter" aria-hidden>
          {[1, 2, 3].map((k) => (
            <i key={k} data-on={step >= k || undefined} />
          ))}
        </span>
      </div>
      <div className="run-rows">
        {phase === "idle" ? (
          <button type="button" className="btn primary run-go" onClick={() => void run()}>
            <Px name="play" size={12} /> Run it
          </button>
        ) : (
          rows.slice(0, phase === "reading" ? 1 : 2).map(([icon, tone, title, sub, ok], i) => (
            <div className="run-row" key={title} data-state={ok ? "done" : i === 1 && phase === "waiting" ? "wait" : "run"}>
              <span className="cube-ic lg" data-tone={tone}>
                <Px name={icon} size={14} />
                {ok && <span className="tick"><Px name="check" size={8} /></span>}
              </span>
              <span className="card-title">
                <strong>{title}</strong>
                <span>{sub}</span>
              </span>
              <span className="row-state">{ok ? "Done" : i === 1 && phase === "waiting" ? "Waiting for you" : "Running"}</span>
            </div>
          ))
        )}
        {phase === "waiting" && (
          <div className="run-approve">
            <p>To Noor: "Friday works. Shipping the smaller version, softer glow."</p>
            <div>
              <button type="button" className="btn ghost" onClick={() => setPhase("idle")}>
                Not now
              </button>
              <button type="button" className="btn primary" onClick={() => void allow()}>
                <Px name="check" size={12} /> Allow once
              </button>
            </div>
          </div>
        )}
        {phase === "done" && (
          <div className="run-done">
            <p>Draft saved to your notes. Edit it before you send.</p>
            <button type="button" className="btn ghost" onClick={() => setPhase("idle")}>
              <Px name="repost" size={12} /> Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function AgentPicker() {
  const [picked, setPicked] = useState<AgentId[]>(["cursor", "claude"]);
  const [saved, setSaved] = useState<string | null>(null);
  const toggle = (id: AgentId) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <div className="picker">
      <div className="picker-grid">
        {AGENTS.map((a) => {
          const on = picked.includes(a.id);
          return (
            <button key={a.id} type="button" className="pick" data-on={on || undefined} aria-pressed={on} onClick={() => toggle(a.id)}>
              <span className="cube-ic lg" data-tone={a.tone}>
                <Px name={AGENT_ICON[a.id]} size={15} />
              </span>
              <span className="card-title">
                <strong>{a.name}</strong>
                <span>{a.maker}</span>
              </span>
              <span className="pick-box" aria-hidden>{on && <Px name="check" size={10} />}</span>
            </button>
          );
        })}
      </div>
      <div className="picker-foot">
        <span className="m-faint">
          {saved ? `Saved ${saved}. Run it in a terminal.` : picked.length ? `${picked.length} picked. One script installs them and what they need.` : "Pick at least one."}
        </span>
        <button
          type="button"
          className="btn primary"
          disabled={!picked.length}
          onClick={() => setSaved(downloadInstaller(picked, detectPlatform()))}
        >
          <Px name="download" size={12} /> Get the script
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Pace */

const PACES: { id: string; name: string; sub: string; icon: PxName; tone: Tone; lets: string[] }[] = [
  { id: "all", name: "Everything", sub: "Messages, docks and calls as they happen", icon: "bell", tone: "lilac", lets: ["Noor: Still good for Friday?", "Night Owls: 3 new in #design", "Agent finished a run"] },
  { id: "people", name: "Just people", sub: "Direct messages and calls. Docks wait for you", icon: "chat", tone: "rose", lets: ["Noor: Still good for Friday?", "Maya is calling"] },
  { id: "quiet", name: "Quiet evenings", sub: "Everything by day, only calls from 22:00 to 08:00", icon: "clock", tone: "mint", lets: ["Maya is calling"] },
];

export function PaceDemo() {
  const [i, setI] = useState(2);
  const p = PACES[i];
  return (
    <div className="pace">
      <div className="pace-list" role="radiogroup" aria-label="How loud should Mercury be">
        {PACES.map((x, k) => (
          <button key={x.id} type="button" role="radio" aria-checked={k === i} className="pace-opt" onClick={() => setI(k)}>
            <span className="cube-ic" data-tone={x.tone}><Px name={x.icon} size={13} /></span>
            <span className="card-title">
              <strong>{x.name}</strong>
              <span>{x.sub}</span>
            </span>
            <span className="radio" aria-hidden />
          </button>
        ))}
      </div>
      <div className="pace-phone" aria-live="polite">
        <span className="pace-time">22:40</span>
        <div className="pace-notes" key={p.id}>
          {p.lets.map((t, k) => (
            <div className="note" key={t} style={{ ["--i" as string]: k }}>
              <span className="cube-ic sm" data-tone={p.tone}><Px name="logo" size={10} /></span>
              <span>{t}</span>
            </div>
          ))}
          <p className="pace-rest">
            {i === 0 ? "Nothing held back." : i === 1 ? "Dock chatter is waiting in Activity." : "The rest is waiting for morning."}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Changelog */

const KIND: Record<string, [string, Tone]> = { new: ["New", "lilac"], improved: ["Better", "sky"], fixed: ["Fixed", "mint"] };

export function ChangelogList() {
  const e = CHANGELOG_ENTRIES[0];
  return (
    <div className="log">
      <div className="log-head">
        <span className="log-ver">v{e.version}</span>
        <span className="m-faint">
          Week of {new Date(e.date + "T12:00:00").toLocaleDateString("en", { month: "long", day: "numeric" })}
        </span>
      </div>
      <h3>{e.title}</h3>
      <p className="log-sum">{e.summary}</p>
      <ul>
        {e.items.slice(0, 5).map((it, k) => (
          <li key={it.title} style={{ ["--i" as string]: k }}>
            <span className="kind" data-tone={KIND[it.kind][1]}>{KIND[it.kind][0]}</span>
            <span>
              <strong>{it.title}</strong>
              <span>{it.body}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
