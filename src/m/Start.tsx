import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";
import type { Dock, User } from "@shared";
import { api } from "../lib/api";
import { HttpError } from "../lib/httpError";
import { authError } from "../lib/authErrors";
import { useSession } from "../stores/session";
import { useChat } from "../stores/chat";
import { useDocks } from "../stores/docks";
import { toast } from "../stores/toast";
import { Avatar, Btn, Kbd, MOD, useAction, useTitle } from "./kit";
import { useMx } from "./state";
import { onboardingOf, resumeStep, saveOnboarding, STEPS, type StepId } from "./onboarding";


/**
 * /start: one idea per screen. Every step has Back, Skip and Later; nothing advances on its
 * own, and where you are is saved on the server so it follows you to another device.
 */
export function Start() {
  useTitle("Set up");
  const nav = useNavigate();
  const user = useSession((s) => s.user);
  const ob = onboardingOf(user);
  const [step, setStep] = useState<StepId>(() => resumeStep(ob));
  const [saveFailed, setSaveFailed] = useState(false);
  const idx = STEPS.indexOf(step);
  const headRef = useRef<HTMLHeadingElement>(null);

  // Each step change moves focus to its question, so screen readers and keyboards start there.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headRef.current?.focus({ preventScroll: true });
  }, [step]);

  // Save the opening step once so another device resumes here.
  useEffect(() => {
    if (ob.step !== step) void saveOnboarding({ step });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async (patch: Parameters<typeof saveOnboarding>[0]) => {
    const ok = await saveOnboarding(patch);
    setSaveFailed(!ok);
  };

  const go = (to: StepId) => {
    setStep(to);
    void save({ step: to });
  };

  const finish = async (extra?: Parameters<typeof saveOnboarding>[0]) => {
    await save({ ...extra, step: "done", completed_at: new Date().toISOString() });
    nav("/chats", { replace: true });
  };

  const markDone = (id: StepId) => {
    const cur = onboardingOf(useSession.getState().user);
    if (cur.done.includes(id)) return;
    void save({ done: [...cur.done, id], skipped: cur.skipped.filter((s) => s !== id) });
  };

  const next = () => (idx < STEPS.length - 1 ? go(STEPS[idx + 1]) : void finish());

  const skip = () => {
    const cur = onboardingOf(useSession.getState().user);
    const skipped = cur.done.includes(step) || cur.skipped.includes(step) ? cur.skipped : [...cur.skipped, step];
    if (idx < STEPS.length - 1) {
      setStep(STEPS[idx + 1]);
      void save({ skipped, step: STEPS[idx + 1] });
    } else void finish({ skipped });
  };

  const later = () => {
    void save({ step });
    toast.info(`Saved at step ${idx + 1} of ${STEPS.length}. Pick it up from Settings or ${MOD} K.`);
    nav("/chats", { replace: true });
  };

  const done = ob.done.includes(step);
  const props: StepProps = { done, markDone: () => markDone(step), next };

  return (
    <div className="m-page start-page">
      <div className="start-inner">
        <ol className="start-rail" aria-label={`Step ${idx + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <li
              key={s}
              data-state={i === idx ? "now" : ob.done.includes(s) ? "done" : ob.skipped.includes(s) ? "skipped" : "next"}
              aria-current={i === idx ? "step" : undefined}
            >
              <span className="sr-only">
                {LABELS[s]}
                {ob.done.includes(s) ? ", done" : ob.skipped.includes(s) ? ", skipped" : ""}
              </span>
            </li>
          ))}
        </ol>
        <p className="start-count m-mono" aria-hidden="true">
          {String(idx + 1).padStart(2, "0")} / {String(STEPS.length).padStart(2, "0")}
        </p>

        <section className="start-step" key={step} aria-labelledby="start-q">
          <h1 id="start-q" ref={headRef} tabIndex={-1}>
            {QUESTIONS[step]}
          </h1>
          {step === "name" && <NameStep {...props} />}
          {step === "find" && <FindStep {...props} />}
          {step === "dock" && <DockStep {...props} />}
          {step === "keys" && <KeysStep {...props} />}
        </section>

        {saveFailed && (
          <p className="start-save" role="status">
            Couldn't save your progress to the server. It's kept on this device; we'll save it with your next step.
          </p>
        )}

        <nav className="start-foot" aria-label="Setup">
          <Btn
            tone="ghost"
            onClick={() => go(STEPS[idx - 1])}
            disabledReason={idx === 0 ? "This is the first step." : undefined}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            Back
          </Btn>
          <span className="grow" />
          <Btn tone="ghost" onClick={later}>
            Later
          </Btn>
          <Btn tone="ghost" onClick={skip}>
            {idx === STEPS.length - 1 ? "Skip and finish" : "Skip"}
          </Btn>
          <Btn tone={done ? "primary" : "secondary"} onClick={next}>
            {idx === STEPS.length - 1 ? "Open Chats" : "Continue"}
          </Btn>
        </nav>
      </div>
    </div>
  );
}

const LABELS: Record<StepId, string> = {
  name: "Your name",
  find: "First message",
  dock: "Your team",
  keys: "Keyboard",
};

const QUESTIONS: Record<StepId, string> = {
  name: "What should people call you?",
  find: "Who do you want to message first?",
  dock: "Does your team already have a dock?",
  keys: "Mercury runs from the keyboard.",
};

interface StepProps {
  done: boolean;
  markDone: () => void;
  next: () => void;
}

function Lede({ children }: { children: ReactNode }) {
  return <p className="start-lede">{children}</p>;
}

function DoneLine({ children }: { children: ReactNode }) {
  return (
    <p className="start-done" role="status">
      <Check size={15} aria-hidden="true" />
      {children}
    </p>
  );
}

/* ---------- 1. Name ---------- */

function NameStep({ done, markDone, next }: StepProps) {
  const user = useSession((s) => s.user);
  const [name, setName] = useState(user?.display_name ?? "");
  const act = useAction();
  const trimmed = name.trim();
  const changed = trimmed !== (user?.display_name ?? "");
  return (
    <>
      <Lede>
        Shown next to your messages. Your username stays <span className="m-mono m-ink">@{user?.username}</span>.
      </Lede>
      <form
        className="start-line"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!trimmed) return act.fail("Type a name, or skip this step.");
          if (!changed) {
            markDone();
            return next();
          }
          const r = await act.run(() => api("PATCH /v1/me", { body: { display_name: trimmed } }), {
            message: (er) => authError(er),
          });
          if (r) {
            const u = useSession.getState().user;
            if (u) useSession.getState().setUser({ ...u, display_name: r.value.display_name });
            markDone();
          }
        }}
      >
        <label htmlFor="start-name" className="sr-only">
          Display name
        </label>
        <input
          id="start-name"
          className="m-input"
          value={name}
          maxLength={64}
          autoComplete="name"
          onChange={(e) => {
            setName(e.target.value);
            if (act.status === "error") act.reset();
          }}
          aria-invalid={act.status === "error" || undefined}
          aria-describedby={act.error ? "start-name-err" : undefined}
          autoFocus
        />
        <Btn type="submit" tone={done && !changed ? "secondary" : "primary"} {...act.btn}>
          {changed || !done ? "Save" : "Saved"}
        </Btn>
      </form>
      {act.error && (
        <p className="error" id="start-name-err" role="alert">
          {act.error}
        </p>
      )}
      {done && !changed && <DoneLine>People see you as {user?.display_name}.</DoneLine>}
    </>
  );
}

/* The handle is derived from the name here, so a clash shouldn't block a first dock:
   retry with a short suffix (night-shift, night-shift-k3f) before reporting it. */
async function createWithFreeHandle(name: string, handle: string) {
  let h = handle;
  for (let i = 0; ; i++) {
    try {
      return await useDocks.getState().create({ name, handle: h, visibility: "private" });
    } catch (e) {
      if (!(e instanceof HttpError && e.status === 409) || i >= 2) throw e;
      h = `${handle.slice(0, 28)}-${Math.random().toString(36).slice(2, 5)}`;
    }
  }
}

/* ---------- 2. First message ---------- */

type Lookup = { state: "idle" | "checking" | "none" | "self" | "error" } | { state: "found"; user: User };

function FindStep({ done, markDone }: StepProps) {
  const nav = useNavigate();
  const me = useSession((s) => s.user);
  const [q, setQ] = useState("");
  const [look, setLook] = useState<Lookup>({ state: "idle" });
  const [opened, setOpened] = useState<{ id: string; name: string } | null>(null);
  const act = useAction();
  const handle = q.trim().replace(/^@/, "").toLowerCase();

  useEffect(() => {
    if (handle.length < 3) return setLook({ state: "idle" });
    if (handle === me?.username) return setLook({ state: "self" });
    setLook({ state: "checking" });
    let live = true;
    const t = setTimeout(async () => {
      try {
        const u = await api("GET /v1/users/:username", { params: { username: handle } });
        if (live) setLook({ state: "found", user: u });
      } catch (e) {
        if (!live) return;
        setLook({ state: e instanceof HttpError && e.status === 404 ? "none" : "error" });
      }
    }, 280);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [handle, me?.username]);

  const status =
    look.state === "checking"
      ? `Looking for @${handle}`
      : look.state === "none"
        ? `No one is called @${handle} on this server. Check the spelling with them.`
        : look.state === "self"
          ? "That's you. Try someone else's username."
          : look.state === "error"
            ? "Couldn't look that up. Check your connection and try again."
            : "";

  return (
    <>
      <Lede>Type their exact @username. Mercury doesn't search contacts or suggest strangers.</Lede>
      <form
        className="start-line"
        onSubmit={async (e) => {
          e.preventDefault();
          if (look.state !== "found") return act.fail(handle ? status || `Type at least 3 characters.` : "Type a username first.");
          const u = look.user;
          const r = await act.run(() => api("POST /v1/conversations/dm", { body: { user_id: u.id } }), {
            message: (er) => authError(er),
          });
          if (r) {
            useChat.getState().upsertConversation(r.value);
            setOpened({ id: r.value.id, name: u.display_name });
            markDone();
          }
        }}
      >
        <div className="m-input-wrap">
          <span className="input-prefix" aria-hidden="true">
            @
          </span>
          <label htmlFor="start-find" className="sr-only">
            Their username
          </label>
          <input
            id="start-find"
            className="m-input with-prefix"
            value={q}
            onChange={(e) => {
              setQ(e.target.value.replace(/\s/g, ""));
              if (act.status === "error") act.reset();
            }}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            maxLength={25}
            aria-describedby="start-find-status"
            autoFocus
          />
        </div>
        <Btn type="submit" tone="primary" {...act.btn}>
          {look.state === "found" ? `Message @${look.user.username}` : "Message"}
        </Btn>
      </form>
      <div id="start-find-status" aria-live="polite" className="start-status">
        {look.state === "found" ? (
          <div className="start-person">
            <Avatar user={look.user} size={28} />
            <span className="row-main">
              <b>{look.user.display_name}</b>
              <span className="m-mono">@{look.user.username}</span>
            </span>
          </div>
        ) : (
          status && <p className={look.state === "checking" ? "start-lede" : "error"}>{status}</p>
        )}
      </div>
      {act.error && look.state === "found" && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
      {opened ? (
        <DoneLine>
          Your chat with {opened.name} is ready.{" "}
          <button type="button" className="m-link" onClick={() => nav(`/chats/${opened.id}`)}>
            Open it now
          </button>
        </DoneLine>
      ) : (
        done && <DoneLine>You've opened your first chat. Continue when you're ready.</DoneLine>
      )}
    </>
  );
}

/* ---------- 3. Team dock ---------- */

function DockStep({ done, markDone }: StepProps) {
  const [mode, setMode] = useState<"join" | "create">("join");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [joined, setJoined] = useState<Dock | null>(null);
  const act = useAction();
  const parsed = (() => {
    const m = code.match(/[?&]join=([^&\s]+)/);
    return (m ? decodeURIComponent(m[1]) : code).trim();
  })();
  const handle = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);

  return (
    <>
      <Lede>
        {mode === "join"
          ? "Paste the invite link someone sent you. Docks hold your team's channels."
          : "Name it after your team or project. It's private until you invite people."}
      </Lede>
      <form
        className="start-line"
        onSubmit={async (e) => {
          e.preventDefault();
          if (mode === "join") {
            if (!parsed) return act.fail("Paste an invite link or code first.");
            const r = await act.run(() => useDocks.getState().joinByCode(parsed), { message: (er) => authError(er) });
            if (r) {
              setJoined(r.value);
              markDone();
            }
          } else {
            if (!name.trim() || !handle) return act.fail("Give the dock a name with at least one letter or number.");
            const r = await act.run(
              () => createWithFreeHandle(name.trim(), handle),
              { message: (er) => authError(er) },
            );
            if (r) {
              setJoined(r.value);
              markDone();
            }
          }
        }}
      >
        <label htmlFor="start-dock" className="sr-only">
          {mode === "join" ? "Invite link or code" : "Dock name"}
        </label>
        <input
          id="start-dock"
          key={mode}
          className={`m-input ${mode === "join" ? "m-mono" : ""}`}
          value={mode === "join" ? code : name}
          onChange={(e) => {
            (mode === "join" ? setCode : setName)(e.target.value);
            if (act.status === "error") act.reset();
          }}
          maxLength={mode === "join" ? 200 : 48}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={act.error ? "start-dock-err" : undefined}
          autoFocus
        />
        <Btn type="submit" tone="primary" {...act.btn}>
          {mode === "join" ? "Join" : "Create dock"}
        </Btn>
      </form>
      {act.error && (
        <p className="error" id="start-dock-err" role="alert">
          {act.error}
        </p>
      )}
      {joined ? (
        <DoneLine>
          {mode === "join" ? `You're in ${joined.name}.` : `${joined.name} is ready. Invite people from its menu.`}
        </DoneLine>
      ) : done ? (
        <DoneLine>You're in a dock. Continue when you're ready.</DoneLine>
      ) : (
        <button
          type="button"
          className="m-link start-switch"
          onClick={() => {
            setMode(mode === "join" ? "create" : "join");
            act.reset();
          }}
        >
          {mode === "join" ? "No invite? Start a dock instead" : "Have an invite? Join instead"}
        </button>
      )}
    </>
  );
}

/* ---------- 4. Keys ---------- */

const KEYS: [string[], string][] = [
  [[MOD, "K"], "Jump to any chat, dock, page or action"],
  [["N"], "Start a conversation"],
  [["G", "C"], "Go to Chats. G then D for Docks, A for Activity"],
  [["↑"], "Edit your last message"],
];

function KeysStep({ done, markDone }: StepProps) {
  const palette = useMx((s) => s.palette);
  // Opening the command menu here is the whole lesson; the step counts once you've tried it.
  useEffect(() => {
    if (palette && !done) markDone();
  }, [palette, done, markDone]);
  return (
    <>
      <Lede>Everything has a key. One of them gets you anywhere.</Lede>
      <dl className="start-keys">
        {KEYS.map(([keys, what]) => (
          <div key={what}>
            <dt>
              {keys.map((k, i) => (
                <Kbd key={i}>{k}</Kbd>
              ))}
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      {done ? (
        <DoneLine>That's the one to remember. Press Esc to close it.</DoneLine>
      ) : (
        <p className="start-try">
          Try it now: press <Kbd>{MOD}</Kbd>
          <Kbd>K</Kbd>
        </p>
      )}
    </>
  );
}
