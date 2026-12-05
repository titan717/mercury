import { useEffect, useRef, useState } from "react";
import { Island, type Block } from "./Voxel";
import { Px } from "./Px";
import { prefersReducedMotion, sleep, typeOut, useOnScreen } from "../lib/hooks";

const ISLAND: Block[] = [
  // ground: a soft 5 by 5 field, a little greener toward the middle
  ...[0, 1, 2, 3, 4].flatMap((x) =>
    [0, 1, 2, 3, 4].map((y) => [x, y, 0, (x * 3 + y * 2) % 5 === 0 || (x === 2 && y === 2) ? "mint" : "cloud"] as Block),
  ),
  // a dock tower, a couple of friends and a stray block
  [1, 1, 1, "lilac"],
  [1, 1, 2, "lilac"],
  [1, 1, 3, "lilac"],
  [2, 1, 1, "lilac"],
  [1, 2, 1, "sky"],
  [3, 3, 1, "rose"],
  [3, 3, 2, "rose"],
  [4, 3, 1, "peach"],
  [3, 0, 1, "sky"],
  [0, 4, 1, "peach"],
];

type Msg = { id: number; who: "noor" | "me"; text: string };

const SCRIPT: Msg[] = [
  { id: 1, who: "noor", text: "Still good for Friday?" },
  { id: 2, who: "me", text: "Yes. Smaller version, softer glow." },
  { id: 3, who: "noor", text: "Perfect. Take your time tonight." },
];

/** The hero: a voxel island with three small live cards floating over it. */
export function HeroScene() {
  const stage = useRef<HTMLDivElement>(null);
  const [onRef, on] = useOnScreen<HTMLDivElement>();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [typing, setTyping] = useState<"noor" | "me" | null>(null);
  const [draft, setDraft] = useState("");
  const [liked, setLiked] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [quiet, setQuiet] = useState(true);

  // pointer parallax: cards drift a few pixels against the island
  useEffect(() => {
    const el = stage.current;
    if (!el || prefersReducedMotion() || matchMedia("(hover: none)").matches) return;
    let raf = 0;
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const tick = () => {
      cx += (tx - cx) * 0.07;
      cy += (ty - cy) * 0.07;
      el.style.setProperty("--px", cx.toFixed(3));
      el.style.setProperty("--py", cy.toFixed(3));
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      tx = e.clientX / innerWidth - 0.5;
      ty = e.clientY / innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);

  // the little conversation plays once it is on screen, then rests
  useEffect(() => {
    if (!on) return;
    let alive = true;
    const live = () => alive;
    (async () => {
      if (prefersReducedMotion()) {
        setMsgs(SCRIPT);
        return;
      }
      await sleep(900);
      for (const m of SCRIPT) {
        if (!alive) return;
        if (m.who === "noor") {
          setTyping("noor");
          await sleep(1300);
          setTyping(null);
          setMsgs((s) => [...s, m]);
        } else {
          setTyping("me");
          await typeOut(m.text, setDraft, live, 46);
          await sleep(320);
          setDraft("");
          setTyping(null);
          setMsgs((s) => [...s, m]);
        }
        await sleep(900);
      }
      await sleep(600);
      if (alive) setLiked(true);
    })();
    return () => {
      alive = false;
    };
  }, [on]);

  return (
    <div className="hero-stage" ref={stage}>
      <div ref={onRef} className="hero-island">
        <Island blocks={ISLAND} unit={88} label="A small island of soft pastel blocks" />
      </div>

      <div className="float f-chat" style={{ ["--depth" as string]: 18 }}>
        <div className="card chat-card">
          <div className="card-top">
            <span className="av" data-tone="rose">NK</span>
            <span className="card-title">
              <strong>Noor Khan</strong>
              <span>{typing === "noor" ? "typing" : "online"}</span>
            </span>
          </div>
          <div className="chat-lines" aria-live="polite">
            {msgs.map((m) => (
              <p key={m.id} className="bub" data-who={m.who}>
                {m.text}
                {m.id === 3 && liked && (
                  <span className="bub-react" aria-label="Liked">
                    <Px name="heart" size={10} />
                  </span>
                )}
              </p>
            ))}
            {typing === "noor" && (
              <p className="bub dots" data-who="noor" aria-label="Noor is typing">
                <i /><i /><i />
              </p>
            )}
          </div>
          <div className="mini-composer" data-active={typing === "me" || undefined}>
            <span>{draft || "Message Noor"}</span>
            <span className="mini-send">
              <Px name="up" size={12} />
            </span>
          </div>
        </div>
      </div>

      <div className="float f-agent" style={{ ["--depth" as string]: 30 }}>
        <div className="card agent-card">
          <div className="card-top">
            <span className="cube-ic" data-tone="lilac"><Px name="spark" size={13} /></span>
            <span className="card-title">
              <strong>Agent</strong>
              <span>{allowed ? "Finished" : "Needs you"}</span>
            </span>
            <span className="meter" aria-hidden>
              <i data-on /><i data-on /><i data-on={allowed || undefined} />
            </span>
          </div>
          <div className="step" data-state="done">
            <span className="cube-ic" data-tone="sky"><Px name="search" size={12} /></span>
            <span>Read the launch thread</span>
            <Px name="check" size={11} className="ok" />
          </div>
          <div className="step" data-state={allowed ? "done" : "wait"}>
            <span className="cube-ic" data-tone="peach"><Px name="compose" size={12} /></span>
            <span>Draft a reply</span>
            {allowed ? (
              <Px name="check" size={11} className="ok" />
            ) : (
              <button type="button" className="allow" onClick={() => setAllowed(true)}>
                Allow
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="float f-quiet" style={{ ["--depth" as string]: 12 }}>
        <button type="button" className="card quiet-card" aria-pressed={quiet} onClick={() => setQuiet((q) => !q)}>
          <span className="cube-ic" data-tone="mint"><Px name="clock" size={13} /></span>
          <span className="card-title">
            <strong>Quiet hours</strong>
            <span>{quiet ? "Until 08:00" : "Off for now"}</span>
          </span>
          <span className="sw" data-on={quiet || undefined} aria-hidden><i /></span>
        </button>
      </div>
    </div>
  );
}
