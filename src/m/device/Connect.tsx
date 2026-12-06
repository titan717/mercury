import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Px } from "../px";
import { Btn, useTitle } from "../kit";
import { parsePairing, useDevice } from "../../lib/device/bridge";

const KEY = "mercury.pairing";

/** Keep a pairing link across a sign-in detour; the hash would be lost on redirect. */
export function stashPairingHash() {
  if (typeof location === "undefined") return;
  if (/\/connect\/?$/.test(location.pathname) && location.hash.includes("t=")) sessionStorage.setItem(KEY, location.hash);
}

export function ConnectScreen() {
  useTitle("Pair a device");
  const nav = useNavigate();
  const pair = useDevice((s) => s.pair);
  const error = useDevice((s) => s.error);
  const [raw] = useState(() => (location.hash.includes("t=") ? location.hash : sessionStorage.getItem(KEY) ?? ""));
  const link = parsePairing(raw);
  const [state, setState] = useState<"ask" | "checking" | "done" | "failed">("ask");

  useEffect(() => {
    // Drop the token from the address bar and history straight away.
    if (location.hash) history.replaceState(null, "", location.pathname);
  }, []);

  const go = async () => {
    if (!link) return;
    setState("checking");
    const ok = await pair(link.url, link.token);
    if (ok) {
      sessionStorage.removeItem(KEY);
      setState("done");
      setTimeout(() => nav("/ai/device", { replace: true }), 900);
    } else setState("failed");
  };

  return (
    <div className="main d-connect">
      <div className="d-card d-connect-card" data-state={state}>
        <span className="d-connect-pair" aria-hidden>
          <span className="cube" data-tone="lilac">
            <Px name="logo" size={18} />
          </span>
          <span className="d-connect-wire">
            <i />
          </span>
          <span className="cube" data-tone="mint">
            <Px name="terminal" size={18} />
          </span>
        </span>
        {!link ? (
          <>
            <h2>This pairing link is incomplete</h2>
            <p className="m-faint">Run <code>secrets-ai pair</code> on your device again and open the new link, or paste it on the device page.</p>
            <Btn tone="primary" onClick={() => nav("/ai/device")}>
              Go to the device page
            </Btn>
          </>
        ) : state === "done" ? (
          <>
            <h2>Paired</h2>
            <p className="m-faint">Your agents are a tap away. Taking you to your device.</p>
          </>
        ) : (
          <>
            <h2>Pair Mercury with this device?</h2>
            <p className="m-faint">
              Mercury will be able to start agents, open terminals and install tools on the machine at <code>{link.url}</code>. Only pair a device you own.
            </p>
            {state === "failed" && error && (
              <p className="d-sheet-note" data-tone="bad">
                {error}
              </p>
            )}
            <div className="d-card-foot">
              <Btn tone="ghost" onClick={() => nav("/ai")}>
                Not now
              </Btn>
              <Btn tone="primary" onClick={() => void go()} disabled={state === "checking"}>
                {state === "checking" ? <span className="shimmer">Checking the device</span> : (<><Px name="link" /> Pair</>)}
              </Btn>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
