import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion, sleep, typeOut, useOnScreen, useTilt } from "../lib/hooks";
import { Icon } from "./Icon";

type Msg = { id: number; from: "them" | "me"; text: string; read?: boolean; react?: string };

const SCRIPT: { from: "them" | "me"; text: string; wait: number }[] = [
  { from: "them", text: "Pushed the onboarding fix. Can you look before standup?", wait: 900 },
  { from: "me", text: "On it. Is the reset email the only change?", wait: 1300 },
  { from: "them", text: "That and the lockout copy. Grace drafted the tests.", wait: 1500 },
  { from: "me", text: "Nice. Merging after one pass.", wait: 1100 },
];

const CHATS = [
  { name: "Maya Ortiz", initials: "MO", last: "Pushed the onboarding fix…", tone: "#e0793a" },
  { name: "Noah Kim", initials: "NK", last: "Standup moved to 10:30", tone: "#5aa9e6" },
  { name: "Design crit", initials: "DC", last: "Leo: new type scale is in", tone: "#9bc47c" },
  { name: "Sofia Reyes", initials: "SR", last: "Thanks, that worked", tone: "#d6a24b" },
];

/** The hero's product window: a real-looking Mercury running a short conversation on its own. */
export function AppWindow() {
  const tilt = useTilt<HTMLDivElement>(3.5);
  const [screen, on] = useOnScreen<HTMLDivElement>();
  const [msgs, setMsgs] = useState<Msg[]>(() => [{ id: -1, from: SCRIPT[0].from, text: SCRIPT[0].text, read: true }]);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const alive = useRef(true);
  const onRef = useRef(on);
  onRef.current = on;

  useEffect(() => {
    let cancelled = false;
    alive.current = true;
    const reduced = prefersReducedMotion();
    if (reduced) {
      setMsgs(SCRIPT.map((s, i) => ({ id: i, from: s.from, text: s.text, read: true })));
      return;
    }
    let id = 0;
    let first = true;
    const live = () => !cancelled && alive.current;
    const waitVisible = async () => {
      while (live() && !onRef.current) await sleep(300);
    };
    (async () => {
      await sleep(700);
      for (;;) {
        if (!live()) return;
        for (const [si, step] of SCRIPT.entries()) {
          if (first && si === 0) continue;
          await waitVisible();
          if (!live()) return;
          if (step.from === "them") {
            setTyping(true);
            await sleep(step.wait);
            if (!live()) return;
            setTyping(false);
            setMsgs((m) => [...m.map((x) => ({ ...x, read: true })), { id: ++id, from: "them", text: step.text }]);
          } else {
            await sleep(500);
            await typeOut(step.text, setDraft, live, 34);
            await sleep(260);
            if (!live()) return;
            setDraft("");
            const mine = ++id;
            setMsgs((m) => [...m, { id: mine, from: "me", text: step.text }]);
            await sleep(1200);
            setMsgs((m) => m.map((x) => (x.id === mine ? { ...x, read: true } : x)));
          }
          await sleep(900);
        }
        await sleep(900);
        setMsgs((m) => m.map((x, i) => (i === m.length - 1 ? { ...x, react: "🔥" } : x)));
        await sleep(3200);
        await waitVisible();
        if (!live()) return;
        setMsgs([]);
        await sleep(500);
        first = false;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="win-stage" ref={screen}>
      <div className="win" ref={tilt} aria-label="Mercury app preview" role="img">
        <div className="win-bar">
          <span className="dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className="win-title">Mercury</span>
        </div>
        <div className="win-body">
          <aside className="w-side">
            <div className="w-brand">
              <Icon.mark size={16} /> Mercury
            </div>
            <div className="w-search">
              <Icon.search /> Search <kbd>Ctrl K</kbd>
            </div>
            <nav>
              <span className="is-on">
                <Icon.chat /> Chats <b>3</b>
              </span>
              <span>
                <Icon.bell /> Activity
              </span>
              <span>
                <Icon.bot /> Agents
              </span>
              <span>
                <Icon.phone /> Calls
              </span>
            </nav>
            <p className="w-label">Docks</p>
            <nav>
              <span>
                <em>N</em> Night Owls
              </span>
              <span>
                <em>I</em> Indie Makers
              </span>
            </nav>
          </aside>
          <section className="w-list">
            <h4>Chats</h4>
            {CHATS.map((c, i) => (
              <div key={c.name} className={`w-chat${i === 0 ? " is-on" : ""}`}>
                <span className="av" style={{ background: c.tone }}>
                  {c.initials}
                </span>
                <span className="w-chat-t">
                  <b>{c.name}</b>
                  <span>{i === 0 && typing ? <i className="w-typing-inline">typing…</i> : c.last}</span>
                </span>
              </div>
            ))}
          </section>
          <section className="w-thread">
            <header>
              <span className="av" style={{ background: "#e0793a" }}>
                MO
              </span>
              <b>Maya Ortiz</b>
              <span className="w-online">online</span>
            </header>
            <div className="w-msgs">
              {msgs.map((m) => (
                <div key={m.id} className={`bub ${m.from}`}>
                  <span>{m.text}</span>
                  {m.from === "me" && <i className={`tick${m.read ? " read" : ""}`} aria-hidden />}
                  {m.react && <em className="react">{m.react}</em>}
                </div>
              ))}
              {typing && (
                <div className="bub them typing" aria-hidden>
                  <i />
                  <i />
                  <i />
                </div>
              )}
            </div>
            <footer className="w-compose">
              <span className={draft ? "has" : ""}>{draft || "Message Maya"}</span>
              <span className={`w-send${draft ? " live" : ""}`}>
                <Icon.up />
              </span>
            </footer>
          </section>
        </div>
      </div>
    </div>
  );
}
