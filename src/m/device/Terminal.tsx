import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Px, type PxName } from "../px";
import { Btn, Ib, useTitle } from "../kit";
import { toast } from "../../stores/toast";
import { device, useDevice, wsUrl } from "../../lib/device/bridge";
import { Sheet } from "./Sheet";

interface TermInfo {
  id: string;
  title: string;
  program: string;
  cwd: string;
  cols: number;
  rows: number;
  alive: boolean;
  exitCode?: number;
  tmux: boolean;
  createdAt: number;
}

interface Program {
  id: string;
  label: string;
}

const PROGRAM_LOOK: Record<string, [PxName, string, string]> = {
  shell: ["terminal", "mint", "Your normal shell"],
  claude: ["asterisk", "peach", "Claude Code, full screen"],
  cursor: ["cursor", "sky", "Cursor agent"],
  codex: ["brackets", "lilac", "OpenAI Codex"],
  grok: ["bolt", "rose", "Grok Build"],
  opencode: ["code", "mint", "OpenCode"],
  dsh: ["search", "sky", "DeepSeek Harness"],
  gemini: ["spark", "lilac", "Gemini CLI"],
  antigravity: ["rocket", "peach", "Antigravity"],
};

/** Calm ink panel with the app's pastels as ANSI colours, so a TUI still looks like Mercury. */
const THEME = {
  background: "#1e1b2e",
  foreground: "#ece8fb",
  cursor: "#b9a8ff",
  cursorAccent: "#1e1b2e",
  selectionBackground: "rgba(185,168,255,0.32)",
  black: "#2b2740",
  red: "#ff8fa3",
  green: "#7fe0b4",
  yellow: "#ffd28a",
  blue: "#9cbcff",
  magenta: "#c9b5ff",
  cyan: "#8fe3e8",
  white: "#e6e1f7",
  brightBlack: "#6c6682",
  brightRed: "#ffb0bf",
  brightGreen: "#a4f0cd",
  brightYellow: "#ffe2b0",
  brightBlue: "#bcd2ff",
  brightMagenta: "#ddd0ff",
  brightCyan: "#b5f0f3",
  brightWhite: "#ffffff",
};

const KEYS: { k: string; label: string; seq?: string; mod?: "ctrl" | "alt"; repeat?: boolean }[][] = [
  [
    { k: "esc", label: "ESC", seq: "\x1b" },
    { k: "slash", label: "/", seq: "/" },
    { k: "dash", label: "-", seq: "-" },
    { k: "home", label: "HOME", seq: "\x1b[H" },
    { k: "up", label: "↑", seq: "\x1b[A", repeat: true },
    { k: "end", label: "END", seq: "\x1b[F" },
    { k: "pgup", label: "PGUP", seq: "\x1b[5~", repeat: true },
  ],
  [
    { k: "tab", label: "TAB", seq: "\t" },
    { k: "ctrl", label: "CTRL", mod: "ctrl" },
    { k: "alt", label: "ALT", mod: "alt" },
    { k: "left", label: "←", seq: "\x1b[D", repeat: true },
    { k: "down", label: "↓", seq: "\x1b[B", repeat: true },
    { k: "right", label: "→", seq: "\x1b[C", repeat: true },
    { k: "pgdn", label: "PGDN", seq: "\x1b[6~", repeat: true },
  ],
];

type ModState = "off" | "once" | "lock";

function applyMods(d: string, ctrl: ModState, alt: ModState): string {
  let out = d;
  if (ctrl !== "off" && out.length === 1) {
    const c = out.toUpperCase().charCodeAt(0);
    if (c >= 64 && c <= 95) out = String.fromCharCode(c - 64);
    else if (out === " ") out = "\x00";
  }
  if (alt !== "off") out = `\x1b${out}`;
  return out;
}

export function TerminalScreen() {
  const { termId } = useParams();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const phase = useDevice((s) => s.phase);
  useTitle("Terminal");
  const [sessions, setSessions] = useState<TermInfo[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [installed, setInstalled] = useState<Record<string, boolean>>({});
  const [backend, setBackend] = useState<string>("");
  const [loaded, setLoaded] = useState(false);
  const [picker, setPicker] = useState(false);
  const [tabs, setTabs] = useState(false);
  const starting = useRef(false);

  const refresh = useCallback(async () => {
    const r = await device<{ sessions: TermInfo[]; programs: Program[]; backend: string }>("GET", "/v1/term/sessions");
    setSessions(r.sessions);
    setPrograms(r.programs);
    setBackend(r.backend);
    setLoaded(true);
    return r;
  }, []);

  useEffect(() => {
    if (phase !== "online") return;
    refresh().catch((e) => toast.error(String((e as Error).message)));
    device<{ tools: { id: string; installed: boolean }[] }>("GET", "/v1/env/tools")
      .then((r) => setInstalled(Object.fromEntries(r.tools.map((t) => [t.id, t.installed]))))
      .catch(() => {});
  }, [phase, refresh]);

  const start = useCallback(
    async (program: string, cwd?: string) => {
      if (starting.current) return;
      starting.current = true;
      try {
        const r = await device<{ session: TermInfo }>("POST", "/v1/term/sessions", { program, cwd, cols: 80, rows: 24 });
        await refresh();
        setPicker(false);
        nav(`/ai/term/${r.session.id}`, { replace: !termId });
      } catch (e) {
        toast.error(String((e as Error).message));
      } finally {
        starting.current = false;
      }
    },
    [nav, refresh, termId],
  );

  // /ai/term?program=claude&cwd=… opens a fresh session for that program.
  useEffect(() => {
    const p = params.get("program");
    if (!p || phase !== "online" || !loaded) return;
    const cwd = params.get("cwd") ?? undefined;
    setParams({}, { replace: true });
    void start(p, cwd);
  }, [params, phase, loaded, start, setParams]);

  // No id: land on the newest live session.
  useEffect(() => {
    if (termId || !loaded || params.get("program")) return;
    const alive = sessions.find((s) => s.alive);
    if (alive) nav(`/ai/term/${alive.id}`, { replace: true });
  }, [termId, loaded, sessions, nav, params]);

  const cur = sessions.find((s) => s.id === termId);

  if (phase !== "online")
    return (
      <div className="d-term-page">
        <TermHead onBack={() => nav("/ai")} />
        <div className="d-term-empty">
          <span className="cube" data-tone="mint" aria-hidden>
            <Px name="terminal" size={20} />
          </span>
          <h3>Pair a device to open a terminal</h3>
          <p className="m-faint">The terminal runs on your PC, VPS or phone through the Secrets AI bridge. Mercury only draws it.</p>
          <Btn tone="primary" onClick={() => nav("/ai/device")}>
            <Px name="link" /> Pair a device
          </Btn>
        </div>
      </div>
    );

  return (
    <div className="d-term-page">
      <TermHead
        onBack={() => nav("/ai")}
        center={
          <button type="button" className="d-tabpill" onClick={() => setTabs(true)} aria-label="Terminal sessions">
            {cur ? (
              <>
                <span className="d-dot" data-on={cur.alive || undefined} aria-hidden />
                <span className="d-tabpill-title">{cur.title}</span>
              </>
            ) : (
              <span className="d-tabpill-title">Terminals</span>
            )}
            {sessions.length > 1 && <span className="d-tabpill-n m-mono">{sessions.length}</span>}
            <Px name="arrow" size={10} className="d-tabpill-caret" />
          </button>
        }
        right={
          <Ib label="New terminal" onClick={() => setPicker(true)}>
            <Px name="plus" />
          </Ib>
        }
      />
      {backend === "none" && (
        <div className="d-banner" data-tone="bad" role="alert">
          This device has no terminal backend. Install python3 (or node-pty) on it, then restart the bridge.
        </div>
      )}
      {cur ? (
        <TermView key={cur.id} info={cur} onExit={() => void refresh()} onRestart={() => void start(cur.program, cur.cwd)} />
      ) : loaded ? (
        <ProgramGrid programs={programs} installed={installed} onPick={(p) => void start(p)} onInstall={() => nav("/ai/device/tools")} />
      ) : (
        <div className="d-term-empty">
          <span className="shimmer">Opening your device's terminal…</span>
        </div>
      )}
      {picker && (
        <Sheet title="Open a terminal" onClose={() => setPicker(false)} wide>
          <ProgramGrid programs={programs} installed={installed} onPick={(p) => void start(p)} onInstall={() => nav("/ai/device/tools")} compact />
        </Sheet>
      )}
      {tabs && (
        <Sheet
          title="Terminals"
          onClose={() => setTabs(false)}
          foot={
            <Btn tone="secondary" onClick={() => (setTabs(false), setPicker(true))}>
              <Px name="plus" /> New terminal
            </Btn>
          }
        >
          {sessions.map((s) => {
            const [icon, tone] = PROGRAM_LOOK[s.program] ?? PROGRAM_LOOK.shell;
            return (
              <div key={s.id} className="d-prompt" aria-current={s.id === termId || undefined}>
                <button type="button" className="d-prompt-main d-term-row" onClick={() => (setTabs(false), nav(`/ai/term/${s.id}`))}>
                  <span className="cube" data-tone={tone} aria-hidden>
                    <Px name={icon} size={14} />
                  </span>
                  <span>
                    <span className="d-choice-title">
                      <span className="d-dot" data-on={s.alive || undefined} aria-hidden /> {s.title}
                    </span>
                    <span className="d-choice-sub m-mono">
                      {s.alive ? "running" : `ended (${s.exitCode ?? 0})`} · {s.cwd}
                    </span>
                  </span>
                </button>
                <Ib
                  label={`Close ${s.title}`}
                  onClick={async () => {
                    await device("DELETE", `/v1/term/sessions/${s.id}`).catch(() => {});
                    const r = await refresh().catch(() => null);
                    if (s.id === termId) nav(r?.sessions[0] ? `/ai/term/${r.sessions[0].id}` : "/ai/term", { replace: true });
                  }}
                >
                  <Px name="close" />
                </Ib>
              </div>
            );
          })}
          {!sessions.length && <p className="d-sheet-note">No terminals open on this device.</p>}
        </Sheet>
      )}
    </div>
  );
}

function TermHead({ onBack, center, right }: { onBack: () => void; center?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className="pane-head d-term-head">
      <Ib label="Back to agents" className="back" onClick={onBack}>
        <Px name="back" />
      </Ib>
      <div className="title-block">{center ?? <h2>Terminal</h2>}</div>
      {right}
    </header>
  );
}

function ProgramGrid({ programs, installed, onPick, onInstall, compact }: { programs: Program[]; installed: Record<string, boolean>; onPick: (id: string) => void; onInstall: () => void; compact?: boolean }) {
  return (
    <div className="d-progs" data-compact={compact || undefined}>
      {!compact && (
        <div className="d-progs-intro">
          <h3>What should run?</h3>
          <p className="m-faint">A real terminal on your device. Pick a shell, or start an agent's own full-screen app.</p>
        </div>
      )}
      <div className="d-progs-grid">
        {programs.map((p) => {
          const [icon, tone, sub] = PROGRAM_LOOK[p.id] ?? ["terminal", "mint", p.label];
          const missing = p.id !== "shell" && installed[p.id] === false;
          return (
            <button key={p.id} type="button" className="d-prog" data-missing={missing || undefined} onClick={() => (missing ? onInstall() : onPick(p.id))}>
              <span className="cube" data-tone={tone} aria-hidden>
                <Px name={icon} size={18} />
              </span>
              <span className="d-prog-name">{p.label}</span>
              <span className="d-prog-sub">{missing ? "Not installed. Tap to set it up" : sub}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TermView({ info, onExit, onRestart }: { info: TermInfo; onExit: () => void; onRestart: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const term = useRef<XTerm | null>(null);
  const ws = useRef<WebSocket | null>(null);
  const [link, setLink] = useState<"connecting" | "open" | "closed">("connecting");
  const [exit, setExit] = useState<number | null>(info.alive ? null : (info.exitCode ?? 0));
  const [ctrl, setCtrl] = useState<ModState>("off");
  const [alt, setAlt] = useState<ModState>("off");
  const mods = useRef({ ctrl, alt });
  mods.current = { ctrl, alt };
  const [keys, setKeys] = useState(() => typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches);
  const token = useDevice((s) => s.token);

  const sendRaw = useCallback((d: string) => {
    const s = ws.current;
    if (s && s.readyState === WebSocket.OPEN) s.send(JSON.stringify({ t: "in", d }));
  }, []);

  const send = useCallback(
    (d: string) => {
      const { ctrl: c, alt: a } = mods.current;
      sendRaw(c === "off" && a === "off" ? d : applyMods(d, c, a));
      if (c === "once") setCtrl("off");
      if (a === "once") setAlt("off");
    },
    [sendRaw],
  );

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const t = new XTerm({
      theme: THEME,
      fontFamily: '"JetBrains Mono Variable", ui-monospace, monospace',
      fontSize: matchMedia("(max-width: 640px)").matches ? 12 : 13,
      lineHeight: 1.18,
      cursorBlink: true,
      cursorStyle: "bar",
      scrollback: 5000,
      allowProposedApi: false,
      macOptionIsMeta: true,
    });
    const fit = new FitAddon();
    t.loadAddon(fit);
    t.open(el);
    term.current = t;
    const doFit = () => {
      try {
        fit.fit();
      } catch {
        /* hidden */
      }
      const s = ws.current;
      if (s && s.readyState === WebSocket.OPEN) s.send(JSON.stringify({ t: "resize", cols: t.cols, rows: t.rows }));
    };
    requestAnimationFrame(doFit);
    // The mono font loads lazily. Measure cells again once it lands, or the last column clips.
    const fam = t.options.fontFamily ?? "monospace";
    void document.fonts?.load(`${t.options.fontSize}px "JetBrains Mono Variable"`).then(() => {
      if (!term.current) return;
      t.options.fontFamily = "monospace";
      t.options.fontFamily = fam;
      doFit();
    });
    const mq = matchMedia("(max-width: 640px)");
    const onMq = () => {
      t.options.fontSize = mq.matches ? 12 : 13;
      doFit();
    };
    mq.addEventListener("change", onMq);
    const ro = new ResizeObserver(() => doFit());
    ro.observe(el);
    const sub = t.onData((d) => send(d));

    let retry = 0;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const open = () => {
      setLink("connecting");
      const s = new WebSocket(wsUrl("/v1/term/ws", { id: info.id }));
      ws.current = s;
      let first = true;
      s.onopen = () => {
        s.send(JSON.stringify({ t: "auth", token }));
      };
      s.onmessage = (m) => {
        let f: { t: string; d?: string; code?: number; message?: string };
        try {
          f = JSON.parse(String(m.data));
        } catch {
          return;
        }
        if (f.t === "info") {
          retry = 0;
          setLink("open");
          // Scrollback comes next; start from a clean screen so a reconnect doesn't double it.
          if (first) t.reset();
          first = false;
          doFit();
        } else if (f.t === "out" && f.d) t.write(f.d);
        else if (f.t === "exit") {
          setExit(f.code ?? 0);
          onExit();
        } else if (f.t === "error" && f.message) t.write(`\r\n\x1b[38;2;255;143;163m${f.message}\x1b[0m\r\n`);
      };
      s.onclose = (e) => {
        if (ws.current !== s) return;
        ws.current = null;
        setLink("closed");
        if (stop || e.code === 4404 || e.code === 4401) return;
        retry += 1;
        timer = setTimeout(open, Math.min(10000, 600 * 2 ** Math.min(retry, 4)));
      };
    };
    open();
    const focus = () => t.focus();
    el.addEventListener("pointerup", focus);
    if (!matchMedia("(pointer: coarse)").matches) t.focus();
    return () => {
      stop = true;
      clearTimeout(timer);
      ro.disconnect();
      mq.removeEventListener("change", onMq);
      sub.dispose();
      el.removeEventListener("pointerup", focus);
      ws.current?.close();
      ws.current = null;
      t.dispose();
      term.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info.id, token]);

  return (
    <div className="d-term">
      <div className="d-term-frame">
        <div ref={host} className="d-term-host" aria-label={`Terminal: ${info.title}`} />
        {link !== "open" && exit === null && (
          <div className="d-term-veil" role="status">
            <span className="rt-dots" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            {link === "connecting" ? "Connecting" : "Reconnecting"}
          </div>
        )}
        {exit !== null && (
          <div className="d-term-exit" role="status">
            <span>
              {info.title} ended{exit ? ` with code ${exit}` : ""}.
            </span>
            <Btn tone="primary" onClick={onRestart}>
              <Px name="repost" /> Start again
            </Btn>
          </div>
        )}
      </div>
      <div className="d-keys-bar">
        <button type="button" className="d-keys-toggle" aria-pressed={keys} onClick={() => setKeys((k) => !k)}>
          <Px name="code" size={11} /> {keys ? "Hide keys" : "Show keys"}
        </button>
        <span className="m-mono d-term-meta">
          {info.program} · {info.cwd}
          {info.tmux ? " · tmux" : ""}
        </span>
      </div>
      {keys && (
        <div className="d-keys" role="toolbar" aria-label="Extra keys">
          {KEYS.map((row, i) => (
            <div key={i} className="d-keys-row">
              {row.map((k) => (
                <KeyBtn
                  key={k.k}
                  k={k}
                  state={k.mod === "ctrl" ? ctrl : k.mod === "alt" ? alt : undefined}
                  onMod={(st) => (k.mod === "ctrl" ? setCtrl(st) : setAlt(st))}
                  onSeq={(seq) => {
                    // Mods change printable keys; escape sequences pass straight through.
                    if (seq.length === 1 && seq !== "\x1b" && seq !== "\t") send(seq);
                    else {
                      const { alt: a } = mods.current;
                      sendRaw(a !== "off" && seq.length === 1 ? `\x1b${seq}` : seq);
                      if (mods.current.ctrl === "once") setCtrl("off");
                      if (a === "once") setAlt("off");
                    }
                    term.current?.focus();
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function KeyBtn({ k, state, onMod, onSeq }: { k: (typeof KEYS)[0][0]; state?: ModState; onMod: (s: ModState) => void; onSeq: (seq: string) => void }) {
  const hold = useRef<{ t?: ReturnType<typeof setTimeout>; iv?: ReturnType<typeof setInterval>; long: boolean }>({ long: false });
  const clear = () => {
    clearTimeout(hold.current.t);
    clearInterval(hold.current.iv);
  };
  useEffect(() => clear, []);
  return (
    <button
      type="button"
      className="d-key"
      data-mod={k.mod || undefined}
      data-state={state && state !== "off" ? state : undefined}
      aria-pressed={k.mod ? state !== "off" : undefined}
      aria-label={k.mod ? `${k.label}${state === "lock" ? " locked" : ""}` : k.label}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        hold.current.long = false;
        if (k.mod) {
          // Long press locks the modifier until you tap it again.
          hold.current.t = setTimeout(() => {
            hold.current.long = true;
            onMod("lock");
            navigator.vibrate?.(12);
          }, 420);
          return;
        }
        onSeq(k.seq!);
        if (k.repeat) {
          hold.current.t = setTimeout(() => {
            hold.current.iv = setInterval(() => onSeq(k.seq!), 60);
          }, 380);
        }
      }}
      onPointerUp={() => {
        clear();
        if (k.mod && !hold.current.long) onMod(state === "off" ? "once" : "off");
      }}
      onPointerLeave={clear}
      onPointerCancel={clear}
    >
      {k.label}
    </button>
  );
}
