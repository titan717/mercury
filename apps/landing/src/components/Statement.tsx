import { Fragment, useEffect, useRef } from "react";
import { prefersReducedMotion } from "../lib/hooks";
import { ScrollTrigger } from "../lib/scroll";

const WORDS: { t: string; em?: boolean }[] = [
  { t: "Your" }, { t: "chats," }, { t: "your" }, { t: "team," }, { t: "your" }, { t: "agents." },
  { t: "Nobody", em: true }, { t: "else", em: true }, { t: "reads", em: true }, { t: "along.", em: true },
];
const NOISE = "!<>-_\\/[]{}=+*^?#$%&@0123456789ABCDEF";

/** A line that decodes from noise as it scrolls through the viewport. */
export function Statement() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current!;
    const chars = [...el.querySelectorAll<HTMLSpanElement>(".st-c")];
    const n = chars.length;
    if (prefersReducedMotion()) {
      chars.forEach((c) => c.classList.add("is-on"));
      return;
    }
    let last = -1;
    const paint = (p: number) => {
      const edge = p * (n + 8);
      if (Math.abs(edge - last) < 0.25) return;
      last = edge;
      for (let i = 0; i < n; i++) {
        const c = chars[i];
        if (i < edge - 8) {
          c.classList.add("is-on");
          c.classList.remove("is-noise");
        } else if (i < edge) {
          c.dataset.n = NOISE[(Math.random() * NOISE.length) | 0];
          c.classList.add("is-noise");
          c.classList.remove("is-on");
        } else {
          c.classList.remove("is-on", "is-noise");
        }
      }
    };
    paint(0);
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top 80%",
      end: "bottom 45%",
      onUpdate: (s) => paint(s.progress),
    });
    return () => st.kill();
  }, []);

  return (
    <section className="st" aria-label="Statement">
      <div className="st-top mono">
        <span>[ PLAINTEXT ]</span>
        <span className="leader" aria-hidden="true" />
        <span>RECEIVED</span>
      </div>
      <p ref={root} className="st-p">
        <span className="sr-only">{WORDS.map((w) => w.t).join(" ")}</span>
        {WORDS.map((w, wi) => (
          <Fragment key={wi}>
          <span className={`st-w ${w.em ? "em" : ""}`} aria-hidden="true">
            {[...w.t].map((c, ci) => (
              <span key={ci} className="st-c" data-c={c}>
                {c}
              </span>
            ))}
          </span>
          {wi < WORDS.length - 1 ? " " : ""}
          </Fragment>
        ))}
      </p>
    </section>
  );
}
