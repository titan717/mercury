import { useCallback, useEffect, useRef, useState } from "react";
import { SCRIPTED_DRAFT } from "./live/data";
import { Icon } from "./live/icons";
import { makeRunner, reduced, Stopped, typeInto, useLive } from "./live/useLive";
import { Window } from "./live/Window";
import { StartBar } from "./StartBar";

type Mode = "idle" | "playing" | "yours";

const IDLE_CAPTION = "Type a message, press ⌘K, open a dock, or answer the agent.";

export function Hero() {
  const [s, d, ref] = useLive("chats");
  const [mode, setMode] = useState<Mode>("idle");
  const [caption, setCaption] = useState(IDLE_CAPTION);
  const runner = useRef<ReturnType<typeof makeRunner> | null>(null);
  const shell = useRef<HTMLDivElement>(null);
  const pal = useRef<HTMLInputElement>(null);
  const comp = useRef<HTMLInputElement>(null);

  const stop = useCallback(() => {
    runner.current?.stop();
    runner.current = null;
  }, []);

  const play = useCallback(async () => {
    stop();
    const r = makeRunner();
    runner.current = r;
    setMode("playing");
    d({ t: "reset", scene: "chats" });
    try {
      await r.sleep(700);
      setCaption("A message shows sending until the server has it, then settles.");
      await typeInto(SCRIPTED_DRAFT, (v) => d({ t: "draft", text: v }), r.sleep);
      await r.sleep(380);
      d({ t: "send" });
      await r.sleep(3000);
      setCaption("⌘K reaches every chat, dock, page and action.");
      d({ t: "keys", keys: "⌘ K" });
      d({ t: "palette", open: true });
      await r.sleep(600);
      await typeInto("indie", (v) => d({ t: "query", q: v }), r.sleep);
      await r.sleep(650);
      d({ t: "run" });
      setCaption("A dock holds channels and members. Every member has a role.");
      await r.sleep(2800);
      setCaption("Agents run on your machine and stop to ask before they change a file.");
      d({ t: "keys", keys: "G A" });
      d({ t: "go", view: "agents" });
      d({ t: "agent", phase: "reading" });
      await r.sleep(1700);
      setCaption("Your turn. Allow the edit, allow it for the session, or deny it.");
      setMode("yours");
    } catch (e) {
      if (!(e instanceof Stopped)) throw e;
    }
  }, [d, stop]);

  const takeOver = useCallback(() => {
    if (runner.current) {
      stop();
      setMode("yours");
      setCaption("You have the controls. Everything here is sample data.");
    }
  }, [stop]);

  // Start once the window is on screen; never under reduced motion.
  useEffect(() => {
    if (reduced()) return;
    const el = shell.current;
    if (!el) return;
    let started = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !started) {
          started = true;
          setTimeout(() => {
            if (ref.current.draft === "" && !ref.current.palette) play();
          }, 500);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, [play, stop, ref]);

  // ⌘K anywhere on the page opens the hero's command menu.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k") return;
      if (shell.current?.contains(e.target as Node)) return;
      e.preventDefault();
      takeOver();
      shell.current?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
      d({ t: "palette", open: true });
      setMode("yours");
      setCaption("Type to filter. Arrow keys move, Enter opens, Esc closes.");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [d, takeOver]);

  // Focus the menu input when the visitor (not the script) opened it.
  useEffect(() => {
    if (s.palette && !runner.current) pal.current?.focus();
  }, [s.palette]);

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <h1 id="hero-title">Talk to your team and its agents</h1>
        <div className="hero-side">
          <p className="hero-sub">
            Direct messages, team docks and coding agents in one quiet, keyboard-first app.
          </p>
          <div className="hero-act">
            <StartBar />
            <span className="hero-hint">
              or press <kbd>⌘K</kbd> to try it here
            </span>
          </div>
        </div>
      </div>
      <div className="hero-stage" ref={shell}>
        <div className="hero-light" aria-hidden="true" />
        <div className="hero-window" role="region" aria-label="Live Mercury demo with sample data">
          <Window
            s={s}
            d={d}
            onTouch={takeOver}
            label="Demo · sample data · nothing is sent"
            paletteRef={pal}
            composerRef={comp}
          />
        </div>
        <div className="hero-cap">
          <p aria-live="polite">{caption}</p>
          {mode !== "playing" && (
            <button type="button" className="btn-quiet" onClick={() => play()}>
              <Icon name="replay" size={14} />
              {mode === "idle" ? "Play the tour" : "Replay"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
