import { useEffect, useRef, useState } from "react";
import { sleep, typeOut, useInView } from "../lib/hooks";
import { Icon } from "./Icon";

/* ---------------------------------------------------------------- Try a message */

type Line = { id: number; from: "me" | "them"; text: string; react?: string; read?: boolean };

function replyTo(text: string): string {
  const t = text.toLowerCase();
  if (/\b(hi|hey|hello|yo)\b/.test(t)) return "Hey. Good to see you here.";
  if (/\?$/.test(t.trim())) return "Good question. Let me check and get back to you.";
  if (/(ship|deploy|merge|release)/.test(t)) return "Ship it. I'll watch the logs.";
  if (/(thanks|thank you|ty)/.test(t)) return "Anytime.";
  if (/(lunch|coffee|food)/.test(t)) return "Coffee in ten?";
  if (t.length < 8) return "Got it.";
  return "Makes sense. I'll pick it up after lunch.";
}

/** A working composer. Type, press Enter, and watch it land. */
export function TryMessage() {
  const [lines, setLines] = useState<Line[]>([
    { id: -3, from: "them", text: "Hey, it's Maya. This one is a real composer.", read: true },
    { id: -2, from: "me", text: "So I can just type here?", read: true },
    { id: 1, from: "them", text: "Try it. Send me anything.", read: true },
  ]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const idRef = useRef(2);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" });
  }, [lines, typing]);

  const send = async () => {
    const t = text.trim();
    if (!t) return;
    const mine = idRef.current++;
    setLines((l) => [...l.slice(-6), { id: mine, from: "me", text: t.slice(0, 140) }]);
    setText("");
    await sleep(700);
    setLines((l) => l.map((x) => (x.id === mine ? { ...x, read: true } : x)));
    setTyping(true);
    await sleep(900 + Math.min(1400, t.length * 18));
    setTyping(false);
    setLines((l) => [...l.slice(-6), { id: idRef.current++, from: "them", text: replyTo(t) }]);
  };

  const react = (id: number) =>
    setLines((l) => l.map((x) => (x.id === id ? { ...x, react: x.react ? undefined : "❤" } : x)));

  return (
    <div className="demo try">
      <header className="demo-head">
        <span className="av" style={{ background: "#e0793a" }}>
          MO
        </span>
        <b>Maya Ortiz</b>
        <span className="w-online">{typing ? "typing…" : "online"}</span>
      </header>
      <div className="try-msgs" ref={box} aria-live="polite">
        {lines.map((m) => (
          <button
            type="button"
            key={m.id}
            className={`bub ${m.from}`}
            onDoubleClick={() => react(m.id)}
            title="Double-click to react"
          >
            <span>{m.text}</span>
            {m.from === "me" && <i className={`tick${m.read ? " read" : ""}`} aria-hidden />}
            {m.react && <em className="react">{m.react}</em>}
          </button>
        ))}
        {typing && (
          <div className="bub them typing" aria-hidden>
            <i />
            <i />
            <i />
          </div>
        )}
      </div>
      <form
        className="try-compose"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write to Maya and press Enter"
          maxLength={140}
          aria-label="Message Maya"
        />
        <button type="submit" className={`w-send${text.trim() ? " live" : ""}`} aria-label="Send">
          <Icon.up />
        </button>
      </form>
      <p className="demo-foot">Double-click a message to react.</p>
    </div>
  );
}

/* ---------------------------------------------------------------- Docks */

const CHANNELS: Record<string, { who: string; tone: string; text: string }[]> = {
  general: [
    { who: "Leo", tone: "#9bc47c", text: "Welcome Priya. Grab a coffee, the onboarding doc is pinned." },
    { who: "Priya", tone: "#c58fd0", text: "Thanks all. Starting with the auth tickets." },
  ],
  design: [
    { who: "Sofia", tone: "#d6a24b", text: "New type scale is in Figma. Bricolage for display, General Sans for UI." },
    { who: "Leo", tone: "#9bc47c", text: "The 28 to 22 step feels right on phones." },
  ],
  "ship-it": [
    { who: "Noah", tone: "#5aa9e6", text: "v0.3.0 is out. Email sign-in and the weekly changelog." },
    { who: "Maya", tone: "#e0793a", text: "Rollback plan is in the thread if anything looks off." },
  ],
  random: [
    { who: "Priya", tone: "#c58fd0", text: "Who keeps leaving one oat milk in the fridge." },
    { who: "Noah", tone: "#5aa9e6", text: "It is a gift. Accept it." },
  ],
};

const MEMBERS = [
  { n: "MO", tone: "#e0793a", role: "Owner" },
  { n: "NK", tone: "#5aa9e6", role: "Admin" },
  { n: "SR", tone: "#d6a24b", role: "Member" },
  { n: "LB", tone: "#9bc47c", role: "Member" },
  { n: "PS", tone: "#c58fd0", role: "Member" },
];

export function DockDemo() {
  const [ch, setCh] = useState<keyof typeof CHANNELS>("general");
  const [copied, setCopied] = useState(false);
  const [unread, setUnread] = useState<Record<string, number>>({ design: 2, "ship-it": 1 });
  return (
    <div className="demo dock">
      <aside className="dock-side">
        <div className="dock-name">
          <em>N</em>
          <b>Night Owls</b>
        </div>
        <nav aria-label="Channels">
          {(Object.keys(CHANNELS) as (keyof typeof CHANNELS)[]).map((c) => (
            <button
              type="button"
              key={c}
              className={c === ch ? "is-on" : ""}
              onClick={() => {
                setCh(c);
                setUnread((u) => ({ ...u, [c]: 0 }));
              }}
            >
              <Icon.hash /> {c}
              {!!unread[c] && <b className="dock-unread">{unread[c]}</b>}
            </button>
          ))}
        </nav>
        <button
          type="button"
          className={`dock-invite${copied ? " done" : ""}`}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText("https://getmercury.pplx.app/#/join/night-owls");
            } catch {
              /* clipboard blocked: still show the state */
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? <Icon.check /> : <Icon.copy />}
          {copied ? "Invite link copied" : "Copy invite link"}
        </button>
      </aside>
      <section className="dock-main">
        <header>
          <Icon.hash /> <b>{ch}</b>
          <span className="dock-members" aria-label="Members">
            {MEMBERS.map((m) => (
              <span key={m.n} className="av sm" style={{ background: m.tone }} title={`${m.n}, ${m.role}`}>
                {m.n}
              </span>
            ))}
          </span>
        </header>
        <div className="dock-msgs" key={ch}>
          {CHANNELS[ch].map((m, i) => (
            <div className="dock-msg" key={i} style={{ ["--i" as string]: i }}>
              <span className="av" style={{ background: m.tone }}>
                {m.who.slice(0, 1)}
              </span>
              <div>
                <b>{m.who}</b>
                <p>{m.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- Grace */

type Phase = "idle" | "thinking" | "reading" | "asking" | "approved" | "declined";
const EFFORT = { Fast: 0.6, Think: 1, Deep: 1.5 } as const;

export function GraceDemo() {
  const [ref, inView] = useInView<HTMLDivElement>();
  const [phase, setPhase] = useState<Phase>("idle");
  const [thought, setThought] = useState("");
  const [answer, setAnswer] = useState("");
  const [effort, setEffort] = useState<keyof typeof EFFORT>("Think");
  const run = useRef(0);
  const started = useRef(false);

  const go = async () => {
    const me = ++run.current;
    const alive = () => run.current === me;
    const k = EFFORT[effort];
    setAnswer("");
    setThought("");
    setPhase("thinking");
    await typeOut(
      effort === "Fast"
        ? "Check open tasks, then add the follow-up."
        : "They want a follow-up after the review. First I should see what is already on the list so I do not add a duplicate.",
      setThought,
      alive,
      14 / k,
    );
    if (!alive()) return;
    setPhase("reading");
    await sleep(1100 * k);
    if (!alive()) return;
    setPhase("asking");
  };

  useEffect(() => {
    if (inView && !started.current) {
      started.current = true;
      void go();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);

  const decide = async (yes: boolean) => {
    const me = run.current;
    setPhase(yes ? "approved" : "declined");
    await typeOut(
      yes ? "Added “Send review notes to Maya” for Friday. You have three open tasks this week." : "No problem, I left your list as it was. Want me to draft the notes instead?",
      setAnswer,
      () => run.current === me,
      18,
    );
  };

  const steps = phase === "idle" ? 0 : phase === "thinking" ? 1 : phase === "reading" ? 2 : 3;

  return (
    <div className="demo grace" ref={ref}>
      <div className="grace-ask">
        <span className="av" style={{ background: "#3a332e" }}>
          You
        </span>
        <p>Remind me to send Maya the review notes on Friday.</p>
      </div>
      <div className="grace-run">
        <div className="grace-meta">
          <span className="grace-name">
            <Icon.bot /> Grace
          </span>
          <span className="grace-steps" aria-label={`Step ${steps} of 3`}>
            {[1, 2, 3].map((s) => (
              <i key={s} className={s <= steps ? "on" : ""} />
            ))}
          </span>
        </div>
        {phase !== "idle" && (
          <details className="grace-think" open={phase === "thinking"}>
            <summary>{phase === "thinking" ? "Thinking" : "Thought for a moment"}</summary>
            <p>{thought}</p>
          </details>
        )}
        {(phase === "reading" || steps >= 3) && (
          <div className="tool">
            <span className="tool-name">list_tasks</span>
            <span className="tool-state">{phase === "reading" ? <i className="spin" /> : "3 open"}</span>
          </div>
        )}
        {steps >= 3 && (
          <div className={`tool write ${phase}`}>
            <div className="tool-row">
              <span className="tool-name">create_task</span>
              <span className="tool-state">{phase === "asking" ? "Needs your OK" : phase === "approved" ? "Done" : "Declined"}</span>
            </div>
            <pre>{`title: "Send review notes to Maya"\ndue:   Friday`}</pre>
            {phase === "asking" && (
              <div className="tool-actions">
                <button type="button" className="btn-sm primary" onClick={() => decide(true)}>
                  Approve
                </button>
                <button type="button" className="btn-sm" onClick={() => decide(false)}>
                  Decline
                </button>
              </div>
            )}
          </div>
        )}
        {answer && <p className="grace-answer">{answer}</p>}
      </div>
      <div className="grace-foot">
        <div className="seg" role="radiogroup" aria-label="Effort">
          {(Object.keys(EFFORT) as (keyof typeof EFFORT)[]).map((e) => (
            <button key={e} type="button" role="radio" aria-checked={e === effort} className={e === effort ? "on" : ""} onClick={() => setEffort(e)}>
              {e}
            </button>
          ))}
        </div>
        <button type="button" className="btn-sm" onClick={() => void go()}>
          Run again
        </button>
      </div>
    </div>
  );
}
