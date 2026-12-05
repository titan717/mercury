import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
} from "lucide-react";
import { isReservedUsername, PASSWORD_MAX, USERNAME_PATTERN, type AuthResult, type UsernameCheck } from "@shared";
import { api } from "../lib/api";
import { authError } from "../lib/authErrors";
import { HttpError } from "../lib/httpError";
import { useSession } from "../stores/session";
import { useServer } from "../stores/server";
import { API_URL, USE_MOCKS } from "../config";
import { demoOutbox } from "../api/mock/router";
import { Btn, Ib, Mark, useAction, useTitle } from "./kit";
import { enterDemo } from "./demo";

const USERNAME_RE = new RegExp(USERNAME_PATTERN);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** What the person typed on /signup, kept in memory (never storage) so "Change email" can return. */
const draft = { username: "", email: "", password: "" };

/* ---------- Frame ---------- */

export function AuthFrame({
  children,
  top,
}: {
  children: ReactNode;
  top?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  // Focus management: the first field marked data-autofocus, else the page title.
  useEffect(() => {
    const el =
      ref.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      ref.current?.querySelector<HTMLElement>("h1");
    el?.focus({ preventScroll: true });
  }, [pathname]);
  let host = API_URL;
  try {
    host = new URL(API_URL).host;
  } catch {
    /* keep as typed */
  }
  return (
    <div className="mx m-auth">
      <main className="auth-frame">
        <div className="m-auth-top">
          <Link to="/hello" className="brand" aria-label="Mercury, start page">
            <Mark size={20} />
            Mercury
          </Link>
          {top}
        </div>
        <div className="m-auth-card" ref={ref}>
          {children}
        </div>
        <footer className="auth-foot">
          <span>
            {USE_MOCKS ? (
              "Demo sandbox. Sample data, resets when you leave."
            ) : (
              <>
                Server <span className="m-mono">{host}</span>
              </>
            )}
          </span>
          <a href={`${import.meta.env.BASE_URL}welcome/`}>About Mercury</a>
        </footer>
      </main>
    </div>
  );
}

function Title({ children }: { children: ReactNode }) {
  return <h1 tabIndex={-1}>{children}</h1>;
}

function ErrorLine({ id, children }: { id?: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="error" role="alert" id={id}>
      {children}
    </div>
  );
}

/* ---------- Fields ---------- */

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: ReactNode;
  hintTone?: "ok" | "bad";
  error?: string | null;
  prefix?: string;
  end?: ReactNode;
  autoFocusMe?: boolean;
  /** The shared Mercury bar: same box as the landing hero and /hello, so the hand-off morphs. */
  bar?: boolean;
};

const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, hint, hintTone, error, prefix, end, autoFocusMe, bar, className = "", ...input },
  ref,
) {
  const id = useId();
  const hintId = `${id}-hint`;
  const msg = error ?? hint;
  return (
    <div className="m-field">
      <label htmlFor={id}>{label}</label>
      <div className={`m-input-wrap ${bar ? "is-bar" : ""}`}>
        {prefix && (
          <span className="input-prefix" aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          ref={ref}
          id={id}
          className={`m-input ${prefix ? "with-prefix" : ""} ${end ? "with-end" : ""} ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={msg ? hintId : undefined}
          data-autofocus={autoFocusMe || undefined}
          {...input}
        />
        {end && <span className="input-end">{end}</span>}
      </div>
      {msg && (
        <span
          className="hint"
          id={hintId}
          data-tone={error ? "bad" : hintTone}
          aria-live="polite"
        >
          {msg}
        </span>
      )}
    </div>
  );
});

const PasswordField = forwardRef<
  HTMLInputElement,
  Omit<FieldProps, "type" | "end"> & { autoComplete: string }
>(function PasswordField(props, ref) {
  const [show, setShow] = useState(false);
  return (
    <Field
      ref={ref}
      {...props}
      type={show ? "text" : "password"}
      spellCheck={false}
      autoCapitalize="none"
      end={
        <Ib
          label={show ? "Hide password" : "Show password"}
          pressed={show}
          onClick={() => setShow((v) => !v)}
        >
          {show ? <EyeOff /> : <Eye />}
        </Ib>
      }
    />
  );
});

function useAfterAuth() {
  const nav = useNavigate();
  const loc = useLocation();
  return (fallback = "/chats") => {
    const from = (loc.state as { from?: string } | null)?.from;
    nav(
      from && !/^\/(hello|login|signup|start|verify|reset|forgot)/.test(from)
        ? from
        : fallback,
      { replace: true },
    );
  };
}

/* ---------- /hello ---------- */

function ServerNote() {
  const { status, check } = useServer();
  useEffect(() => {
    if (!USE_MOCKS && useServer.getState().status === "unknown") void check();
  }, [check]);
  if (USE_MOCKS || status !== "down") return null;
  return (
    <div className="m-note" role="status">
      <p>
        Can't reach the Mercury server right now. Accounts need it; the demo
        doesn't.
      </p>
      <Btn tone="ghost" onClick={() => void check()}>
        Try again
      </Btn>
    </div>
  );
}

/** Run a route change inside a view transition so the Mercury bar morphs; plain navigation otherwise. */
function withViewTransition(go: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduced) return go();
  doc.startViewTransition(() => flushSync(go));
}

/** Landing hand-off: lowercase, no leading @, only username characters, at most 24. */
export function normalizeUsername(v: string) {
  return v
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[\s-]/g, "_")
    .replace(/[^a-z0-9._]/g, "")
    .slice(0, 24);
}

export function Hello() {
  useTitle("");
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [u, setU] = useState(() => normalizeUsername(params.get("u") ?? draft.username));
  const avail = useUsernameCheck(u);
  const [shake, setShake] = useState(0);
  const status: Record<Avail, [string, "ok" | "bad" | undefined]> = {
    idle: ["Pick the name people will find you by. You can sign up with it next.", undefined],
    checking: [`Checking @${u}`, undefined],
    ok: [`@${u} is free. Press Enter to claim it.`, "ok"],
    taken: [`@${u} is taken. Try another, or sign in if it's yours.`, "bad"],
    reserved: [`@${u} is reserved. Try another.`, "bad"],
    invalid: [
      u.length < 3 ? "Use at least 3 characters." : "Use a to z, 0 to 9, dots and _, starting and ending with a letter or number.",
      "bad",
    ],
    unknown: ["Couldn't check right now. We'll check when you sign up.", undefined],
  };
  const blocked = avail === "taken" || avail === "reserved" || (avail === "invalid" && u.length > 0);
  return (
    <AuthFrame
      top={
        <span className="auth-alt">
          Have an account? <Link to="/login">Sign in</Link>
        </span>
      }
    >
      <Title>Talk to your people, your team and your agents.</Title>
      <p className="lede">
        Direct messages, team docks and coding agents in one quiet,
        keyboard-first app.
      </p>
      <ServerNote />
      <form
        className="start-bar-wrap"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (blocked) {
            setShake((k) => k + 1);
            return;
          }
          draft.username = u;
          const to = u ? `/signup?u=${encodeURIComponent(u)}` : "/signup";
          withViewTransition(() => nav(to));
        }}
      >
        <div className="start-bar" data-shake={shake ? shake % 2 : undefined}>
          <span className="start-bar-at" aria-hidden="true">
            @
          </span>
          <label htmlFor="hello-u" className="sr-only">
            Choose a username
          </label>
          <input
            id="hello-u"
            value={u}
            onChange={(e) => setU(normalizeUsername(e.target.value))}
            placeholder="Choose a username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={24}
            aria-invalid={blocked || undefined}
            aria-describedby="hello-u-status"
            data-autofocus
          />
          <button type="submit" className="start-bar-go">
            Create account
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
        <p className="start-bar-status m-mono" id="hello-u-status" data-tone={status[avail][1]} aria-live="polite">
          {status[avail][0]}
        </p>
      </form>
      <div className="hello-demo">
        <div>
          <b>Not ready for an account?</b>
          <span id="demo-sub">
            Open a sandbox with sample chats, docks and agents. Nothing leaves
            your browser and it resets when you leave.
          </span>
        </div>
        <Btn onClick={() => enterDemo()} aria-describedby="demo-sub">
          Try the demo
        </Btn>
      </div>
    </AuthFrame>
  );
}

/* ---------- /login ---------- */

export function SignIn() {
  useTitle("Sign in");
  const after = useAfterAuth();
  const expired = !!(useLocation().state as { expired?: boolean } | null)?.expired;
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErr, setFieldErr] = useState<{ id?: string; pw?: string }>({});
  const act = useAction();
  const idRef = useRef<HTMLInputElement>(null);
  const pwRef = useRef<HTMLInputElement>(null);

  const submit = async () => {
    const ident = identifier.trim().replace(/^@/, "");
    const errs = {
      id: ident ? undefined : "Enter your username or email.",
      pw: password ? undefined : "Enter your password.",
    };
    setFieldErr(errs);
    if (errs.id || errs.pw) {
      act.fail(errs.id ?? errs.pw ?? "");
      (errs.id ? idRef : pwRef).current?.focus();
      return;
    }
    const r = await act.run(
      () =>
        api("POST /v1/auth/login", {
          body: { identifier: ident.toLowerCase(), password },
        }),
      { message: (e) => authError(e, "login"), success: false },
    );
    if (r) {
      useSession.getState().setAuth(r.value);
      after();
    } else pwRef.current?.select();
  };

  return (
    <AuthFrame
      top={
        <span className="auth-alt">
          New here? <Link to="/signup">Create account</Link>
        </span>
      }
    >
      <Title>Sign in</Title>
      {expired && (
        <p className="lede" role="status">
          Your session ended. Sign in again to pick up where you left off.
        </p>
      )}
      <form
        className="form-grid"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Field
          ref={idRef}
          label="Username or email"
          bar
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={fieldErr.id}
          autoFocusMe
        />
        <div className="field-stack">
          <PasswordField
            ref={pwRef}
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErr.pw}
          />
          <Link to="/forgot" className="field-link">
            Forgot your password?
          </Link>
        </div>
        {!fieldErr.id && !fieldErr.pw && <ErrorLine>{act.error}</ErrorLine>}
        <Btn type="submit" tone="primary" size="lg" block {...act.btn}>
          Sign in
        </Btn>
      </form>
    </AuthFrame>
  );
}

/* ---------- /signup ---------- */

type Avail = "idle" | "checking" | "ok" | "taken" | "reserved" | "invalid" | "unknown";

function useUsernameCheck(u: string): Avail {
  const [avail, setAvail] = useState<Avail>("idle");
  const seq = useRef(0);
  useEffect(() => {
    const n = ++seq.current;
    if (!u) {
      setAvail("idle");
      return;
    }
    if (!USERNAME_RE.test(u)) {
      setAvail("invalid");
      return;
    }
    if (isReservedUsername(u)) {
      setAvail("reserved");
      return;
    }
    setAvail("checking");
    const t = setTimeout(() => {
      api("GET /v1/auth/username/:name", { params: { name: u } })
        .then((r: UsernameCheck) => {
          if (n !== seq.current) return;
          setAvail(r.available ? "ok" : (r.reason ?? "taken"));
        })
        .catch(() => n === seq.current && setAvail("unknown"));
    }, 250);
    return () => clearTimeout(t);
  }, [u]);
  return avail;
}

export function SignUp() {
  useTitle("Create account");
  const nav = useNavigate();
  const [params] = useSearchParams();
  const fromHello = normalizeUsername(params.get("u") ?? "");
  const [username, setUsername] = useState(fromHello || draft.username);
  const [email, setEmail] = useState(draft.email);
  const [password, setPassword] = useState(draft.password);
  const [errs, setErrs] = useState<{ u?: string; e?: string; p?: string }>({});
  const act = useAction();
  const avail = useUsernameCheck(username);
  const refs = {
    u: useRef<HTMLInputElement>(null),
    e: useRef<HTMLInputElement>(null),
    p: useRef<HTMLInputElement>(null),
  };

  const uHint: Record<Avail, [string, "ok" | "bad" | undefined]> = {
    idle: ["3 to 24 characters: a to z, 0 to 9, dots and _. People find you by it.", undefined],
    checking: [`Checking @${username}`, undefined],
    ok: [`@${username} is available`, "ok"],
    taken: [`@${username} is taken. Try another.`, "bad"],
    reserved: [`@${username} is reserved. Try another.`, "bad"],
    invalid: [
      username.length < 3
        ? "Use at least 3 characters."
        : /^[._]|[._]$/.test(username)
          ? "Start and end with a letter or number."
          : /\.\./.test(username)
            ? "Use one dot at a time."
            : "Use a to z, 0 to 9, dots and _.",
      "bad",
    ],
    unknown: ["Couldn't check right now. We'll check when you continue.", undefined],
  };

  const submit = async () => {
    const e2 = email.trim().toLowerCase();
    const next = {
      u: !username
        ? "Choose a username."
        : avail === "invalid" || avail === "taken" || avail === "reserved"
          ? uHint[avail][0]
          : undefined,
      e: !e2 ? "Enter your email." : EMAIL_RE.test(e2) ? undefined : "That email doesn't look right. Check it and try again.",
      p:
        password.length > PASSWORD_MAX
          ? `Use ${PASSWORD_MAX} characters or fewer.`
          : password.length >= 8
            ? undefined
            : password
              ? `Use at least 8 characters. ${8 - password.length} more.`
              : "Choose a password.",
    };
    setErrs(next);
    const first = (["u", "e", "p"] as const).find((k) => next[k]);
    if (first) {
      act.fail(next[first]!);
      refs[first].current?.focus();
      return;
    }
    draft.username = username;
    draft.email = e2;
    draft.password = password;
    const r = await act.run(
      () => api("POST /v1/auth/signup", { body: { username, email: e2, password } }),
      { message: (e) => authError(e), success: false },
    );
    if (r) {
      draft.password = "";
      nav("/verify", { state: { sent: e2, from: "signup" } });
    }
  };

  // A server-side username error belongs on the username field.
  const serverU =
    act.status === "error" && !errs.u && /username/i.test(act.error ?? "")
      ? act.error
      : null;

  return (
    <AuthFrame
      top={
        <span className="auth-alt">
          Have an account? <Link to="/login">Sign in</Link>
        </span>
      }
    >
      <Title>Create your account</Title>
      <form
        className="form-grid"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Field
          ref={refs.u}
          label="Username"
          prefix="@"
          bar
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={24}
          value={username}
          onChange={(e) => {
            setErrs((x) => ({ ...x, u: undefined }));
            if (act.status === "error") act.reset();
            setUsername(e.target.value.toLowerCase().replace(/^@/, "").replace(/[\s-]/g, "_"));
          }}
          hint={uHint[avail][0]}
          hintTone={uHint[avail][1]}
          error={errs.u ?? serverU}
          end={
            avail === "ok" ? (
              <Check size={15} className="ok-mark" aria-hidden="true" />
            ) : undefined
          }
          autoFocusMe={!fromHello}
        />
        <Field
          ref={refs.e}
          autoFocusMe={!!fromHello}
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => {
            setErrs((x) => ({ ...x, e: undefined }));
            if (act.status === "error") act.reset();
            setEmail(e.target.value);
          }}
          hint="We send one link to confirm it. Used for sign-in and resets, never shown to people."
          error={errs.e}
        />
        <PasswordField
          ref={refs.p}
          label="Password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => {
            setErrs((x) => ({ ...x, p: undefined }));
            if (act.status === "error") act.reset();
            setPassword(e.target.value);
          }}
          hint={
            password.length >= 8
              ? "Long enough."
              : `At least 8 characters${password ? `, ${8 - password.length} more` : ""}.`
          }
          hintTone={password.length >= 8 ? "ok" : undefined}
          error={errs.p}
        />
        {!errs.u && !errs.e && !errs.p && !serverU && (
          <ErrorLine>{act.error}</ErrorLine>
        )}
        <Btn type="submit" tone="primary" size="lg" block {...act.btn}>
          Create account
        </Btn>
        <p className="auth-fine">
          Messages are stored on the Mercury server and are not end-to-end
          encrypted.
        </p>
      </form>
    </AuthFrame>
  );
}

/* ---------- Check your inbox (after signup, forgot, resend) ---------- */

function DemoInbox({ kind }: { kind: "verify" | "reset" }) {
  if (!USE_MOCKS) return null;
  const box = demoOutbox();
  if (!box || box.kind !== kind) return null;
  const to = kind === "verify" ? `/verify?token=${box.token}` : `/reset?token=${box.token}`;
  return (
    <p className="auth-fine">
      Demo sandbox, so no email leaves this tab.{" "}
      <Link to={to}>Open the link</Link>
    </p>
  );
}

function Inbox({
  email,
  kind,
  onChange,
  resend,
}: {
  email: string;
  kind: "verify" | "reset";
  onChange: () => void;
  resend: () => Promise<unknown>;
}) {
  const act = useAction();
  const [sent, setSent] = useState(0);
  return (
    <>
      <Title>Check your inbox</Title>
      <p className="lede">
        {kind === "verify" ? (
          <>
            We sent a link to <b className="m-ink">{email}</b>. Open it to
            finish creating your account. It works once and expires in 24 hours.
          </>
        ) : (
          <>
            If an account uses <b className="m-ink">{email}</b>, a reset link is
            on its way. It works once.
          </>
        )}
      </p>
      <p className="auth-fine">
        Nothing after a few minutes? Check spam, or send it again.
      </p>
      <div className="auth-actions">
        <Btn
          size="lg"
          block
          {...act.btn}
          onClick={async () => {
            const ok = await act.run(resend, { message: (e) => authError(e) });
            if (ok) setSent((n) => n + 1);
          }}
        >
          Send it again
        </Btn>
        <Btn tone="ghost" size="lg" block onClick={onChange}>
          Use a different email
        </Btn>
      </div>
      <div role="status" aria-live="polite" className="auth-fine">
        {sent > 0 && act.status !== "error" ? `Sent another link to ${email}.` : ""}
      </div>
      <ErrorLine>{act.error}</ErrorLine>
      <DemoInbox kind={kind} />
    </>
  );
}

/* ---------- /verify ---------- */

/** One consume per token, even when React StrictMode runs the effect twice. */
const consuming = new Map<string, Promise<AuthResult>>();

export function Verify() {
  useTitle("Confirm your email");
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const loc = useLocation();
  const nav = useNavigate();
  const signedIn = useSession((s) => !!s.token);
  const me = useSession((s) => s.user);
  const sentTo = (loc.state as { sent?: string } | null)?.sent ?? "";
  const [state, setState] = useState<"working" | "error" | "form" | "inbox">(
    token ? "working" : sentTo ? "inbox" : "form",
  );
  const [msg, setMsg] = useState("");
  const [email, setEmail] = useState(sentTo || me?.email || "");
  const act = useAction();

  useEffect(() => {
    if (!token) return;
    let p = consuming.get(token);
    if (!p) {
      p = api("POST /v1/auth/verify", { body: { token } });
      consuming.set(token, p);
    }
    let live = true;
    p.then((r) => {
      if (!live) return;
      useSession.getState().setAuth(r);
      nav("/start", { replace: true });
    }).catch((e) => {
      if (!live) return;
      setMsg(
        e instanceof HttpError && (e.code === "invalid_token" || e.code === "token_expired" || e.status === 400 || e.status === 404)
          ? "This link was already used or has expired. Send yourself a new one."
          : authError(e),
      );
      setState("error");
    });
    return () => {
      live = false;
    };
  }, [token, nav]);

  const resend = (to: string) =>
    api("POST /v1/auth/verify/resend", { body: signedIn ? {} : { email: to } });

  if (state === "working")
    return (
      <AuthFrame>
        <Title>Confirming your email</Title>
        <p className="lede" role="status">
          <span className="m-spin inline" aria-hidden="true" /> Checking your
          link. This takes a moment.
        </p>
      </AuthFrame>
    );

  if (state === "inbox")
    return (
      <AuthFrame
        top={
          <span className="auth-alt">
            Already confirmed? <Link to="/login">Sign in</Link>
          </span>
        }
      >
        <Inbox
          kind="verify"
          email={email}
          resend={() => resend(email)}
          onChange={() => nav("/signup")}
        />
      </AuthFrame>
    );

  return (
    <AuthFrame
      top={
        <Link to={signedIn ? "/chats" : "/login"} className="auth-alt">
          {signedIn ? "Back to Mercury" : "Sign in"}
        </Link>
      }
    >
      <Title>{state === "error" ? "That link didn't work" : "Confirm your email"}</Title>
      <p className="lede">
        {state === "error"
          ? msg
          : "Enter the email you signed up with and we'll send a new link."}
      </p>
      <form
        className="form-grid"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const to = email.trim().toLowerCase();
          if (!signedIn && !EMAIL_RE.test(to))
            return act.fail("Enter the email you signed up with.");
          const ok = await act.run(() => resend(to), {
            message: (er) => authError(er),
            success: false,
          });
          if (ok) {
            setEmail(to);
            setState("inbox");
          }
        }}
      >
        {!signedIn && (
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocusMe
          />
        )}
        <ErrorLine>{act.error}</ErrorLine>
        <Btn type="submit" tone="primary" size="lg" block {...act.btn}>
          Send a new link
        </Btn>
      </form>
    </AuthFrame>
  );
}

/* ---------- /forgot ---------- */

export function Forgot() {
  useTitle("Reset your password");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const act = useAction();
  const send = (to: string) =>
    api("POST /v1/auth/password/forgot", { body: { email: to } });
  return (
    <AuthFrame
      top={
        <Link to="/login" className="auth-alt">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <Inbox
          kind="reset"
          email={email}
          resend={() => send(email)}
          onChange={() => {
            act.reset();
            setSent(false);
          }}
        />
      ) : (
        <>
          <Title>Reset your password</Title>
          <p className="lede">
            Enter the email on your account. We'll send a link to choose a new
            password.
          </p>
          <form
            className="form-grid"
            noValidate
            onSubmit={async (e) => {
              e.preventDefault();
              const to = email.trim().toLowerCase();
              if (!EMAIL_RE.test(to))
                return act.fail("Enter the email on your account.");
              const ok = await act.run(() => send(to), {
                message: (er) => authError(er),
                success: false,
              });
              if (ok) {
                setEmail(to);
                setSent(true);
              }
            }}
          >
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={act.status === "error" ? act.error : null}
              autoFocusMe
            />
            <Btn type="submit" tone="primary" size="lg" block {...act.btn}>
              Send reset link
            </Btn>
          </form>
        </>
      )}
    </AuthFrame>
  );
}

/* ---------- /reset ---------- */

export function Reset() {
  useTitle("Choose a new password");
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const nav = useNavigate();
  const [pw, setPw] = useState("");
  const [done, setDone] = useState(false);
  const act = useAction();

  if (!token)
    return (
      <AuthFrame>
        <Title>This link is incomplete</Title>
        <p className="lede">
          The reset link is missing its code. Open it again from the email, or
          request a new one.
        </p>
        <Btn tone="primary" size="lg" block onClick={() => nav("/forgot")} data-autofocus>
          Request a new link
        </Btn>
      </AuthFrame>
    );

  if (done)
    return (
      <AuthFrame>
        <Title>Password changed</Title>
        <p className="lede">
          You're signed out on every device, including this one. Sign in with
          your new password.
        </p>
        <Btn
          tone="primary"
          size="lg"
          block
          onClick={() => nav("/login", { replace: true })}
          data-autofocus
        >
          Sign in
        </Btn>
      </AuthFrame>
    );

  return (
    <AuthFrame>
      <Title>Choose a new password</Title>
      <form
        className="form-grid"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (pw.length < 8)
            return act.fail(
              pw ? `Use at least 8 characters. ${8 - pw.length} more.` : "Choose a new password.",
            );
          const ok = await act.run(
            () => api("POST /v1/auth/password/reset", { body: { token, password: pw } }),
            { message: (er) => authError(er), success: false },
          );
          if (ok) {
            useSession.getState().clear();
            setDone(true);
          }
        }}
      >
        <PasswordField
          label="New password"
          autoComplete="new-password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          hint="At least 8 characters. Signing in again is needed on every device."
          autoFocusMe
        />
        <ErrorLine>{act.error}</ErrorLine>
        {act.error && /link/i.test(act.error) && (
          <Link to="/forgot" className="field-link">
            Request a new link
          </Link>
        )}
        <Btn type="submit" tone="primary" size="lg" block {...act.btn}>
          Set password
        </Btn>
      </form>
    </AuthFrame>
  );
}

/* ---------- 404 ---------- */

export function NotFound() {
  useTitle("Not found");
  const nav = useNavigate();
  const { pathname } = useLocation();
  const token = useSession((s) => s.token);
  return (
    <AuthFrame>
      <p className="m-mono nf-code" aria-hidden="true">
        404
      </p>
      <Title>Nothing lives at this address.</Title>
      <p className="lede">
        <span className="m-mono m-ink">{pathname}</span> isn't a page in Mercury. The link may be old or mistyped.
      </p>
      <div className="auth-actions">
        <Btn tone="primary" size="lg" block onClick={() => nav(token ? "/chats" : "/hello", { replace: true })} data-autofocus>
          {token ? "Go to Chats" : "Go to the start page"}
        </Btn>
      </div>
    </AuthFrame>
  );
}
