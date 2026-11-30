import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, CircleAlert, Eye, EyeOff } from "lucide-react";
import { apiRaw } from "../../lib/api";
import { AUTH_MESSAGES, authError } from "../../lib/authErrors";
import { isMissingRoute } from "../../lib/missing";
import { Mascot } from "../../ui/Mascot";
import { ObScreen } from "./ob";
import { MIN_PASSWORD } from "./Signup";
import "./auth.css";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** "Coming soon" body for servers that don't have this endpoint yet. */
function NotYet({ what }: { what: string }) {
  return (
    <p className="ob-bad" role="status">
      <CircleAlert aria-hidden /> {what} isn&apos;t available on this server yet. Ask the person who runs it, or try again later.
    </p>
  );
}

export function ForgotPassword() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [missing, setMissing] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) return setError("Enter the email on your account.");
    setBusy(true);
    setError(null);
    try {
      const r = await apiRaw<{ dev_token?: string }>("POST /v1/auth/forgot-password", { body: { email: email.trim().toLowerCase() } });
      setSent(true);
      setDevToken(r?.dev_token ?? null);
    } catch (err) {
      if (isMissingRoute(err)) setMissing(true);
      else setError(authError(err));
    } finally {
      setBusy(false);
    }
  };

  const done = sent || missing;
  return (
    <form onSubmit={submit} className="contents" noValidate>
      <ObScreen
        label="Reset your password"
        onBack={() => nav("/login")}
        foot={
          done ? (
            <button type="button" className="ob-pill" onClick={() => nav("/login")}>
              Back to sign in
            </button>
          ) : (
            <button type="submit" className={`ob-pill ${busy ? "busy" : ""}`} disabled={busy}>
              Send reset link
            </button>
          )
        }
      >
        <Mascot className="ob-guide" size={88} state={sent ? "happy" : missing ? "sleep" : "think"} />
        <h1 className="ob-title">Reset your password</h1>
        <p className="ob-sub">Enter the email on your account. If it matches, we&apos;ll send a single-use link that expires in 30 minutes.</p>
        {missing ? (
          <NotYet what="Password reset" />
        ) : sent ? (
          <>
            <p className="ob-ok" role="status">
              <Check aria-hidden /> Check your inbox for the reset link.
            </p>
            {devToken && (
              <p className="ob-dev">
                Development server: <Link to={`/reset?token=${encodeURIComponent(devToken)}`}>open the reset link</Link>
              </p>
            )}
          </>
        ) : (
          <>
            <label className="ob-box" style={{ marginTop: 30 }}>
              <span>Email</span>
              <input type="email" name="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" spellCheck={false} aria-invalid={!!error} autoFocus />
            </label>
            {error && (
              <p className="ob-err" role="alert">
                {error}
              </p>
            )}
          </>
        )}
      </ObScreen>
    </form>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD) return setError(AUTH_MESSAGES.weak_password);
    if (password !== confirm) return setError("Those passwords don't match.");
    setBusy(true);
    try {
      await apiRaw("POST /v1/auth/reset-password", { body: { token, password } });
      setDone(true);
    } catch (err) {
      if (isMissingRoute(err)) setMissing(true);
      else setError(authError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="contents" noValidate>
      <ObScreen
        label="Choose a new password"
        onBack={() => nav("/login")}
        foot={
          done || missing || !token ? (
            <button type="button" className="ob-pill" onClick={() => nav(token && !missing ? "/login" : "/forgot", { replace: true })}>
              {done ? "Sign in" : missing ? "Back" : "Request a new link"}
            </button>
          ) : (
            <button type="submit" className={`ob-pill ${busy ? "busy" : ""}`} disabled={busy}>
              Update password
            </button>
          )
        }
      >
        <Mascot className="ob-guide" size={88} state={done ? "celebrate" : error ? "think" : "idle"} />
        <h1 className="ob-title">Choose a new password</h1>
        <p className="ob-sub">Other devices will be signed out for your safety.</p>
        {missing ? (
          <NotYet what="Password reset" />
        ) : !token ? (
          <p className="ob-bad" role="alert">
            <CircleAlert aria-hidden /> This link is missing its token. Request a new one.
          </p>
        ) : done ? (
          <p className="ob-ok" role="status">
            <Check aria-hidden /> Password updated. Sign in with your new password.
          </p>
        ) : (
          <div className="ob-stack">
            <label className="ob-box ob-box-pw">
              <span>New password</span>
              <input type={show ? "text" : "password"} name="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus />
              <button type="button" className="ob-eye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff strokeWidth={1.75} /> : <Eye strokeWidth={1.75} />}
              </button>
            </label>
            <label className="ob-box">
              <span>Confirm password</span>
              <input type={show ? "text" : "password"} name="confirm-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
            </label>
            <p className={`ob-hint ${error ? "bad" : ""}`} role={error ? "alert" : undefined} style={{ marginTop: 0 }}>
              {error ?? `At least ${MIN_PASSWORD} characters.`}
            </p>
          </div>
        )}
      </ObScreen>
    </form>
  );
}
