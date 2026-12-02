import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion, sealText } from "../lib/hooks";
import { ScrollTrigger } from "../lib/scroll";
import { Cur } from "./Chrome";

const MSG = "Ship the beta tonight?";
const CIPHER = sealText(MSG, 11);
const KEY = "7F3A C21E 90B4 D6E8";

const CHAPTERS = [
  { k: "01", t: "Type it.", d: "Write like you talk. Replies, reactions and read receipts work the way you expect." },
  { k: "02", t: "Seal it.", d: "Before it leaves your device, the message is sealed in an envelope only this chat can open." },
  { k: "03", t: "Only they open it.", d: "The relay carries noise. The person on the other end gets your words back, intact." },
];

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));

/** Mix plaintext → ciphertext by fraction f (left to right, with a scramble edge). */
function mixText(plain: string, cipher: string, f: number, seed: number) {
  const n = plain.length;
  const edge = f * (n + 4);
  let out = "";
  for (let i = 0; i < n; i++) {
    if (plain[i] === " " && f < 1 && i > edge) {
      out += " ";
      continue;
    }
    if (i < edge - 3) out += cipher[i];
    else if (i < edge) out += "!<>-_\\/[]{}=+*^?#"[(i * 7 + seed) % 17];
    else out += plain[i];
  }
  return out;
}

export function Seal() {
  const wrap = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const el = wrap.current!;
    if (prefersReducedMotion()) {
      setP(1);
    }
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => setP(self.progress),
    });
    const id = setInterval(() => setTick((x) => x + 1), 70);
    return () => {
      st.kill();
      clearInterval(id);
    };
  }, []);

  const chapter = p < 0.34 ? 0 : p < 0.67 ? 1 : 2;
  const typed = Math.round(seg(p, 0.04, 0.28) * MSG.length);
  const sealF = seg(p, 0.38, 0.6);
  const travel = seg(p, 0.68, 0.86);
  const openF = seg(p, 0.86, 0.98);
  const ring = seg(p, 0.36, 0.62);

  const aText = p < 0.34 ? MSG.slice(0, typed) : mixText(MSG, CIPHER, sealF, tick);
  const bText = openF > 0 ? mixText(MSG, CIPHER, 1 - openF, tick + 3) : travel >= 1 ? CIPHER : "";

  return (
    <section id="seal" className="seal" aria-labelledby="seal-title">
      <div ref={wrap} className="seal-track">
        <div className="seal-stick">
          <div className="seal-grid">
            <div className="seal-copy">
              <div className="eyebrow mono">
                <b>01</b>
                <span>/ SEAL</span>
                <span className="leader" />
                <span>ENVELOPE PER MESSAGE</span>
              </div>
              <h2 id="seal-title" className="h2">
                Every message
                <br />
                leaves <span className="em">sealed.<Cur /></span>
              </h2>
              <ol className="chapters">
                {CHAPTERS.map((c, i) => (
                  <li key={c.k} className={`chapter ${i === chapter ? "is-on" : ""} ${i < chapter ? "is-past" : ""}`}>
                    <span className="mono chapter-k">{c.k}</span>
                    <div>
                      <h3>{c.t}</h3>
                      <p>{c.d}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="seal-bar mono" aria-hidden="true">
                <span>PROGRESS</span>
                <span className="seal-bar-track">
                  <span style={{ transform: `scaleX(${p})` }} />
                </span>
                <span>{String(Math.round(p * 100)).padStart(3, "0")}</span>
              </div>
            </div>

            <div className="wire" aria-label="Diagram: a message is typed on your device, sealed, carried by the relay as ciphertext, and opened on your friend's device.">
              <div className={`dev dev-a ${chapter >= 0 ? "is-on" : ""}`}>
                <div className="dev-head mono">
                  <span className="led is-on" /> YOU · @ava
                </div>
                <div className="dev-body">
                  <div className="bub bub-out">
                    <span className={p >= 0.34 ? "is-cipher" : ""}>{aText || "\u00a0"}</span>
                    {p < 0.34 && <span className="cur" />}
                  </div>
                  <div className="dev-meta mono">
                    <svg className="lockring" viewBox="0 0 36 36" aria-hidden="true">
                      <circle cx="18" cy="18" r="15" pathLength="1" className="lr-bg" />
                      <circle cx="18" cy="18" r="15" pathLength="1" className="lr-fg" style={{ strokeDashoffset: 1 - ring }} />
                    </svg>
                    <span>{ring >= 1 ? "SEALED" : ring > 0 ? "SEALING…" : "DRAFT"}</span>
                  </div>
                </div>
              </div>

              <div className="relay">
                <div className="relay-line" aria-hidden="true">
                  <span className="packet" style={{ left: `${travel * 100}%`, opacity: travel > 0 && travel < 1 ? 1 : 0 }}>
                    {CIPHER.slice(0, 8)}
                  </span>
                </div>
                <div className="relay-box mono">
                  <span>MERCURY RELAY</span>
                  <span className="relay-sees">
                    SEES <b>{travel > 0 ? CIPHER.slice(0, 12) : "············"}</b>
                  </span>
                  <span className="relay-key">KEY {ring >= 1 ? KEY : "···· ···· ···· ····"}</span>
                </div>
              </div>

              <div className={`dev dev-b ${travel > 0 ? "is-on" : ""}`}>
                <div className="dev-head mono">
                  <span className={`led ${openF >= 1 ? "is-on" : ""}`} /> MAYA · @maya
                </div>
                <div className="dev-body">
                  <div className={`bub bub-in ${bText ? "" : "is-empty"}`}>
                    <span className={openF < 1 ? "is-cipher" : ""}>{bText || "\u00a0"}</span>
                  </div>
                  <div className="dev-meta mono">
                    <span>{openF >= 1 ? "OPENED · 20:41" : travel > 0 ? "RECEIVING" : "WAITING"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
