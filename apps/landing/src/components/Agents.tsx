import { useEffect, useRef, useState } from "react";
import { useInView, useKey } from "../lib/hooks";
import { sound } from "../lib/sound";
import { Cur } from "./Chrome";

const AGENTS = [
  { id: "opencode", label: "OpenCode", model: "opencode · your provider" },
  { id: "claude", label: "Claude Code", model: "claude code · anthropic-compatible" },
  { id: "codex", label: "Codex", model: "codex · openai-compatible" },
];
const EFFORT = ["low", "medium", "high"] as const;

type Line = { k: "you" | "think" | "tool" | "ok" | "ask" | "diff+" | "diff-" | "sub" | "done" | "dim"; t: string };

const SCRIPT = (agent: string, effort: string): Line[] => [
  { k: "you", t: "fix the failing date test and open a diff" },
  { k: "think", t: `${agent} · thinking · effort ${effort}` },
  { k: "tool", t: "read  src/lib/time.test.ts" },
  { k: "tool", t: "read  src/lib/time.ts" },
  { k: "dim", t: "expected '20:41', got '8:41 PM' — locale leaks into the formatter" },
  { k: "ask", t: "edit  src/lib/time.ts  (+2 −1)" },
];
const AFTER: Line[] = [
  { k: "diff-", t: "  return d.toLocaleTimeString()" },
  { k: "diff+", t: "  return d.toLocaleTimeString(\"en-GB\", {" },
  { k: "diff+", t: "    hour: \"2-digit\", minute: \"2-digit\" })" },
  { k: "sub", t: "subagent › run tests" },
  { k: "ok", t: "48 passed · 0 failed" },
  { k: "done", t: "done · 1 file changed · ready to commit" },
];

export function Agents() {
  const [agent, setAgent] = useState(0);
  const [effort, setEffort] = useState(1);
  const [lines, setLines] = useState<Line[]>([]);
  const [state, setState] = useState<"idle" | "run" | "ask" | "done" | "denied">("idle");
  const timers = useRef<number[]>([]);
  const [ref, inView] = useInView<HTMLDivElement>({ margin: "0px 0px -30% 0px" });
  const body = useRef<HTMLDivElement>(null);
  const autoRan = useRef(false);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const play = (ls: Line[], then: () => void, gap = 420) => {
    ls.forEach((l, i) =>
      timers.current.push(
        window.setTimeout(() => {
          setLines((x) => [...x, l]);
          sound.blip(l.k === "ask" ? 520 : 1800, 0.01, 0.01);
        }, (i + 1) * gap),
      ),
    );
    timers.current.push(window.setTimeout(then, (ls.length + 1) * gap));
  };
  const run = (a = agent, e = effort) => {
    clear();
    setLines([]);
    setState("run");
    play(SCRIPT(AGENTS[a].label.toLowerCase(), EFFORT[e]), () => setState("ask"));
  };
  const approve = (yes: boolean) => {
    if (state !== "ask") return;
    if (!yes) {
      setLines((x) => [...x, { k: "dim", t: "denied · no files changed" }]);
      setState("denied");
      return;
    }
    setLines((x) => [...x, { k: "ok", t: "approved" }]);
    setState("run");
    play(AFTER, () => setState("done"), 380);
  };

  useEffect(() => {
    if (inView && !autoRan.current) {
      autoRan.current = true;
      run();
    }
  }, [inView]);
  useEffect(() => clear, []);
  useKey("r", () => {
    const b = ref.current?.getBoundingClientRect();
    if (b && b.top < innerHeight && b.bottom > 0 && state !== "run") run();
  });
  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight, behavior: "smooth" });
  }, [lines]);
  useEffect(() => {
    if (state !== "ask") return;
    const on = (e: KeyboardEvent) => {
      if (e.key === "y" || e.key === "Y" || e.key === "Enter") approve(true);
      if (e.key === "n" || e.key === "N") approve(false);
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  });

  return (
    <section id="agents" className="sec agents" aria-labelledby="agents-title">
      <div className="sec-head">
        <div className="eyebrow mono rv">
          <b>03</b>
          <span>/ AGENTS</span>
          <span className="leader" />
          <span>GO BRIDGE · STREAMING</span>
        </div>
        <h2 id="agents-title" className="h2 split">
          <span className="ln"><span>Coding agents,</span></span>
          <span className="ln" style={{ ["--i" as string]: 1 }}><span>right in <span className="em">the chat.<Cur /></span></span></span>
        </h2>
        <p className="lead rv" style={{ ["--i" as string]: 2 }}>
          Run OpenCode, Claude Code or Codex next to your team. Watch them think, approve each tool call, and review the diff before anything lands.
        </p>
      </div>

      <div className="ag-grid">
        <div ref={ref} className="term rv">
          <div className="term-top">
            <div className="term-tabs" role="tablist" aria-label="Agent">
              {AGENTS.map((a, i) => (
                <button key={a.id} type="button" role="tab" aria-selected={agent === i} className={agent === i ? "is-on" : ""} onClick={() => { if (i !== agent) { setAgent(i); sound.blip(1300, 0.02); run(i, effort); } }}>
                  {a.label}
                </button>
              ))}
            </div>
            <span className="mono term-model">{AGENTS[agent].model}</span>
          </div>
          <div ref={body} className="term-body" aria-live="polite">
            {lines.map((l, i) => (
              <div key={i} className={`tl tl-${l.k}`}>
                <span className="tl-k">
                  {{ you: "YOU >", think: "  ··", tool: "TOOL", ok: "  OK", ask: "ASK?", "diff+": "   +", "diff-": "   −", sub: " SUB", done: "DONE", dim: "  //" }[l.k]}
                </span>
                <span className="tl-t">{l.t}</span>
              </div>
            ))}
            {state === "ask" && (
              <div className="tl tl-prompt">
                <span className="tl-k">&nbsp;</span>
                <span className="tl-t">
                  allow this edit?{" "}
                  <button type="button" className="yn" onClick={() => approve(true)}>[Y] yes</button>{" "}
                  <button type="button" className="yn yn-n" onClick={() => approve(false)}>[N] no</button>
                </span>
              </div>
            )}
            {(state === "run" || state === "idle") && <span className="cur term-cur" />}
          </div>
          <div className="term-foot">
            <div className="effort">
              <span className="mono">EFFORT</span>
              <div className="effort-steps" role="radiogroup" aria-label="Reasoning effort">
                {EFFORT.map((e, i) => (
                  <button key={e} type="button" role="radio" aria-checked={effort === i} className={i <= effort ? "is-on" : ""} onClick={() => { setEffort(i); sound.blip(700 + i * 300, 0.02); }}>
                    <span className="sr-only">{e}</span>
                  </button>
                ))}
              </div>
              <span className="mono effort-v">{EFFORT[effort]}</span>
            </div>
            <button type="button" className="btn btn-line term-run" onClick={() => run()} data-magnetic>
              <span className="btn-roll" data-label={state === "idle" ? "Run" : "Run again"}>
                <span>{state === "idle" ? "Run" : "Run again"}</span>
              </span>
              <kbd className="btn-kbd">R</kbd>
            </button>
          </div>
        </div>

        <ul className="ag-list">
          {[
            ["Streaming", "Replies arrive token by token, thinking included."],
            ["Tool approvals", "Every file edit or command waits for your yes."],
            ["Questions", "When the agent is unsure, it asks instead of guessing."],
            ["Subagents", "Big jobs split into smaller runs you can follow."],
            ["Files and git", "Agents read, edit and diff inside a real repo."],
            ["Your workspace", "Each person gets their own space, keys and history."],
          ].map(([t, d], i) => (
            <li key={t} className="ag-item rv" style={{ ["--i" as string]: i }}>
              <span className="mono ag-n">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
