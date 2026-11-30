import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Check, CircleAlert } from "lucide-react";
import { apiRaw } from "../../lib/api";
import { authError } from "../../lib/authErrors";
import { isMissingRoute } from "../../lib/missing";
import { useSession } from "../../stores/session";
import { Mascot } from "../../ui/Mascot";
import { RingLoader } from "../../ui/RingLoader";
import { ObScreen } from "./ob";
import "./auth.css";

type State = "working" | "ok" | "error" | "missing" | "idle" | "sent";

/**
 * /verify?token=... confirms an email; /verify with no token (signed in) offers to resend the link.
 */
export function VerifyEmail() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const token = params.get("token") ?? "";
  const signedIn = useSession((s) => !!s.token);
  const [state, setState] = useState<State>(token ? "working" : "idle");
  const [message, setMessage] = useState("");
  const [devToken, setDevToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    apiRaw("POST /v1/auth/verify-email", { body: { token } })
      .then(() => setState("ok"))
      .catch((e) => {
        if (isMissingRoute(e)) return setState("missing");
        setState("error");
        setMessage(authError(e));
      });
  }, [token]);

  const resend = async () => {
    setBusy(true);
    try {
      const r = await apiRaw<{ already?: boolean; dev_token?: string }>("POST /v1/auth/resend-verification", { body: {} });
      if (r?.already) setState("ok");
      else setState("sent");
      setDevToken(r?.dev_token ?? null);
    } catch (e) {
      if (isMissingRoute(e)) setState("missing");
      else {
        setState("error");
        setMessage(authError(e));
      }
    } finally {
      setBusy(false);
    }
  };

  const home = signedIn ? "/chats" : "/login";
  const mascot = state === "ok" ? "celebrate" : state === "error" ? "think" : state === "missing" ? "sleep" : state === "sent" ? "happy" : "idle";
  return (
    <ObScreen
      label="Email verification"
      onBack={() => nav(home)}
      foot={
        state === "idle" && signedIn ? (
          <button type="button" className={`ob-pill ${busy ? "busy" : ""}`} disabled={busy} onClick={() => void resend()}>
            Send verification email
          </button>
        ) : state === "working" ? undefined : (
          <button type="button" className="ob-pill" onClick={() => nav(home, { replace: true })}>
            {signedIn ? "Go to your chats" : "Back to sign in"}
          </button>
        )
      }
    >
      <Mascot className="ob-guide" size={88} state={mascot} />
      <h1 className="ob-title">Verify your email</h1>
      {state === "working" && (
        <p className="ob-ok" role="status">
          <span aria-hidden style={{ display: "inline-flex" }}>
            <RingLoader size={16} label="" />
          </span>
          Confirming your email...
        </p>
      )}
      {state === "idle" && <p className="ob-sub">{signedIn ? "We'll send a link to the email on your account. Open it on any device." : "Open the link from your email to verify your address."}</p>}
      {state === "sent" && (
        <>
          <p className="ob-ok" role="status">
            <Check aria-hidden /> Sent. Check your inbox for the link.
          </p>
          {devToken && (
            <p className="ob-dev">
              Development server: <a href={`/verify?token=${encodeURIComponent(devToken)}`}>open the verification link</a>
            </p>
          )}
        </>
      )}
      {state === "ok" && (
        <p className="ob-ok" role="status">
          <Check aria-hidden /> Your email is verified.
        </p>
      )}
      {state === "error" && (
        <p className="ob-bad" role="alert">
          <CircleAlert aria-hidden /> {message || "That link is invalid or has expired."}
        </p>
      )}
      {state === "missing" && (
        <p className="ob-bad" role="status">
          <CircleAlert aria-hidden /> Email verification isn&apos;t available on this server yet.
        </p>
      )}
    </ObScreen>
  );
}
