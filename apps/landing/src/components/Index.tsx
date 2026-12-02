import { useEffect, useState } from "react";
import { useKey } from "../lib/hooks";
import { sound } from "../lib/sound";
import { Cur } from "./Chrome";

type Row = { id: string; key: string; name: string; size: string; title: string; d: string; tags: string[] };

const ROWS: Row[] = [
  { id: "chats", key: "C", name: "chats/", size: "1:1 + GROUPS", title: "Chats that feel like talking.", d: "Replies, reactions, read receipts and pinned messages. Pick the bubble shape that suits you.", tags: ["REPLIES", "REACTIONS", "PINS", "RECEIPTS"] },
  { id: "docks", key: "D", name: "docks/", size: "COMMUNITIES", title: "Docks for your people.", d: "Communities with channels, roles and invites. Run one for a team, a class or a group of friends.", tags: ["CHANNELS", "ROLES", "INVITES"] },
  { id: "calls", key: "V", name: "calls/", size: "VOICE + VIDEO", title: "Pick up in one tap.", d: "Voice and video calls from any chat, with a call log that stays out of your way.", tags: ["VOICE", "VIDEO", "CALL LOG"] },
  { id: "moments", key: "O", name: "moments/", size: "STORIES", title: "Moments, then gone.", d: "Short posts for the people you choose. They show up as rings at the top of your chats.", tags: ["RINGS", "VIEWERS", "EXPIRE"] },
  { id: "workspace", key: "W", name: "workspace/", size: "NOTES · TASKS · VAULT", title: "Turn talk into work.", d: "Notes, tasks and a private vault sit next to your chats, so a decision can become a to-do in one step.", tags: ["NOTES", "TASKS", "VAULT"] },
  { id: "switch", key: "K", name: "switcher", size: "⌘K / CTRL K", title: "Go anywhere from the keyboard.", d: "The quick switcher jumps to any chat, Dock or setting. Your hands stay on the keys.", tags: ["⌘K", "SEARCH", "JUMP"] },
];

const BUBBLES = ["round", "soft", "sharp", "outline"] as const;

function ChatsDemo() {
  const [shape, setShape] = useState<(typeof BUBBLES)[number]>("soft");
  const [liked, setLiked] = useState(false);
  return (
    <div className="demo demo-chats">
      <div className={`thread shape-${shape}`}>
        <div className="msg in">
          <span>Did the build go green?</span>
        </div>
        <div className="msg out" onDoubleClick={() => { setLiked((v) => !v); sound.blip(880, 0.03); }}>
          <span className="reply mono">↳ RE: BUILD</span>
          <span>All checks passed. Shipping at 9.</span>
          {liked && <span className="react">+1</span>}
        </div>
        <div className="msg in">
          <span>Perfect. Pinning this.</span>
        </div>
        <div className="seen mono">SEEN · 20:41</div>
      </div>
      <div className="demo-ctl">
        <span className="mono">BUBBLE</span>
        <div className="seg" role="radiogroup" aria-label="Bubble shape">
          {BUBBLES.map((b) => (
            <button key={b} type="button" role="radio" aria-checked={shape === b} className={shape === b ? "is-on" : ""} onClick={() => { setShape(b); sound.blip(1200, 0.02); }}>
              {b}
            </button>
          ))}
        </div>
        <span className="mono hint">DOUBLE-CLICK A MESSAGE TO REACT</span>
      </div>
    </div>
  );
}

function DocksDemo() {
  const chans = ["general", "design", "ship-room", "random"];
  const [c, setC] = useState(2);
  const msgs: Record<number, string[]> = {
    0: ["Welcome to the Dock.", "Read #rules before posting."],
    1: ["New icon set is up.", "Love the ember on dark."],
    2: ["v0.2 tagged.", "Release notes in the pin."],
    3: ["Lunch?", "Always."],
  };
  return (
    <div className="demo demo-docks">
      <div className="dock-rail" aria-hidden="true">
        <span className="dock-ic is-on">M</span>
        <span className="dock-ic">DS</span>
        <span className="dock-ic">+</span>
      </div>
      <div className="dock-chans">
        <div className="mono dock-name">MERCURY CREW</div>
        {chans.map((n, i) => (
          <button type="button" key={n} className={`chan ${c === i ? "is-on" : ""}`} onClick={() => { setC(i); sound.blip(990, 0.02); }}>
            # {n}
          </button>
        ))}
        <div className="mono dock-role">ROLE · ADMIN</div>
      </div>
      <div className="dock-feed">
        <div className="mono dock-feed-h"># {chans[c]}</div>
        {msgs[c].map((m, i) => (
          <div className="dock-msg" key={c + "-" + i} style={{ animationDelay: `${i * 80}ms` }}>
            <b>{i ? "maya" : "ava"}</b> {m}
          </div>
        ))}
      </div>
    </div>
  );
}

function CallsDemo() {
  const [state, setState] = useState<"ring" | "live" | "end">("ring");
  const [s, setS] = useState(0);
  useEffect(() => {
    if (state !== "live") return;
    const id = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [state]);
  return (
    <div className={`demo demo-calls is-${state}`}>
      <div className="call-av" aria-hidden="true">
        <span className="ring r1" />
        <span className="ring r2" />
        <span className="ring r3" />
        <span className="call-ini">MA</span>
      </div>
      <div className="mono call-st">
        {state === "ring" ? "MAYA · INCOMING VOICE" : state === "live" ? `ON CALL · 00:${String(s).padStart(2, "0")}` : "CALL ENDED"}
      </div>
      <div className="call-btns">
        {state !== "live" ? (
          <button type="button" className="call-b call-ok" onClick={() => { setS(0); setState("live"); sound.blip(660, 0.05); }}>
            {state === "end" ? "CALL BACK" : "ACCEPT"}
          </button>
        ) : null}
        <button type="button" className="call-b" onClick={() => { setState(state === "live" ? "end" : "end"); sound.blip(220, 0.05); }} disabled={state === "end"}>
          {state === "live" ? "HANG UP" : "DECLINE"}
        </button>
      </div>
    </div>
  );
}

function MomentsDemo() {
  const people = ["ava", "maya", "leo", "sam", "kai"];
  const [on, setOn] = useState(0);
  const [seen, setSeen] = useState<Set<number>>(new Set());
  useEffect(() => {
    const id = setTimeout(() => {
      setSeen((s) => new Set(s).add(on));
      setOn((x) => (x + 1) % people.length);
    }, 2400);
    return () => clearTimeout(id);
  }, [on]);
  return (
    <div className="demo demo-moments">
      <div className="mom-row">
        {people.map((p, i) => (
          <button type="button" key={p} className={`mom ${i === on ? "is-on" : ""} ${seen.has(i) && i !== on ? "is-seen" : ""}`} onClick={() => setOn(i)}>
            <span className="mom-ring" />
            <span className="mom-ini">{p.slice(0, 2).toUpperCase()}</span>
            <span className="mono mom-n">{p}</span>
          </button>
        ))}
      </div>
      <div className="mom-view">
        <div className="mom-bars">
          {[0, 1, 2].map((b) => (
            <span key={b + "-" + on} className="mom-bar">
              <span style={{ animationDelay: `${b * 0.8}s` }} />
            </span>
          ))}
        </div>
        <div className="mom-card">
          <span className="mono">@{people[on]} · 2H</span>
          <p>{["Late shift, good music.", "Sketching the new Dock icons.", "First run of the agent bridge.", "Rain on the window.", "Coffee number three."][on]}</p>
        </div>
      </div>
    </div>
  );
}

function WorkspaceDemo() {
  const [tasks, setTasks] = useState([
    { t: "Write release notes", d: true },
    { t: "Review agent diff", d: false },
    { t: "Ship the beta tonight", d: false },
  ]);
  const [tab, setTab] = useState<"tasks" | "notes" | "vault">("tasks");
  return (
    <div className="demo demo-work">
      <div className="seg" role="tablist" aria-label="Workspace">
        {(["tasks", "notes", "vault"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "is-on" : ""} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === "tasks" && (
        <ul className="tasks">
          {tasks.map((x, i) => (
            <li key={x.t}>
              <button type="button" className={`task ${x.d ? "is-done" : ""}`} aria-pressed={x.d} onClick={() => { setTasks((ts) => ts.map((y, j) => (j === i ? { ...y, d: !y.d } : y))); sound.blip(x.d ? 500 : 1100, 0.03); }}>
                <span className="box">{x.d ? "x" : " "}</span>
                <span>{x.t}</span>
              </button>
            </li>
          ))}
          <li className="mono hint">{tasks.filter((t) => t.d).length}/{tasks.length} DONE · FROM #SHIP-ROOM</li>
        </ul>
      )}
      {tab === "notes" && (
        <div className="note">
          <div className="mono">NOTE · LAUNCH PLAN</div>
          <p>
            Beta goes out tonight. Agents handle the changelog, Maya owns the Dock announcement, Leo watches the relay.
          </p>
        </div>
      )}
      {tab === "vault" && (
        <div className="vault">
          {["wifi-office", "staging-db", "design-figma"].map((v) => (
            <div className="vault-row" key={v}>
              <span>{v}</span>
              <span className="leader" />
              <span className="mono">••••••••</span>
            </div>
          ))}
          <div className="mono hint">LOCKED UNTIL YOU OPEN IT</div>
        </div>
      )}
    </div>
  );
}

function SwitchDemo() {
  const all = ["# ship-room", "@maya", "Mercury Crew", "Settings › Appearance", "Notes › Launch plan", "@leo", "Agents › OpenCode"];
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const res = all.filter((a) => a.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="demo demo-switch">
      <div className="sw-box">
        <span className="mono">⌘K</span>
        <input
          aria-label="Try the quick switcher"
          value={q}
          placeholder="Jump to…"
          onChange={(e) => { setQ(e.target.value); setI(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(res.length - 1, x + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
          }}
        />
      </div>
      <ul className="sw-list">
        {res.length ? (
          res.map((r, j) => (
            <li key={r} className={j === i ? "is-on" : ""} onMouseEnter={() => setI(j)}>
              <span>{r}</span>
              {j === i && <kbd>↵</kbd>}
            </li>
          ))
        ) : (
          <li className="mono hint">NO MATCH</li>
        )}
      </ul>
    </div>
  );
}

const DEMOS: Record<string, () => JSX.Element> = {
  chats: ChatsDemo,
  docks: DocksDemo,
  calls: CallsDemo,
  moments: MomentsDemo,
  workspace: WorkspaceDemo,
  switch: SwitchDemo,
};

function useNarrow(q = "(max-width: 900px)") {
  const [m, set] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => set(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

export function Index() {
  const [on, setOn] = useState("chats");
  const narrow = useNarrow();
  const row = ROWS.find((r) => r.id === on)!;
  const Demo = DEMOS[on];
  useKey(
    ROWS.map((r) => r.key.toLowerCase()),
    (e) => {
      const r = ROWS.find((x) => x.key.toLowerCase() === e.key.toLowerCase());
      const el = document.getElementById("index");
      if (!r || !el) return;
      const b = el.getBoundingClientRect();
      if (b.top < innerHeight * 0.6 && b.bottom > innerHeight * 0.4) setOn(r.id);
    },
  );
  return (
    <section id="index" className="sec idx" aria-labelledby="index-title">
      <div className="sec-head">
        <div className="eyebrow mono rv">
          <b>02</b>
          <span>/ INDEX</span>
          <span className="leader" />
          <span>~/MERCURY</span>
        </div>
        <h2 id="index-title" className="h2 split">
          <span className="ln"><span>One app.</span></span>
          <span className="ln" style={{ ["--i" as string]: 1 }}><span>Everything <span className="em">in reach.<Cur /></span></span></span>
        </h2>
        <p className="lead rv" style={{ ["--i" as string]: 2 }}>
          Chats, communities, calls and a workspace, all in one place. Pick a folder to try it.
        </p>
      </div>

      <div className="idx-grid">
        <div className="idx-list" role="tablist" aria-label="Mercury features">
          <div className="idx-prompt mono rv">
            <span className="em">$</span> ls -la ~/mercury
          </div>
          {ROWS.map((r, i) => (
            <div key={r.id} className="rv" style={{ ["--i" as string]: i }}>
              <button
                type="button"
                role="tab"
                aria-selected={on === r.id}
                className={`idx-row ${on === r.id ? "is-on" : ""}`}
                onMouseEnter={() => { if (on !== r.id) { setOn(r.id); sound.blip(1600, 0.012, 0.012); } }}
                onFocus={() => setOn(r.id)}
                onClick={() => setOn(r.id)}
                data-cursor="open"
              >
                <span className="mono idx-perm">drwx</span>
                <span className="idx-name">{r.name}</span>
                <span className="leader" />
                <span className="mono idx-size">{r.size}</span>
                <kbd>{r.key}</kbd>
              </button>
              {narrow && on === r.id && (
                <div className="idx-inline">
                  <Demo />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="idx-view rv" style={{ ["--i" as string]: 2 }}>
          <div className="viewer">
            <div className="viewer-top mono">
              <span>VIEWER</span>
              <span className="leader" />
              <span className="em">~/{row.name}</span>
            </div>
            <div className="viewer-body" key={on}>
              <h3 className="viewer-title">{row.title}</h3>
              <p className="viewer-d">{row.d}</p>
              <div className="viewer-demo">{!narrow && <Demo />}</div>
              <div className="viewer-tags mono">
                {row.tags.map((t) => (
                  <span key={t}>[{t}]</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
