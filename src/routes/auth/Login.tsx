import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { api } from "../../lib/api";
import { authError } from "../../lib/authErrors";
import { useIsMissing } from "../../lib/missing";
import { Mascot } from "../../ui/Mascot";
import "./auth.css";
import { useSession } from "../../stores/session";
import { USE_MOCKS } from "../../config";
import { GoogleG } from "./ob";
import { useGoogleSignIn } from "./useGoogle";
import "./onboarding.css";

/** Join or sign in (blueprint p47): Google, or email/username then password. */
/** api.secrets logs in by username only; the mock also accepts email. */
const IDENT_LABEL = USE_MOCKS ? "Email or username" : "Username";

export function Login() {
  const nav = useNavigate();
  const loc = useLocation();
  const setSession = useSession((s) => s.setSession);
  const g = useGoogleSignIn();
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"id" | "password">("id");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pwFocus, setPwFocus] = useState(false);
  const noReset = useIsMissing("POST /v1/auth/forgot-password");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const ident = id.trim().toLowerCase().replace(/^@/, "");
    if (step === "id") {
      if (!ident) return setError(`Enter your ${IDENT_LABEL.toLowerCase()}.`);
      if (!USE_MOCKS && ident.includes("@")) return setError("Sign in with your username. Email sign-in isn't available on this server yet.");
      return setStep("password");
    }
    if (!password) return setError("Enter your password.");
    setBusy(true);
    try {
      const s = await api("POST /v1/auth/login", { body: { username: ident, password } });
      setSession(s);
      const from = (loc.state as { from?: string } | null)?.from;
      nav(from && !/^\/(welcome|login|signup)/.test(from) ? from : "/chats", { replace: true });
    } catch (err) {
      setError(authError(err, "login"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="ob ob-login" aria-label="Join or sign in">
      <form className="ob-col" onSubmit={submit} noValidate>
        <button type="button" className="ob-back" aria-label="Close" onClick={() => (step === "password" ? (setStep("id"), setPassword(""), setError(null)) : nav("/welcome"))}>
          <X />
        </button>
        <div className="ob-brand">
          <img src="/logo-mark.webp" alt="" /> Secrets
        </div>
        <Mascot className="ob-guide" size={72} track state={error ? "think" : pwFocus ? "sleep" : step === "password" ? "happy" : "wave"} />
        <h1 className="ob-title">{step === "id" ? "Join or sign in" : "Enter your password"}</h1>
        <p className="ob-dim">{step === "id" ? "One account for chats, docks, Grace and more." : `Signing in as ${id.trim()}.`}</p>
        {step === "id" && (
          <>
            {g.available ? (
              <>
                <button type="button" className="ob-google" style={{ marginTop: 30 }} onClick={g.start}>
                  <GoogleG /> Continue with Google
                </button>
                <p className="ob-or">or</p>
              </>
            ) : (
              <div style={{ height: 30 }} aria-hidden />
            )}
            <label className="ob-box">
              <span>{IDENT_LABEL}</span>
              <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={id} onChange={(e) => setId(e.target.value)} aria-invalid={!!error} autoFocus />
            </label>
          </>
        )}
        {step === "password" && (
          <label className="ob-box" style={{ marginTop: 30 }}>
            <span>Password</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => setPwFocus(true)}
              onBlur={() => setPwFocus(false)}
              aria-invalid={!!error}
              autoFocus
            />
          </label>
        )}
        {error && (
          <p className="ob-err" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className={`ob-pill ${busy ? "busy" : ""}`} disabled={busy}>
          Continue
        </button>
        {step === "password" ? (
          !noReset && (
            <Link className="ob-old" to="/forgot">
              Forgot password?
            </Link>
          )
        ) : (
          <>
            <p className="ob-legal">
              By continuing, you agree to the <a href="#terms">Terms of Service</a> and <a href="#privacy">Privacy Policy</a>.
            </p>
            <p className="ob-have" style={{ marginTop: 22 }}>
              New here? <Link to="/signup">Create an account</Link>
            </p>
          </>
        )}
      </form>
      {g.chooser}
    </main>
  );
}
