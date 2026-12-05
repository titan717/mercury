import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../lib/api";
import { useSession } from "../stores/session";
import { useSettings } from "../stores/settings";
import { useAiSettings } from "../lib/ai/settings";
import { toast } from "../stores/toast";
import {
  GOALS,
  PACES,
  STEPS,
  TONES,
  accentFor,
  loadProgress,
  nextSteps,
  paceSettings,
  saveProgress,
  toneFromAccent,
  type Goal,
  type Pace,
  type Progress,
  type Step,
  type Tone,
} from "../lib/onboarding";
import { Avatar, Btn, Mark, useTitle } from "./kit";
import { Px, type PxName } from "./px";
import { useMx } from "./state";

const STATUS_IDEAS = ["Around", "Heads down until 4", "Out for a walk", "Learning the ropes"];

const STEP_LABEL: Record<Step, string> = {
  hello: "Welcome",
  you: "You",
  why: "Why you're here",
  pace: "Your pace",
  agents: "Agents",
  ready: "Ready",
};

/** /start: a first-run setup that waits for you. Every step can be skipped, and it resumes where you left it. */
export function Onboarding() {
  useTitle("Welcome · Mercury");
  const nav = useNavigate();
  const user = useSession((s) => s.user);
  const uid = user?.id ?? "anon";
  const [p, setP] = useState<Progress>(() => loadProgress(uid));
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const idx = STEPS.indexOf(p.step);

  useEffect(() => saveProgress(uid, p), [uid, p]);

  const go = (step: Step, patch: Partial<Progress> = {}) => {
    setDir(STEPS.indexOf(step) >= idx ? "fwd" : "back");
    setP((cur) => ({ ...cur, ...patch, step }));
  };
  const next = (patch: Partial<Progress> = {}) => go(STEPS[Math.min(idx + 1, STEPS.length - 1)], patch);
  const back = () => go(STEPS[Math.max(idx - 1, 0)]);
  const later = () => {
    toast.info("Setup saved. Pick it up from Home whenever you like.");
    nav("/home", { replace: true });
  };
  const finish = () => {
    setP((cur) => ({ ...cur, done: true }));
    saveProgress(uid, { ...p, done: true });
  };

  // Esc steps away without losing anything.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[role=dialog]")) later();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!user) return null;

  return (
    <div className="mx m-auth ob">
      <main className="auth-frame">
        <div className="m-auth-top">
          <Link to="/home" className="brand" style={{ flex: "none" }} aria-label="Mercury home">
            <Mark size={20} />
            Mercury
          </Link>
          {p.step !== "ready" && (
            <button type="button" className="ob-later" onClick={later}>
              Finish later
            </button>
          )}
        </div>

        <div className="ob-stage">
          <ol className="ob-track" aria-label={`Step ${idx + 1} of ${STEPS.length}: ${STEP_LABEL[p.step]}`}>
            {STEPS.map((s, i) => (
              <li
                key={s}
                data-state={i < idx ? "done" : i === idx ? "now" : "todo"}
                title={STEP_LABEL[s]}
                style={{ ["--i" as string]: i }}
              >
                {i < idx && <Px name="check" size={10} bevel={false} />}
              </li>
            ))}
          </ol>

          <section key={p.step} className="ob-card" data-dir={dir} aria-live="polite">
            {p.step === "hello" && (
              <Hello
                name={user.display_name.split(" ")[0]}
                resumed={false}
                onStart={() => next()}
                onSkip={() => {
                  finish();
                  nav("/home", { replace: true });
                }}
              />
            )}
            {p.step === "you" && <You onBack={back} onNext={() => next()} />}
            {p.step === "why" && <Why goals={p.goals} onBack={back} onNext={(goals) => next({ goals })} />}
            {p.step === "pace" && <PaceStep pace={p.pace} onBack={back} onNext={(pace) => next({ pace })} />}
            {p.step === "agents" && (
              <Agents
                wantsCode={p.goals.includes("code")}
                onBack={back}
                onNext={() => next()}
                onPlugins={() => {
                  go("ready");
                  nav("/ai/plugins?tab=agents");
                }}
              />
            )}
            {p.step === "ready" && <Ready goals={p.goals} onBack={back} onFinish={finish} />}
          </section>
        </div>

        <footer className="auth-foot">
          <span>Nothing here is required. You can change all of it later in Settings.</span>
          <span className="ob-keys">
            <kbd>Esc</kbd> finish later
          </span>
        </footer>
      </main>
    </div>
  );
}

function Foot({ onBack, children }: { onBack?: () => void; children: ReactNode }) {
  return (
    <div className="ob-foot">
      {onBack ? (
        <button type="button" className="ob-back" onClick={onBack}>
          <Px name="back" size={12} bevel={false} /> Back
        </button>
      ) : (
        <span />
      )}
      <div className="ob-foot-main">{children}</div>
    </div>
  );
}

function Head({ art, title, children }: { art: ReactNode; title: string; children?: ReactNode }) {
  return (
    <header className="ob-head">
      <div className="ob-art" aria-hidden>
        {art}
      </div>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}

function Blocks({ items }: { items: { icon: PxName; tone: string }[] }) {
  return (
    <div className="ob-blocks">
      {items.map((b, i) => (
        <span key={i} className="as-block" data-tone={b.tone} style={{ ["--d" as string]: `${i * -1.3}s`, ["--i" as string]: i }}>
          <Px name={b.icon} size={i === 1 ? 26 : 20} />
        </span>
      ))}
    </div>
  );
}

/* ---------- Steps ---------- */

function Hello({ name, onStart, onSkip }: { name: string; resumed: boolean; onStart: () => void; onSkip: () => void }) {
  return (
    <>
      <Head
        art={
          <Blocks
            items={[
              { icon: "people", tone: "peach" },
              { icon: "chat", tone: "lilac" },
              { icon: "code", tone: "mint" },
            ]}
          />
        }
        title={`Hi ${name}, welcome in`}
      >
        Let's make Mercury feel like yours. It takes about a minute, there are no wrong answers, and you can stop
        whenever you like.
      </Head>
      <Foot>
        <Btn tone="ghost" onClick={onSkip}>
          Skip setup
        </Btn>
        <Btn tone="primary" size="lg" onClick={onStart} autoFocus>
          Let's begin <Px name="arrow" size={13} bevel={false} />
        </Btn>
      </Foot>
    </>
  );
}

function You({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const user = useSession((s) => s.user)!;
  const [tone, setTone] = useState<Tone>(toneFromAccent(user.accent) ?? "lilac");
  const [status, setStatus] = useState(user.status ?? "");
  const [busy, setBusy] = useState(false);
  const [hop, setHop] = useState(0);
  const save = async () => {
    const accent = accentFor(tone);
    if (accent === user.accent && status.trim() === (user.status ?? "")) return onNext();
    setBusy(true);
    try {
      const u = await api("PATCH /v1/me", { body: { accent, status: status.trim() || null } });
      useSession.getState().setUser(u);
      onNext();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Head
        art={
          <div className="ob-me" data-tone={tone} key={hop}>
            <Avatar user={{ ...user, accent: accentFor(tone) }} size={84} />
            {status.trim() && <span className="ob-me-status">{status.trim()}</span>}
          </div>
        }
        title="How should you show up?"
      >
        Pick a colour for your avatar and, if you like, a short status. People see these next to your name.
      </Head>
      <div className="ob-body">
        <div className="ob-label" id="ob-tone">
          Colour
        </div>
        <div className="ob-tones" role="radiogroup" aria-labelledby="ob-tone">
          {TONES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tone === t}
              aria-label={t}
              className="ob-tone"
              data-tone={t}
              onClick={() => {
                setTone(t);
                setHop((h) => h + 1);
              }}
            >
              {tone === t && <Px name="check" size={14} bevel={false} />}
            </button>
          ))}
        </div>
        <label className="m-field">
          <span>
            Status <span className="m-faint">optional</span>
          </span>
          <input
            className="m-input"
            value={status}
            maxLength={80}
            placeholder="What are you up to?"
            onChange={(e) => setStatus(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void save()}
          />
        </label>
        <div className="ob-ideas">
          {STATUS_IDEAS.map((s) => (
            <button key={s} type="button" className="ob-idea" data-on={status === s || undefined} onClick={() => setStatus(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <Foot onBack={onBack}>
        <Btn tone="primary" size="lg" busy={busy} onClick={() => void save()}>
          Continue <Px name="arrow" size={13} bevel={false} />
        </Btn>
      </Foot>
    </>
  );
}

function Why({ goals, onBack, onNext }: { goals: Goal[]; onBack: () => void; onNext: (g: Goal[]) => void }) {
  const [picked, setPicked] = useState<Goal[]>(goals);
  const toggle = (g: Goal) => setPicked((p) => (p.includes(g) ? p.filter((x) => x !== g) : [...p, g]));
  return (
    <>
      <Head
        art={
          <Blocks
            items={[
              { icon: "heart", tone: "rose" },
              { icon: "spark", tone: "sky" },
              { icon: "people", tone: "peach" },
            ]}
          />
        }
        title="What brings you here?"
      >
        Pick as many as you like. This only changes what we suggest first.
      </Head>
      <div className="ob-goals">
        {GOALS.map((g, i) => {
          const on = picked.includes(g.id);
          return (
            <button
              key={g.id}
              type="button"
              className="ob-goal"
              aria-pressed={on}
              data-tone={g.tone}
              style={{ ["--i" as string]: i }}
              onClick={() => toggle(g.id)}
            >
              <span className="cube" data-tone={g.tone} aria-hidden>
                <Px name={g.icon as PxName} size={18} />
              </span>
              <span className="ob-goal-text">
                <b>{g.label}</b>
                <span>{g.sub}</span>
              </span>
              <span className="ob-check" aria-hidden>
                {on && <Px name="check" size={12} bevel={false} />}
              </span>
            </button>
          );
        })}
      </div>
      <Foot onBack={onBack}>
        <Btn tone="primary" size="lg" onClick={() => onNext(picked)}>
          {picked.length ? "Continue" : "Not sure yet"} <Px name="arrow" size={13} bevel={false} />
        </Btn>
      </Foot>
    </>
  );
}

const PACE_ART: Record<Pace, { icon: PxName; tone: string }> = {
  everything: { icon: "bell", tone: "lilac" },
  people: { icon: "chat", tone: "rose" },
  quiet: { icon: "clock", tone: "sky" },
};

function PaceStep({ pace, onBack, onNext }: { pace: Pace | null; onBack: () => void; onNext: (p: Pace) => void }) {
  const [pick, setPick] = useState<Pace>(pace ?? "everything");
  const apply = () => {
    const s = useSettings.getState();
    const patch = paceSettings(pick);
    s.set({ notif: { ...s.notif, ...patch.notif }, quietHours: patch.quietHours });
    onNext(pick);
  };
  return (
    <>
      <Head
        art={
          <div className="ob-pace-art" data-pace={pick}>
            <span className="as-block" data-tone={PACE_ART[pick].tone}>
              <Px name={PACE_ART[pick].icon} size={28} />
            </span>
            <span className="ob-wave" />
          </div>
        }
        title="How loud should Mercury be?"
      >
        Choose a pace. Mercury never rushes you, and you can fine-tune this in Settings.
      </Head>
      <div className="ob-paces" role="radiogroup" aria-label="Notification pace">
        {PACES.map((x, i) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={pick === x.id}
            className="ob-pace"
            data-tone={PACE_ART[x.id].tone}
            style={{ ["--i" as string]: i }}
            onClick={() => setPick(x.id)}
          >
            <span className="cube sm" data-tone={PACE_ART[x.id].tone} aria-hidden>
              <Px name={PACE_ART[x.id].icon} size={14} bevel={false} />
            </span>
            <span className="ob-goal-text">
              <b>{x.label}</b>
              <span>{x.sub}</span>
            </span>
            <span className="ob-radio" aria-hidden />
          </button>
        ))}
      </div>
      <Foot onBack={onBack}>
        <Btn tone="primary" size="lg" onClick={apply}>
          Continue <Px name="arrow" size={13} bevel={false} />
        </Btn>
      </Foot>
    </>
  );
}

function Agents({
  wantsCode,
  onBack,
  onNext,
  onPlugins,
}: {
  wantsCode: boolean;
  onBack: () => void;
  onNext: () => void;
  onPlugins: () => void;
}) {
  const ai = useAiSettings();
  const [provider, setProvider] = useState<"openrouter" | "gemini">(ai.provider === "gemini" ? "gemini" : "openrouter");
  const [key, setKey] = useState(ai.keys[provider] ?? "");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  const saveKey = () => {
    const k = key.trim();
    if (!k) return onNext();
    ai.set({ provider, keys: { ...ai.keys, [provider]: k } });
    toast.success("Key saved on this device");
    onNext();
  };
  return (
    <>
      <Head
        art={
          <Blocks
            items={[
              { icon: "terminal", tone: "sky" },
              { icon: "spark", tone: "mint" },
              { icon: "key", tone: "peach" },
            ]}
          />
        }
        title={wantsCode ? "Bring your agents along" : "Meet Grace, if you like"}
      >
        {wantsCode
          ? "Mercury can install Cursor, Codex, OpenCode, Antigravity and Claude Code for you, and Grace can help in any chat with your own AI key."
          : "Grace is the assistant inside Mercury. She runs on your own AI key, which stays on this device. Totally optional."}
      </Head>
      <div className="ob-goals">
        {wantsCode && (
          <button type="button" className="ob-goal" data-tone="mint" onClick={onPlugins} style={{ ["--i" as string]: 0 }}>
            <span className="cube" data-tone="mint" aria-hidden>
              <Px name="plug" size={18} />
            </span>
            <span className="ob-goal-text">
              <b>Set up coding agents</b>
              <span>Pick agents and download one setup script. Opens Plugins.</span>
            </span>
            <Px name="arrow" size={14} bevel={false} className="ob-go" />
          </button>
        )}
        <div className="ob-goal ob-keycard" data-open={open || undefined} data-tone="peach" style={{ ["--i" as string]: 1 }}>
          <button type="button" className="ob-keyhead" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <span className="cube" data-tone="peach" aria-hidden>
              <Px name="key" size={18} />
            </span>
            <span className="ob-goal-text">
              <b>Add an AI key</b>
              <span>OpenRouter or Gemini. Stored only in this browser.</span>
            </span>
            <Px name={open ? "up" : "plus"} size={13} bevel={false} className="ob-go" />
          </button>
          {open && (
            <div className="ob-keybody">
              <div className="seg" role="radiogroup" aria-label="Provider">
                {(["openrouter", "gemini"] as const).map((pv) => (
                  <button
                    key={pv}
                    type="button"
                    role="radio"
                    aria-checked={provider === pv}
                    aria-pressed={provider === pv}
                    onClick={() => {
                      setProvider(pv);
                      setKey(ai.keys[pv] ?? "");
                    }}
                  >
                    {pv === "openrouter" ? "OpenRouter" : "Gemini"}
                  </button>
                ))}
              </div>
              <input
                ref={input}
                className="m-input m-mono"
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder={provider === "openrouter" ? "sk-or-…" : "AIza…"}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && saveKey()}
                aria-label={`${provider === "openrouter" ? "OpenRouter" : "Gemini"} API key`}
              />
            </div>
          )}
        </div>
      </div>
      <Foot onBack={onBack}>
        <Btn tone="ghost" onClick={onNext}>
          Maybe later
        </Btn>
        <Btn tone="primary" size="lg" onClick={saveKey}>
          Continue <Px name="arrow" size={13} bevel={false} />
        </Btn>
      </Foot>
    </>
  );
}

function Ready({ goals, onBack, onFinish }: { goals: Goal[]; onBack: () => void; onFinish: () => void }) {
  const nav = useNavigate();
  const mx = useMx();
  const steps = nextSteps(goals);
  const run = (id: string) => {
    onFinish();
    if (id === "plugins") return nav("/ai/plugins?tab=agents");
    if (id === "discover") return nav("/docks");
    nav("/home", { replace: true });
    setTimeout(() => (id === "compose" ? mx.openCompose() : id === "create" ? mx.openCreateDock() : mx.openJoinDock()), 0);
  };
  return (
    <>
      <Head
        art={
          <div className="ob-done">
            {(["peach", "lilac", "mint", "sky", "rose"] as const).map((t, i) => (
              <span key={t} className="ob-done-block" data-tone={t} style={{ ["--i" as string]: i }} />
            ))}
            <span className="ob-done-check">
              <Px name="check" size={22} />
            </span>
          </div>
        }
        title="You're all set"
      >
        Here are a few places to start, picked from what you told us. Or just look around. Take your time.
      </Head>
      <div className="ob-goals">
        {steps.map((s, i) => (
          <button key={s.id} type="button" className="ob-goal" data-tone={s.tone} style={{ ["--i" as string]: i }} onClick={() => run(s.id)}>
            <span className="cube" data-tone={s.tone} aria-hidden>
              <Px name={s.icon as PxName} size={18} />
            </span>
            <span className="ob-goal-text">
              <b>{s.title}</b>
              <span>{s.sub}</span>
            </span>
            <Px name="arrow" size={14} bevel={false} className="ob-go" />
          </button>
        ))}
      </div>
      <Foot onBack={onBack}>
        <Btn
          tone="primary"
          size="lg"
          autoFocus
          onClick={() => {
            onFinish();
            nav("/home", { replace: true });
          }}
        >
          Go to Home <Px name="arrow" size={13} bevel={false} />
        </Btn>
      </Foot>
    </>
  );
}
