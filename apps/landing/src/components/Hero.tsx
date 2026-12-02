import { useEffect, useRef } from "react";
import { PHOSPHORS } from "../lib/crt";
import { prefersReducedMotion, useKey } from "../lib/hooks";
import { gsap } from "../lib/scroll";
import { sound } from "../lib/sound";
import { Btn, Cur, scrollToId } from "./Chrome";
import { Crt, type CrtHandle } from "./Crt";

export function Hero({ phosphor, setPhosphor, ready }: { phosphor: string; setPhosphor(id: string): void; ready: boolean }) {
  const crt = useRef<CrtHandle>(null);
  const stage = useRef<HTMLDivElement>(null);

  // CRT power-off as the hero scrolls away: the picture squeezes to a line, then a dot.
  useEffect(() => {
    const el = stage.current?.querySelector<HTMLElement>(".crt-glass");
    if (!el || prefersReducedMotion() || matchMedia("(max-width: 900px)").matches) return;
    const tl = gsap.timeline({
      scrollTrigger: { trigger: "#top", start: "30% top", end: "72% top", scrub: 0.4 },
    });
    tl.fromTo(el, { clipPath: "inset(0% 0% 0% 0%)", filter: "brightness(1)" }, { clipPath: "inset(49.5% 0% 49.5% 0%)", filter: "brightness(2.4)", ease: "power2.in", duration: 0.6, immediateRender: false })
      .to(el, { clipPath: "inset(49.5% 49.5% 49.5% 49.5%)", ease: "power1.in", duration: 0.3 })
      .to(el, { opacity: 0, duration: 0.1 });
    return () => {
      tl.scrollTrigger?.kill();
      tl.kill();
      gsap.set(el, { clearProps: "all" });
    };
  }, []);
  const cycle = () => {
    const i = PHOSPHORS.findIndex((p) => p.id === phosphor);
    const next = PHOSPHORS[(i + 1) % PHOSPHORS.length];
    setPhosphor(next.id);
    sound.blip(660, 0.04);
  };
  useKey("p", cycle);
  useKey(["1", "2", "3", "4"], (e) => {
    const p = PHOSPHORS.find((x) => x.key === e.key);
    if (p) setPhosphor(p.id);
  });

  return (
    <section id="top" className={`hero ${ready ? "is-ready" : ""}`} aria-labelledby="hero-title">
      <div className="hero-meta mono">
        <span>[ MERCURY / 0.2 ]</span>
        <span className="leader" aria-hidden="true" />
        <span>MESSAGES · DOCKS · AGENTS</span>
      </div>

      <div className="hero-grid">
        <div className="hero-copy">
          <h1 id="hero-title" className="hero-title">
            <span className="line"><span>Private talk.</span></span>
            <span className="line"><span>Shared work.</span></span>
            <span className="line"><span className="em">Agents on call.<Cur /></span></span>
          </h1>
          <p className="hero-lead">
            Mercury puts encrypted messages, team Docks and AI coding agents in one quiet app. Bring your own model. Keep your own keys.
          </p>
          <div className="hero-ctas">
            <Btn onClick={() => scrollToId("open")} kbd="↵">
              Open Mercury
            </Btn>
            <Btn variant="line" onClick={() => scrollToId("seal")} kbd="↓">
              See how it seals
            </Btn>
          </div>
          <ul className="hero-checks mono" aria-label="Highlights">
            <li>Built for end-to-end encryption</li>
            <li>OpenCode, Claude Code, Codex</li>
            <li>Your keys, any provider</li>
          </ul>
        </div>

        <div ref={stage} className="hero-stage">
          <div className="monitor">
            <div className="monitor-top mono" aria-hidden="true">
              <span>ORBIT-1</span>
              <span className="leader" />
              <span>CH 01</span>
            </div>
            <Crt
              ref={crt}
              phosphor={phosphor}
              onPhosphor={setPhosphor}
              onCommand={(c) => {
                if (c === "open" || c === "start" || c === "signup") setTimeout(() => scrollToId("open"), 600);
                if (c === "agents") setTimeout(() => scrollToId("agents"), 900);
              }}
            />
            <div className="monitor-foot">
              <div className="phos" role="radiogroup" aria-label="Phosphor colour">
                <span className="mono phos-label">PHOSPHOR</span>
                {PHOSPHORS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={phosphor === p.id}
                    aria-label={`${p.label} phosphor`}
                    className={`phos-chip ${phosphor === p.id ? "is-on" : ""}`}
                    style={{ ["--c" as string]: p.css }}
                    onClick={() => (setPhosphor(p.id), sound.blip(660, 0.04))}
                  >
                    <span className="phos-dot" />
                    <span className="mono">{p.label}</span>
                    <kbd>{p.key}</kbd>
                  </button>
                ))}
              </div>
              <div className="monitor-quick mono">
                <span>TRY</span>
                {["help", "seal hello", "agents"].map((c) => (
                  <button key={c} type="button" className="quick" onClick={() => crt.current?.run(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="hero-base mono" aria-hidden="true">
        <span>SCROLL</span>
        <span className="scroll-tick" />
        <span>01 / 07</span>
      </div>
    </section>
  );
}
