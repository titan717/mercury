import { useEffect, useRef, useState } from "react";
import { useInView } from "../lib/hooks";
import { sound } from "../lib/sound";
import { gsap, ScrollTrigger } from "../lib/scroll";
import { APP_URL, Btn, Cur, IN_APP, Mark, Prompt, enterApp, scrollToId } from "./Chrome";
import { ago, useCommits, useNow } from "../lib/repo";

/* ---------------- Ticker ---------------- */
const TICK = ["END-TO-END BY DESIGN", "DOCKS FOR YOUR PEOPLE", "AGENTS ON CALL", "ANY MODEL, YOUR KEY", "VOICE + VIDEO", "NOTES · TASKS · VAULT", "⌘K TO ANYWHERE"];

export function Ticker() {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current!;
    let x = 0, v = 0, last = performance.now(), raf = 0, lastY = scrollY;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dy = scrollY - lastY;
      lastY = scrollY;
      v += (dy * 0.6 - v) * 0.12;
      x -= (60 + Math.abs(v) * 14) * dt * (v < -0.5 ? -1 : 1);
      const w = el.scrollWidth / 2;
      if (x < -w) x += w;
      if (x > 0) x -= w;
      el.style.transform = `translate3d(${x}px,0,0) skewX(${Math.max(-8, Math.min(8, -v * 0.4))}deg)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const items = [...TICK, ...TICK];
  return (
    <div className="ticker" aria-hidden="true">
      <div ref={row} className="ticker-row mono">
        {items.map((t, i) => (
          <span key={i}>
            {t}
            <i>■</i>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Plug ---------------- */
const JACKS = [
  { id: "gemini", n: "GEMINI", url: "generativelanguage.googleapis.com", note: "Google models with your own key." },
  { id: "openrouter", n: "OPENROUTER", url: "openrouter.ai/api/v1", note: "Hundreds of models behind one key." },
  { id: "openai", n: "OPENAI-COMPATIBLE", url: "any /v1/chat/completions", note: "Point at any server that speaks the OpenAI format." },
  { id: "anthropic", n: "ANTHROPIC-COMPATIBLE", url: "any /v1/messages", note: "Claude models, or anything that speaks the same API." },
  { id: "ollama", n: "OLLAMA · LOCAL", url: "http://localhost:11434/v1", note: "Run models on your own machine. Nothing leaves it." },
];

export function Plug() {
  const [on, setOn] = useState<string>("ollama");
  const bay = useRef<HTMLDivElement>(null);
  const jackRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const sock = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState("");
  const [len, setLen] = useState(0);
  const pathEl = useRef<SVGPathElement>(null);
  const [ref, inView] = useInView<HTMLDivElement>();

  const measure = () => {
    const b = bay.current, j = jackRefs.current[on], s = sock.current;
    if (!b || !j || !s) return;
    const B = b.getBoundingClientRect();
    const J = j.querySelector(".jack-hole")!.getBoundingClientRect();
    const S = s.querySelector(".sock-hole")!.getBoundingClientRect();
    const x1 = J.left + J.width / 2 - B.left, y1 = J.top + J.height / 2 - B.top;
    const x2 = S.left + S.width / 2 - B.left, y2 = S.top + S.height / 2 - B.top;
    const vertical = B.width < 760;
    const sag = Math.abs(x2 - x1) * 0.18 + 60;
    const d = vertical
      ? `M${x1},${y1} C${x1 + 120},${y1 + 40} ${x2 + 120},${y2 - 80} ${x2},${y2}`
      : `M${x1},${y1} C${x1 + (x2 - x1) * 0.4},${y1 + sag} ${x2 - (x2 - x1) * 0.35},${y2 + sag} ${x2},${y2}`;
    setPath(d);
  };
  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (bay.current) ro.observe(bay.current);
    return () => ro.disconnect();
  }, [on]);
  useEffect(() => {
    if (pathEl.current) setLen(pathEl.current.getTotalLength());
  }, [path]);

  const j = JACKS.find((x) => x.id === on)!;
  return (
    <section id="plug" className="sec plug" aria-labelledby="plug-title">
      <div className="sec-head">
        <Prompt cmd={`plug ollama`} />
        <h2 id="plug-title" className="h2 split">
          <span className="ln"><span>Any model.</span></span>
          <span className="ln" style={{ ["--i" as string]: 1 }}><span><span className="em">Your key.<Cur /></span></span></span>
        </h2>
        <p className="lead rv" style={{ ["--i" as string]: 2 }}>
          Patch in the provider you already pay for, or a model on your own machine. Keys are saved on your device.
        </p>
      </div>

      <div ref={ref} className={`bay rv ${inView ? "is-live" : ""}`}>
        <div ref={bay} className="bay-inner">
          <div className="bay-jacks" role="radiogroup" aria-label="Model provider">
            <div className="mono bay-h">PROVIDERS</div>
            {JACKS.map((x) => (
              <button
                key={x.id}
                ref={(el) => (jackRefs.current[x.id] = el)}
                type="button"
                role="radio"
                aria-checked={on === x.id}
                className={`jack ${on === x.id ? "is-on" : ""}`}
                onClick={() => {
                  if (on !== x.id) {
                    setOn(x.id);
                    sound.blip(180, 0.06, 0.04);
                    setTimeout(() => sound.blip(1400, 0.02), 420);
                  }
                }}
                data-cursor="patch"
              >
                <span className="jack-n">{x.n}</span>
                <span className={`led ${on === x.id ? "is-on" : ""}`} />
                <span className="jack-hole" />
              </button>
            ))}
          </div>

          <svg className="cable" aria-hidden="true">
            <path d={path} className="cable-shadow" />
            <path
              key={on}
              ref={pathEl}
              d={path}
              className="cable-line"
              style={{ strokeDasharray: len || 2000, strokeDashoffset: len || 2000, ["--len" as string]: len || 2000 }}
            />
          </svg>

          <div ref={sock} className="bay-out">
            <div className="mono bay-h">MERCURY · MODEL IN</div>
            <div className="sock">
              <span className="sock-hole" />
              <Mark size={40} />
            </div>
            <dl className="bay-read mono" key={on}>
              <div>
                <dt>PROVIDER</dt>
                <dd>{j.n}</dd>
              </div>
              <div>
                <dt>BASE URL</dt>
                <dd className="em">{j.url}</dd>
              </div>
              <div>
                <dt>KEY</dt>
                <dd>{j.id === "ollama" ? "NOT NEEDED" : "STORED ON DEVICE"}</dd>
              </div>
              <div>
                <dt>SIGNAL</dt>
                <dd>
                  <span className="sig">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <i key={i} style={{ animationDelay: `${i * 60}ms` }} />
                    ))}
                  </span>
                </dd>
              </div>
            </dl>
            <p className="bay-note">{j.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Spec ---------------- */
const SPEC: [string, [string, string][]][] = [
  ["LOOK", [
    ["Themes", "System · Light · Dark · Black"],
    ["Accents", "Ember · Sun · Sea · Spring"],
    ["Solids", "Mono · Solar · Coral · Orange · Signal · Mint"],
    ["Bubbles", "Round · Soft · Sharp · Outline"],
    ["Navigation", "Bottom bar · Rail · Sidebar"],
    ["Share a look", "Theme codes"],
  ]],
  ["SPEED", [
    ["Lighthouse perf", "98–100 mobile"],
    ["Accessibility", "100"],
    ["Best practices", "100"],
    ["SEO", "100"],
    ["Install", "PWA, add to home screen"],
    ["Sync", "Live WebSocket, offline queue"],
  ]],
  ["AGENTS", [
    ["Runtimes", "OpenCode · Claude Code · Codex"],
    ["Bridge", "Go service"],
    ["Output", "Streaming, with thinking"],
    ["Control", "Tool approvals · Questions"],
    ["Scale", "Subagents"],
    ["Access", "Files · Git · Per-user workspace"],
  ]],
];

export function Spec() {
  return (
    <section id="spec" className="sec spec" aria-labelledby="spec-title">
      <div className="sec-head">
        <Prompt cmd={`cat spec.txt`} />
        <h2 id="spec-title" className="h2 split">
          <span className="ln"><span>Made to fit</span></span>
          <span className="ln" style={{ ["--i" as string]: 1 }}><span><span className="em">your hand.<Cur /></span></span></span>
        </h2>
        <p className="lead rv" style={{ ["--i" as string]: 2 }}>
          Make it yours, keep it fast. Measured numbers, nothing rounded up.
        </p>
      </div>
      <div className="spec-grid">
        {SPEC.map(([h, rows], gi) => (
          <div key={h} className="spec-col rv" style={{ ["--i" as string]: gi }}>
            <div className="spec-h mono">
              {h}
            </div>
            <dl>
              {rows.map(([k, v]) => (
                <div key={k} className="spec-row">
                  <dt>{k}</dt>
                  <span className="leader" aria-hidden="true" />
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
      <p className="spec-foot mono rv">LIGHTHOUSE FIGURES FROM THE PROJECT CHANGELOG · MOBILE PROFILE</p>
    </section>
  );
}

/* ---------------- FAQ ---------------- */
const FAQ = [
  ["Is it end-to-end encrypted?", "It is built for it. Every message body passes through one sealing envelope, the only code in the app that reads or writes your words, and end-to-end encryption is being built into that envelope now. Until it ships, treat Mercury as a preview. The code is public, so you can check."],
  ["Which AI agents can I use?", "OpenCode, Claude Code and Codex, through a small Go bridge. You see their thinking as it streams, approve tool calls, answer their questions and review diffs."],
  ["Do I have to pay for a model?", "No. Use a free local model through Ollama, or bring a key from Gemini, OpenRouter, or any OpenAI- or Anthropic-compatible provider. Keys are saved on your device."],
  ["What are Docks?", "Docks are communities: a space with channels, roles and invites. Run one for a team, a class or a group of friends."],
  ["Does it work on my phone?", "Yes. Mercury is a progressive web app, so you can add it to your home screen. It scores 98–100 on mobile Lighthouse performance."],
  ["Can I run it myself?", "Yes. Clone the repo, run pnpm install and pnpm dev, and the app runs against a built-in demo API, with a demo account ready to sign in."],
];

export function Faq() {
  const [open, setOpen] = useState<number>(0);
  return (
    <section id="faq" className="sec faq" aria-labelledby="faq-title">
      <div className="faq-grid">
        <div className="faq-head">
          <Prompt cmd={`help`} />
          <h2 id="faq-title" className="h2 split">
            <span className="ln"><span>Fair</span></span>
            <span className="ln" style={{ ["--i" as string]: 1 }}><span><span className="em">questions.<Cur /></span></span></span>
          </h2>
        </div>
        <div className="faq-list">
          {FAQ.map(([q, a], i) => (
            <div key={q} className={`qa rv ${open === i ? "is-open" : ""}`} style={{ ["--i" as string]: i }}>
              <h3>
                <button type="button" aria-expanded={open === i} aria-controls={`qa-${i}`} id={`qq-${i}`} onClick={() => { setOpen(open === i ? -1 : i); sound.blip(open === i ? 600 : 900, 0.02); }}>
                  <span className="qa-q">{q}</span>
                  <span className="qa-pm mono" aria-hidden="true">{open === i ? "[−]" : "[+]"}</span>
                </button>
              </h3>
              <div className="qa-a" id={`qa-${i}`} role="region" aria-labelledby={`qq-${i}`}>
                <div>
                  <p>{a}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Open (closer) ---------------- */
export function Open() {
  const screen = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [typed, setTyped] = useState("");
  const [ref, inView] = useInView<HTMLDivElement>({ margin: "0px 0px -25% 0px" });
  const CMD = "pnpm install && pnpm dev";

  useEffect(() => {
    const el = screen.current!;
    const tw = gsap.fromTo(
      el,
      { clipPath: "inset(49.6% 0% 49.6% 0%)", filter: "brightness(3)" },
      {
        clipPath: "inset(0% 0% 0% 0%)",
        filter: "brightness(1)",
        ease: "none",
        scrollTrigger: { trigger: el, start: "top 92%", end: "top 38%", scrub: 0.6 },
      },
    );
    return () => {
      tw.scrollTrigger?.kill();
      tw.kill();
    };
  }, []);
  useEffect(() => {
    if (!inView) return;
    let i = 0;
    const id = setInterval(() => {
      i++;
      setTyped(CMD.slice(0, i));
      if (i >= CMD.length) clearInterval(id);
    }, 45);
    return () => clearInterval(id);
  }, [inView]);
  useEffect(() => ScrollTrigger.refresh(), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`git clone ${APP_URL}.git && cd mercury && ${CMD}`);
    } catch {
      /* clipboard may be blocked; still show feedback */
    }
    setCopied(true);
    sound.blip(1500, 0.04);
    setTimeout(() => setCopied(false), 1600);
  };

  const { commits } = useCommits();
  const now = useNow();
  return (
    <section id="open" className="open" aria-labelledby="open-title">
      <div ref={screen} className="open-screen">
        <div className="open-scan" aria-hidden="true" />
        <div ref={ref} className="open-inner">
          <div className="open-top mono">
            <span>git log main</span>
            <span className="leader" />
            <span>{commits[0] ? `updated ${ago(commits[0].at, now)}` : "titan717/mercury"}</span>
          </div>
          <h2 id="open-title" className="open-title">
            Pull up
            <br />
            a <span className="em">chair.<Cur /></span>
          </h2>
          <p className="open-lead">The code is public on GitHub. Run it on your machine in two commands, or read every line first.</p>

          <div className="open-cmd">
            <span className="mono open-you">YOU &gt;</span>
            <code>
              {typed}
              {typed.length < CMD.length && <span className="cur" />}
            </code>
            <button type="button" className="mono open-copy" onClick={copy} aria-live="polite">
              {copied ? "[ COPIED ]" : "[ COPY ]"}
            </button>
          </div>

          <dl className="open-read mono" aria-label="Project facts">
            {[
              ["APP", "React 18 · Vite · PWA"],
              ["AGENTS", "Go bridge"],
              ["DEMO LOGIN", "ava / secrets123"],
              ["PORT", "localhost:5173"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <span className="leader" aria-hidden="true" />
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          {commits.length > 0 && (
            <ol className="open-log mono" aria-label="Latest commits on main">
              {commits.slice(0, 3).map((c) => (
                <li key={c.sha}>
                  <a href={`${APP_URL}/commit/${c.sha}`} target="_blank" rel="noreferrer">
                    <span className="ol-sha">{c.sha}</span>
                    <span className="ol-msg">{c.msg}</span>
                    <span className="ol-ago">{ago(c.at, now)}</span>
                  </a>
                </li>
              ))}
            </ol>
          )}

          <div className="open-ctas">
            {IN_APP ? (
              <Btn onClick={enterApp} kbd="↵">
                Open Mercury
              </Btn>
            ) : (
              <Btn href={APP_URL} kbd="↗">
                Get Mercury
              </Btn>
            )}
            <Btn variant="line" href={`${APP_URL}#readme`} kbd="?">
              Read the docs
            </Btn>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Footer ---------------- */
export function Footer() {
  return (
    <footer className="foot">
      <div className="foot-grid">
        <div className="foot-brand">
          <div className="foot-logo">
            <Mark size={32} />
            <span>Mercury</span>
          </div>
          <p>Private talk, shared work and agents on call.</p>
        </div>
        <nav className="foot-col" aria-label="Sections">
          <span className="mono">PAGE</span>
          {[["seal", "Seal"], ["index", "Index"], ["agents", "Agents"], ["plug", "Plug in"], ["spec", "Spec"], ["faq", "FAQ"]].map(([id, l]) => (
            <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); scrollToId(id); }}>
              {l}
            </a>
          ))}
        </nav>
        <nav className="foot-col" aria-label="Project">
          <span className="mono">PROJECT</span>
          <a href={APP_URL}>GitHub</a>
          <a href={`${APP_URL}/issues`}>Issues</a>
          <a href={`${APP_URL}/blob/main/CHANGELOG.md`}>Changelog</a>
        </nav>
        <div className="foot-col foot-keys">
          <span className="mono">KEYS</span>
          <span><kbd>P</kbd> phosphor</span>
          <span><kbd>M</kbd> sound</span>
          <span><kbd>?</kbd> all keys</span>
          <span><kbd>⌘K</kbd> in the app</span>
        </div>
      </div>
      <div className="foot-base mono">
        <span>© 2026 MERCURY</span>
        <span className="leader" />
        <button type="button" className="foot-top" onClick={() => scrollToId("top")}>
          BACK TO TOP ↑
        </button>
      </div>
      <div className="foot-word" aria-hidden="true">
        MERCURY
      </div>
    </footer>
  );
}
