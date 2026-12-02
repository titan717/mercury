import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { CrtScreen, PHOSPHORS } from "../lib/crt";
import { loadEngine, RAMP, type AsciiEngine } from "../lib/engine";
import { hhmmss, prefersReducedMotion, sealText } from "../lib/hooks";
import { sound } from "../lib/sound";

export interface CrtHandle {
  run(cmd: string): void;
  setPhosphor(id: string): void;
}

interface Props {
  phosphor: string;
  onPhosphor(id: string): void;
  onCommand?(cmd: string): void;
}

type Line = { text: string; tone?: "dim" | "hot" | "inv"; at: number };

const HELP = [
  "COMMANDS",
  "  help ........ this list",
  "  seal <text> . encrypt a message",
  "  agents ...... coding agents on call",
  "  docks ....... spaces for your people",
  "  phosphor .... ember | amber | pearl | signal",
  "  spin ........ give the orbit a push",
  "  clear ....... wipe the screen",
  "  open ........ start using Mercury",
];

const BOOT: string[] = [
  "MERCURY 0.2  (c) MERCURY LABS",
  "KEYS ........................ LOCAL",
  "ENVELOPE .................... SEALED",
  "LINK ........................ READY",
  "",
  "TYPE help OR DRAG THE ORBIT.",
];

/** The hero monitor. All text lives inside the tube so it bends with it. */
export const Crt = forwardRef<CrtHandle, Props>(function Crt({ phosphor, onPhosphor, onCommand }, ref) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [engineKind, setEngineKind] = useState<"wasm" | "js" | "…">("…");

  const state = useRef({
    lines: [] as Line[],
    typed: "",
    rx: -0.35,
    ry: 0,
    vx: 0,
    vy: 0,
    drag: false,
    lastX: 0,
    lastY: 0,
    spread: 0,
    spin: 0,
    focused: false,
    visible: true,
    started: performance.now(),
    queue: [] as Line[],
    phos: phosphor,
  });

  const push = (text: string, tone?: Line["tone"]) => {
    state.current.queue.push({ text, tone, at: 0 });
  };

  const run = (raw: string) => {
    const s = state.current;
    const cmd = raw.trim();
    push("YOU > " + cmd, "hot");
    const [head, ...rest] = cmd.split(/\s+/);
    const arg = rest.join(" ");
    switch ((head || "").toLowerCase()) {
      case "":
        break;
      case "help":
      case "?":
        HELP.forEach((l) => push(l, l === "COMMANDS" ? "inv" : undefined));
        break;
      case "seal":
      case "encrypt": {
        const msg = arg || "ship the beta tonight?";
        push(`PLAIN  "${msg.slice(0, 40)}"`, "dim");
        push(`SEALED ${sealText(msg).slice(0, 40)}`);
        push("ONE ENVELOPE. E2EE ROLLING OUT.", "dim");
        s.spin += 2.2;
        break;
      }
      case "agents":
        push("OPENCODE ........ ON CALL");
        push("CLAUDE CODE ..... ON CALL");
        push("CODEX ........... ON CALL");
        push("APPROVE EVERY TOOL CALL. OR DON'T.", "dim");
        break;
      case "docks":
        push("#general  #design  #ship-it", "hot");
        push("PUBLIC OR INVITE-ONLY. ROLES BUILT IN.", "dim");
        break;
      case "phosphor":
      case "color":
      case "colour": {
        const p = PHOSPHORS.find((x) => x.id === arg.toLowerCase());
        const next = p ?? PHOSPHORS[(PHOSPHORS.findIndex((x) => x.id === s.phos) + 1) % PHOSPHORS.length];
        onPhosphor(next.id);
        push(`${next.label.toUpperCase()} PHOSPHOR SELECTED.`);
        break;
      }
      case "spin":
        s.spin += 6;
        push("WHEEE.", "dim");
        break;
      case "clear":
      case "cls":
        s.lines = [];
        s.queue = [];
        break;
      case "sudo":
        push("NICE TRY. YOUR KEYS NEVER LEAVE YOUR DEVICE.");
        break;
      case "hello":
      case "hi":
      case "hey":
        push("HELLO. PULL UP A CHAIR.");
        break;
      case "open":
      case "start":
      case "signup":
        push("OPENING MERCURY ...", "hot");
        break;
      case "whoami":
        push("A GUEST. SIGN IN TO GET A HANDLE.", "dim");
        break;
      default:
        push(`"${head}" IS NOT A COMMAND. TRY help.`, "dim");
    }
    onCommand?.(cmd.toLowerCase());
  };

  useImperativeHandle(ref, () => ({
    run,
    setPhosphor: (id: string) => onPhosphor(id),
  }));

  useEffect(() => {
    state.current.phos = phosphor;
  }, [phosphor]);

  useEffect(() => {
    const out = canvas.current!;
    const box = wrap.current!;
    const crt = new CrtScreen(out);
    const reduce = prefersReducedMotion();
    let eng: AsciiEngine | null = null;
    let raf = 0;
    let W = 0, H = 0, dpr = 1, fs = 12, cw = 7, ch = 14, kfs = 8, kcw = 5, kch = 9, cols = 0, rows = 0;
    const s = state.current;
    if (!s.lines.length && !s.queue.length) BOOT.forEach((l, i) => s.queue.push({ text: l, tone: i === 0 ? "inv" : i === BOOT.length - 1 ? "dim" : undefined, at: 0 }));

    const layout = () => {
      const r = box.getBoundingClientRect();
      W = r.width;
      H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      crt.resize(W, H, dpr);
      // Cell size: aim for ~100 columns on desktop, ~52 on phones.
      // HUD text grid (readable) and a finer grid for the knot.
      const target = W < 420 ? 44 : W < 640 ? 62 : 78;
      fs = Math.max(9, Math.min(14, W / target / 0.6));
      cw = fs * 0.6;
      ch = fs * 1.2;
      kfs = Math.max(6, fs * (W < 640 ? 0.78 : 0.66));
      kcw = kfs * 0.6;
      kch = kfs * 1.16;
      cols = Math.floor(W / kcw);
      rows = Math.floor(H / kch);
      if (eng) {
        eng.resize(cols, rows);
        eng.shift(W < 520 ? 0 : 0.14);
      }
    };

    loadEngine().then((e) => {
      eng = e;
      setEngineKind(e.kind);
      layout();
    });

    const ro = new ResizeObserver(layout);
    ro.observe(box);
    layout();

    const io = new IntersectionObserver(([e]) => (s.visible = e.isIntersecting), { threshold: 0 });
    io.observe(box);

    let last = performance.now();
    let typeAcc = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!s.visible || document.hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - s.started) / 1000;
      const c = crt.ctx;
      const P = PHOSPHORS.find((p) => p.id === s.phos) ?? PHOSPHORS[0];
      crt.phos = P.rgb;
      crt.hot = P.hot;
      // power-on ramp
      crt.power = Math.min(1, crt.power + dt * 1.6);
      crt.glitch = Math.max(0, crt.glitch - dt * 2);

      // drain queue into lines at a terminal-ish pace
      typeAcc += dt;
      while (s.queue.length && typeAcc > 0.045) {
        typeAcc -= 0.045;
        const l = s.queue.shift()!;
        l.at = t;
        s.lines.push(l);
        if (s.lines.length > 14) s.lines.shift();
        sound.key();
      }
      if (!s.queue.length) typeAcc = 0;

      // physics
      if (!s.drag) {
        s.ry += s.vx * dt;
        s.rx += s.vy * dt;
        s.vx *= Math.pow(0.12, dt);
        s.vy *= Math.pow(0.12, dt);
        s.rx += (-0.35 - s.rx) * dt * 0.6;
      }
      if (s.spin > 0) {
        const k = Math.min(s.spin, dt * 9);
        s.ry += k;
        s.spin -= k;
      }
      s.spread = t < 0.3 ? 0 : 1 - Math.exp(-(t - 0.3) * 1.6);

      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = "#000";
      c.fillRect(0, 0, crt.src.width, crt.src.height);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.textBaseline = "top";
      c.font = `600 ${kfs}px "JetBrains Mono Variable", ui-monospace, monospace`;

      // knot
      if (eng) {
        const tt = reduce ? t * 0.35 : t;
        eng.render(tt, s.rx, s.ry, s.spread, kch / kcw);
        const g = eng.glyph, L = eng.light;
        const ox = (W - eng.cols * kcw) / 2;
        const oy = (H - eng.rows * kch) / 2;
        for (let y = 0; y < eng.rows; y++) {
          for (let x = 0; x < eng.cols; x++) {
            const i = y * eng.cols + x;
            const gi = g[i];
            if (!gi) continue;
            const v = 0.35 + (L[i] / 255) * 0.65;
            c.fillStyle = `rgba(255,255,255,${v.toFixed(3)})`;
            c.fillText(RAMP[gi], ox + x * kcw, oy + y * kch);
          }
        }
      }

      c.font = `500 ${fs}px "JetBrains Mono Variable", ui-monospace, monospace`;
      const back = (x: number, y: number, w: number) => {
        c.fillStyle = "#000";
        c.fillRect(x - cw * 0.5, y - ch * 0.12, w + cw, ch * 1.12);
      };

      // HUD: top bar
      const padX = cw * 3;
      const top = ch * 1.6;
      const clock = hhmmss(new Date());
      c.fillStyle = "#000";
      c.fillRect(0, 0, W, top + ch * 1.3);
      c.fillStyle = "rgba(255,255,255,0.95)";
      c.fillText("MERCURY", padX, top);
      c.fillStyle = "rgba(255,255,255,0.5)";
      const kind = eng?.kind === "wasm" ? "RUST/WASM" : "JS";
      let mid = `ORBIT VIEW · ${kind} · ${cols}x${rows}`;
      const room = W - padX * 2 - c.measureText("MERCURY").width - c.measureText(clock).width - cw * 4;
      if (c.measureText(mid).width > room) mid = kind;
      if (c.measureText(mid).width <= room) c.fillText(mid, (W - c.measureText(mid).width) / 2, top);
      c.fillText(clock, W - padX - c.measureText(clock).width, top);
      c.fillStyle = "rgba(255,255,255,0.18)";
      c.fillRect(padX, top + ch * 1.25, W - padX * 2, 1);

      // log
      let ly = top + ch * 2.2;
      for (const l of s.lines) {
        const age = t - l.at;
        const shown = Math.min(l.text.length, Math.floor(age * 90));
        const txt = l.text.slice(0, shown);
        if (txt) back(padX, ly, c.measureText(txt).width);
        if (l.tone === "inv" && txt.length) {
          c.fillStyle = "rgba(255,255,255,0.92)";
          c.fillRect(padX - cw * 0.4, ly - ch * 0.08, c.measureText(txt).width + cw * 0.8, ch * 1.06);
          c.fillStyle = "#000";
        } else {
          c.fillStyle = l.tone === "dim" ? "rgba(255,255,255,0.48)" : l.tone === "hot" ? "rgba(255,255,255,1)" : "rgba(255,255,255,0.8)";
        }
        c.fillText(txt, padX, ly);
        ly += ch;
      }

      // prompt
      const py = H - ch * 2.8;
      c.fillStyle = "#000";
      c.fillRect(0, py - ch * 0.9, W, H);
      c.fillStyle = "rgba(255,255,255,0.18)";
      c.fillRect(padX, py - ch * 0.7, W - padX * 2, 1);
      c.fillStyle = "rgba(255,255,255,1)";
      const pr = "YOU > ";
      c.fillText(pr, padX, py);
      const typed = s.typed || (s.focused ? "" : "");
      c.fillStyle = "rgba(255,255,255,0.95)";
      c.fillText(typed, padX + c.measureText(pr).width, py);
      const curX = padX + c.measureText(pr + typed).width;
      if (Math.floor(t * 1.9) % 2 === 0) {
        c.fillStyle = "rgba(255,255,255,0.95)";
        c.fillRect(curX + 1, py, cw * 0.95, ch * 0.92);
      }
      const hint = W < 520 ? "[P]" : "[P] PHOSPHOR";
      const hintW = c.measureText(hint).width;
      if (!typed) {
        c.fillStyle = "rgba(255,255,255,0.32)";
        let ph = s.focused ? "type help" : W < 520 ? "tap to type" : "click to type · drag to rotate";
        if (curX + cw * 2 + c.measureText(ph).width > W - padX - hintW - cw * 2) ph = "type help";
        c.fillText(ph, curX + cw * 2, py);
      }
      c.fillStyle = "rgba(255,255,255,0.4)";
      c.fillText(hint, W - padX - hintW, py);

      if (crt.webgl) crt.present(t);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  // pointer: drag to rotate with inertia
  const onDown = (e: React.PointerEvent) => {
    const s = state.current;
    s.drag = true;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.vx = s.vy = 0;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const s = state.current;
    if (!s.drag) return;
    const dx = e.clientX - s.lastX;
    const dy = e.clientY - s.lastY;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.ry += dx * 0.008;
    s.rx += dy * 0.008;
    s.vx = dx * 0.5;
    s.vy = dy * 0.5;
  };
  const onUp = () => {
    const s = state.current;
    if (s.drag && Math.abs(s.vx) + Math.abs(s.vy) < 0.2) input.current?.focus({ preventScroll: true });
    s.drag = false;
  };

  return (
    <div className={`crt ${focused ? "is-focused" : ""}`} data-cursor="DRAG">
      <div
        ref={wrap}
        className="crt-glass"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="application"
        aria-label="Mercury terminal. Type a command such as help, seal, agents, docks or phosphor."
      >
        <canvas ref={canvas} className="crt-canvas" aria-hidden="true" />
        <input
          ref={input}
          className="crt-input"
          aria-label="Command"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={60}
          onFocus={() => {
            setFocused(true);
            state.current.focused = true;
          }}
          onBlur={() => {
            setFocused(false);
            state.current.focused = false;
          }}
          onChange={(e) => {
            state.current.typed = e.target.value;
            sound.key();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              run(state.current.typed);
              state.current.typed = "";
              (e.target as HTMLInputElement).value = "";
            } else if (e.key === "Escape") {
              (e.target as HTMLInputElement).blur();
            }
          }}
        />
        <span className="crt-reflect" aria-hidden="true" />
      </div>
      <span className="sr-only" aria-live="polite">Rendering engine: {engineKind}</span>
    </div>
  );
});
