import { forwardRef, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { api, apiRaw } from "../lib/api";
import { authError } from "../lib/authErrors";
import { isMissingRoute, useIsMissing } from "../lib/missing";
import { useSession } from "../stores/session";
import { USE_MOCKS } from "../config";
import { Btn, Mark, useTitle } from "./kit";
import { useMx } from "./state";
import { Px } from "./px";

const USERNAME_RE = /^[a-z0-9_]{3,24}$/;

export function AuthFrame({
  children,
  top,
}: {
  children: ReactNode;
  top?: ReactNode;
}) {
  const scene = useRef<HTMLDivElement>(null);
  // Gentle parallax: the scene leans a few pixels toward the pointer. No re-renders.
  const lean = (e: React.PointerEvent) => {
    const el = scene.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    el.style.setProperty("--py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };
  return (
    <div className="mx m-auth" onPointerMove={lean}>
      <main className="auth-frame">
        <div className="m-auth-top">
          <Link to="/hello" className="brand" style={{ flex: "none" }} aria-label="Mercury home">
            <Mark size={20} />
            Mercury
          </Link>
          {top}
        </div>
        <div className="auth-stage">
          <div className="auth-mini" aria-hidden>
            <span className="as-block" data-tone="peach" style={{ ["--d" as string]: "-1.8s" }}>
              <Px name="people" size={18} />
            </span>
            <span className="as-block" data-tone="lilac" style={{ ["--d" as string]: "0s" }}>
              <Px name="chat" size={18} />
            </span>
            <span className="as-block" data-tone="mint" style={{ ["--d" as string]: "-3.4s" }}>
              <Px name="code" size={18} />
            </span>
          </div>
          <div className="m-auth-card">{children}</div>
          <AuthScene ref={scene} />
        </div>
        <footer className="auth-foot">
          <span>{USE_MOCKS ? "Demo server · data stays in this tab" : "Messages are stored on your Mercury server"}</span>
          <span>
            <a href={`${import.meta.env.BASE_URL}welcome/`}>About Mercury</a>
          </span>
        </footer>
      </main>
    </div>
  );
}

const BUBBLES = [
  { who: "Maya", tone: "rose", text: "Morning. New palette is in #design." },
  { who: "Agent", tone: "mint", text: "Tests pass. Want me to open the PR?" },
  { who: "Noah", tone: "sky", text: "No rush, look whenever you're ready." },
] as const;

/** Right-hand scene: three voxel blocks for people, docks and agents with a soft conversation floating above. */
const AuthScene = forwardRef<HTMLDivElement>(function AuthScene(_, ref) {
  return (
    <div className="auth-scene" ref={ref} aria-hidden>
      <div className="as-glow" />
      <div className="as-bubbles">
        {BUBBLES.map((b, i) => (
          <div key={b.who} className="as-bubble" data-tone={b.tone} style={{ ["--i" as string]: i }}>
            <span className="as-who">{b.who.charAt(0)}</span>
            <span>
              <b>{b.who}</b>
              {b.text}
            </span>
          </div>
        ))}
        <div className="as-typing" style={{ ["--i" as string]: 3 }}>
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="as-island">
        <span className="as-block" data-tone="lilac" style={{ ["--d" as string]: "0s", ["--z" as string]: 1 }}>
          <Px name="chat" size={30} />
        </span>
        <span className="as-block" data-tone="peach" style={{ ["--d" as string]: "-1.8s", ["--z" as string]: 0.6 }}>
          <Px name="people" size={30} />
        </span>
        <span className="as-block" data-tone="mint" style={{ ["--d" as string]: "-3.4s", ["--z" as string]: 1.4 }}>
          <Px name="code" size={30} />
        </span>
        <span className="as-chip" data-tone="sky" style={{ ["--d" as string]: "-0.6s" }} />
        <span className="as-chip" data-tone="rose" style={{ ["--d" as string]: "-2.2s" }} />
        <span className="as-shadow" />
      </div>
      <p className="as-caption">Your people, your docks and your agents. Take it at your own pace.</p>
    </div>
  );
});

function useAfterAuth() {
  const nav = useNavigate();
  const loc = useLocation();
  return (fallback = "/chats") => {
    const from = (loc.state as { from?: string } | null)?.from;
    nav(from && !/^\/(hello|login|signup|start)/.test(from) ? from : fallback, {
      replace: true,
    });
  };
}

/* ---------- /hello ---------- */

export function Hello() {
  useTitle("Mercury");
  const nav = useNavigate();
  const after = useAfterAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const demo = async () => {
    setBusy(true);
    setErr(null);
    try {
      const s = await api("POST /v1/auth/login", {
        body: { username: "ava", password: "secrets123" },
      });
      useSession.getState().setSession(s);
      after();
    } catch (e) {
      setErr(authError(e, "login"));
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <div>
        <h1>Talk to your people, your team and your agents.</h1>
      </div>
      <p className="lede">
        Direct messages, team docks and coding agents in one quiet,
        keyboard-first app.
      </p>
      <div style={{ display: "grid", gap: 8, marginTop: 4 }}>
        <Btn tone="primary" size="lg" block onClick={() => nav("/signup")}>
          Create account
        </Btn>
        <Btn size="lg" block onClick={() => nav("/login")}>
          Sign in
        </Btn>
      </div>
      {USE_MOCKS && (
        <>
          <div className="divider">or</div>
          <button
            type="button"
            className="start-opt"
            onClick={() => void demo()}
            disabled={busy}
          >
            <span className="cube sm" data-tone="mint"><Px name="play" size={14} bevel={false} /></span>
            <span className="row-main">
              <b>{busy ? "Opening the demo" : "Try the demo"}</b>
              <span>
                Sign in as Ava with sample chats and docks. Nothing is saved.
              </span>
            </span>
            <Px name="arrow" size={14} bevel={false} className="m-chev" />
          </button>
        </>
      )}
      {err && (
        <div className="error" role="alert">
          {err}
        </div>
      )}
    </AuthFrame>
  );
}

/* ---------- /login ---------- */

export function SignIn() {
  useTitle("Sign in · Mercury");
  const after = useAfterAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const noForgot = useIsMissing("POST /v1/auth/forgot-password");

  return (
    <AuthFrame
      top={
        <span className="auth-alt">
          New here? <Link to="/signup">Create account</Link>
        </span>
      }
    >
      <h1>Sign in</h1>
      <form
        className="form-grid"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const raw = username.trim();
          const isEmail = raw.includes("@") && !raw.startsWith("@");
          const u = isEmail ? raw.toLowerCase() : raw.replace(/^@/, "").toLowerCase();
          if (!u) return setErr("Enter your username or email.");
          if (!password) return setErr("Enter your password.");
          setBusy(true);
          setErr(null);
          try {
            const s = await api("POST /v1/auth/login", {
              body: isEmail ? { identifier: u, email: u, password } : { identifier: u, username: u, password },
            });
            useSession.getState().setSession(s);
            after();
          } catch (e2) {
            setErr(authError(e2, "login"));
            setBusy(false);
          }
        }}
      >
        <label className="m-field">
          <span>Username or email</span>
          <div className="m-input-wrap">
            {!username.includes("@") || username.startsWith("@") ? <span className="input-prefix">@</span> : null}
            <input
              className={`m-input${!username.includes("@") || username.startsWith("@") ? " with-prefix" : ""}`}
              autoComplete="username"
              autoCapitalize="none"
              inputMode="email"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
            />
          </div>
        </label>
        <label className="m-field">
          <span style={{ display: "flex", justifyContent: "space-between" }}>
            Password
            {!noForgot && (
              <Link
                to="/forgot"
                className="m-faint"
                style={{ fontWeight: 400 }}
              >
                Forgot?
              </Link>
            )}
          </span>
          <input
            className="m-input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {err && (
          <div className="error" role="alert">
            {err}
          </div>
        )}
        <Btn type="submit" tone="primary" size="lg" block busy={busy}>
          Sign in
        </Btn>
        {USE_MOCKS && (
          <p
            className="m-faint"
            style={{ margin: 0, fontSize: 12.5, textAlign: "center" }}
          >
            Demo account: <span className="m-mono">ava</span> /{" "}
            <span className="m-mono">secrets123</span>
          </p>
        )}
      </form>
    </AuthFrame>
  );
}

/* ---------- /signup ---------- */

type Avail = "idle" | "checking" | "ok" | "taken" | "invalid";

export function SignUp() {
  useTitle("Create account · Mercury");
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [touched, setTouched] = useState(false);
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [avail, setAvail] = useState<Avail>("idle");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const seq = useRef(0);

  const suggested = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
  const u = touched ? username : suggested;

  useEffect(() => {
    if (!u) return setAvail("idle");
    if (!USERNAME_RE.test(u)) return setAvail("invalid");
    setAvail("checking");
    const n = ++seq.current;
    const t = setTimeout(() => {
      api("GET /v1/auth/username-available", { query: { username: u } })
        .then(
          (r) => n === seq.current && setAvail(r.available ? "ok" : "taken"),
        )
        .catch(() => n === seq.current && setAvail("idle"));
    }, 250);
    return () => clearTimeout(t);
  }, [u]);

  const hint: Record<Avail, [string, string | undefined]> = {
    idle: ["Lowercase letters, numbers and underscores.", undefined],
    checking: ["Checking", undefined],
    ok: [`@${u} is yours`, "ok"],
    taken: [`@${u} is taken`, "bad"],
    invalid: ["3 to 24 characters: a to z, 0 to 9 and _", "bad"],
  };

  const valid =
    name.trim() &&
    avail !== "taken" &&
    avail !== "invalid" &&
    USERNAME_RE.test(u) &&
    password.length >= 8;

  return (
    <AuthFrame
      top={
        <span className="auth-alt">
          Have an account? <Link to="/login">Sign in</Link>
        </span>
      }
    >
      <h1>Create your account</h1>
      <form
        className="form-grid"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid)
            return setErr(
              password.length < 8
                ? "Use at least 8 characters for your password."
                : "Check the fields above.",
            );
          setBusy(true);
          setErr(null);
          try {
            const s = await api("POST /v1/auth/signup", {
              body: {
                display_name: name.trim(),
                username: u,
                password,
                email: email.trim() || undefined,
              },
            });
            useSession.getState().setSession(s);
            nav("/start", { replace: true });
          } catch (e2) {
            setErr(authError(e2));
            setBusy(false);
          }
        }}
      >
        <label className="m-field">
          <span>Name</span>
          <input
            className="m-input"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ava Chen"
            autoFocus
          />
        </label>
        <label className="m-field">
          <span>Username</span>
          <div className="m-input-wrap">
            <span className="input-prefix">@</span>
            <input
              className="m-input with-prefix"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={u}
              onChange={(e) => {
                setTouched(true);
                setUsername(e.target.value.toLowerCase().replace(/\s/g, "_"));
              }}
              aria-describedby="u-hint"
            />
            {avail === "ok" && (
              <span
                className="input-end"
                style={{ color: "var(--ok)", paddingRight: 6 }}
              >
                <Px name="check" size={14} bevel={false} />
              </span>
            )}
          </div>
          <span
            className="hint"
            id="u-hint"
            data-tone={hint[avail][1]}
            aria-live="polite"
          >
            {hint[avail][0]}
          </span>
        </label>
        <label className="m-field">
          <span>Password</span>
          <input
            className="m-input"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby="p-hint"
          />
          <span
            className="hint"
            id="p-hint"
            data-tone={password && password.length < 8 ? "bad" : undefined}
          >
            {password.length >= 8
              ? "Good"
              : `At least 8 characters${password ? `, ${8 - password.length} more` : ""}.`}
          </span>
        </label>
        <label className="m-field">
          <span>
            Email{" "}
            <span className="m-faint" style={{ fontWeight: 400 }}>
              optional
            </span>
          </span>
          <input
            className="m-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="For password resets only"
          />
        </label>
        {err && (
          <div className="error" role="alert">
            {err}
          </div>
        )}
        <Btn
          type="submit"
          tone="primary"
          size="lg"
          block
          busy={busy}
          disabled={!valid}
        >
          Create account
        </Btn>
      </form>
    </AuthFrame>
  );
}

/* ---------- /start (first run) ---------- */

export function Start() {
  useTitle("Welcome · Mercury");
  const nav = useNavigate();
  const user = useSession((s) => s.user);
  const { openCompose, openJoinDock, openCreateDock } = useMx();
  const go = (fn: () => void) => {
    nav("/home", { replace: true });
    setTimeout(fn, 0);
  };
  return (
    <div className="m-page">
      <div className="page-inner" style={{ maxWidth: 520, paddingTop: "12vh" }}>
        <h1 className="m-page-title">
          You're in{user ? `, ${user.display_name.split(" ")[0]}` : ""}.
        </h1>
        <p className="page-lede">
          Mercury gets useful the moment you send your first message. Pick a way
          in.
        </p>
        <div style={{ display: "grid", gap: 8, marginTop: 24 }}>
          <button
            type="button"
            className="start-opt"
            onClick={() => go(openCompose)}
          >
            <span className="cube sm" data-tone="sky"><Px name="search" size={14} bevel={false} /></span>
            <span className="row-main">
              <b>Message someone</b>
              <span>Find a person by name or @username.</span>
            </span>
            <Px name="arrow" size={14} bevel={false} className="m-chev" />
          </button>
          <button
            type="button"
            className="start-opt"
            onClick={() => go(openJoinDock)}
          >
            <span className="cube sm" data-tone="peach"><Px name="link" size={14} bevel={false} /></span>
            <span className="row-main">
              <b>Join your team's dock</b>
              <span>Paste an invite link someone sent you.</span>
            </span>
            <Px name="arrow" size={14} bevel={false} className="m-chev" />
          </button>
          <button
            type="button"
            className="start-opt"
            onClick={() => go(openCreateDock)}
          >
            <span className="cube sm" data-tone="lilac"><Px name="hash" size={14} bevel={false} /></span>
            <span className="row-main">
              <b>Start a dock</b>
              <span>
                A shared space with channels for your team or community.
              </span>
            </span>
            <Px name="arrow" size={14} bevel={false} className="m-chev" />
          </button>
        </div>
        <div style={{ marginTop: 20 }}>
          <Btn tone="ghost" onClick={() => nav("/home", { replace: true })}>
            Skip for now
          </Btn>
        </div>
      </div>
    </div>
  );
}

/* ---------- /forgot, /reset, /verify ---------- */

export function Forgot() {
  useTitle("Reset password · Mercury");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [missing, setMissing] = useState(false);
  const [dev, setDev] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <AuthFrame
      top={
        <Link to="/login" className="auth-alt">
          Back to sign in
        </Link>
      }
    >
      <h1>Reset your password</h1>
      {missing ? (
        <p className="lede">
          Password reset isn't set up on this server. Ask whoever runs it to
          reset your account.
        </p>
      ) : sent ? (
        <>
          <p className="lede">
            If an account uses {email.trim()}, a reset link is on its way. It
            expires in an hour.
          </p>
          {dev && (
            <Link
              className="m-btn m-btn-secondary m-btn-lg m-btn-block"
              to={`/reset?token=${encodeURIComponent(dev)}`}
            >
              Open the reset link (demo)
            </Link>
          )}
        </>
      ) : (
        <form
          className="form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr(null);
            try {
              const r = await apiRaw<{ dev_token?: string }>(
                "POST /v1/auth/forgot-password",
                { body: { email: email.trim().toLowerCase() } },
              );
              setDev(r?.dev_token ?? null);
              setSent(true);
            } catch (e2) {
              if (isMissingRoute(e2)) setMissing(true);
              else setErr(authError(e2));
            } finally {
              setBusy(false);
            }
          }}
        >
          <p className="lede" style={{ margin: 0 }}>
            Enter the email on your account and we'll send a link.
          </p>
          <label className="m-field">
            <span>Email</span>
            <input
              className="m-input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </label>
          {err && (
            <div className="error" role="alert">
              {err}
            </div>
          )}
          <Btn
            type="submit"
            tone="primary"
            size="lg"
            block
            busy={busy}
            disabled={!/.+@.+\..+/.test(email)}
          >
            Send reset link
          </Btn>
        </form>
      )}
    </AuthFrame>
  );
}

export function Reset() {
  useTitle("New password · Mercury");
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const nav = useNavigate();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <AuthFrame>
      <h1>{done ? "Password changed" : "Choose a new password"}</h1>
      {!token ? (
        <p className="lede">
          This link is missing its token.{" "}
          <Link to="/forgot">Request a new one</Link>.
        </p>
      ) : done ? (
        <>
          <p className="lede">
            You've been signed out everywhere else. Sign in with your new
            password.
          </p>
          <Btn
            tone="primary"
            size="lg"
            block
            onClick={() => nav("/login", { replace: true })}
          >
            Sign in
          </Btn>
        </>
      ) : (
        <form
          className="form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr(null);
            try {
              await apiRaw("POST /v1/auth/reset-password", {
                body: { token, password: pw },
              });
              useSession.getState().clear();
              setDone(true);
            } catch (e2) {
              setErr(authError(e2));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="m-field">
            <span>New password</span>
            <input
              className="m-input"
              type="password"
              autoComplete="new-password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              autoFocus
            />
            <span className="hint">At least 8 characters.</span>
          </label>
          {err && (
            <div className="error" role="alert">
              {err}
            </div>
          )}
          <Btn
            type="submit"
            tone="primary"
            size="lg"
            block
            busy={busy}
            disabled={pw.length < 8}
          >
            Set password
          </Btn>
        </form>
      )}
    </AuthFrame>
  );
}

export function Verify() {
  useTitle("Verify email · Mercury");
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const signedIn = useSession((s) => !!s.token);
  const [state, setState] = useState<
    "working" | "ok" | "error" | "idle" | "sent" | "missing"
  >(token ? "working" : "idle");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!token) return;
    apiRaw("POST /v1/auth/verify-email", { body: { token } })
      .then(() => setState("ok"))
      .catch((e) => {
        if (isMissingRoute(e)) return setState("missing");
        setMsg(authError(e));
        setState("error");
      });
  }, [token]);
  const title = {
    working: "Verifying",
    ok: "Email verified",
    error: "That link didn't work",
    idle: "Verify your email",
    sent: "Check your inbox",
    missing: "Not available",
  }[state];
  return (
    <AuthFrame>
      <h1>{title}</h1>
      {state === "ok" && (
        <p className="lede">
          Thanks. You can use this email to reset your password.
        </p>
      )}
      {state === "error" && <p className="lede">{msg}</p>}
      {state === "missing" && (
        <p className="lede">Email verification isn't set up on this server.</p>
      )}
      {state === "sent" && (
        <p className="lede">We sent a new link. It expires in 24 hours.</p>
      )}
      {state === "idle" && signedIn && (
        <Btn
          tone="primary"
          size="lg"
          block
          onClick={() =>
            apiRaw("POST /v1/auth/resend-verification", { body: {} })
              .then(() => setState("sent"))
              .catch((e) => {
                setMsg(authError(e));
                setState(isMissingRoute(e) ? "missing" : "error");
              })
          }
        >
          Send a new link
        </Btn>
      )}
      <Link to={signedIn ? "/chats" : "/login"} className="auth-alt">
        {signedIn ? "Back to Mercury" : "Sign in"}
      </Link>
    </AuthFrame>
  );
}
