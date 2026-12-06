import { useEffect, useState, useSyncExternalStore } from "react";
import type { Conversation } from "@shared";
import { canEncrypt, isUnlocked, needsUnlock, onE2EChange, peerKey, safetyCode, supported, unlockWithPassword, myKey } from "../lib/e2e";
import { useSession } from "../stores/session";
import { toast } from "../stores/toast";
import { Px } from "./px";

const subscribe = (fn: () => void) => onE2EChange(fn);
const useE2EVersion = () => {
  const [v, setV] = useState(0);
  useEffect(() => subscribe(() => setV((x) => x + 1)), []);
  return v;
};

type State = { mode: "off" } | { mode: "locked" } | { mode: "on" } | { mode: "partial"; missing: string[] };

function useE2EState(conv: Conversation | undefined): State {
  const v = useE2EVersion();
  const unlocked = useSyncExternalStore(subscribe, isUnlocked, isUnlocked);
  const [s, setS] = useState<State>({ mode: "off" });
  const ids = conv?.members.map((m) => m.id).join(",") ?? "";
  useEffect(() => {
    let live = true;
    if (!conv || (conv.kind !== "dm" && conv.kind !== "group") || !supported()) {
      setS({ mode: "off" });
      return;
    }
    void (async () => {
      if (!isUnlocked()) {
        const lock = await needsUnlock();
        if (live) setS(lock ? { mode: "locked" } : { mode: "off" });
        return;
      }
      const ok = await canEncrypt(conv.members.map((m) => m.id));
      if (!live) return;
      if (ok) setS({ mode: "on" });
      else setS({ mode: "partial", missing: conv.members.filter((m) => !peerKey(m.id) && !m.official).map((m) => m.display_name) });
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conv?.id, conv?.kind, ids, v, unlocked]);
  return s;
}

/** Thin bar above the composer: encrypted, not yet, or "unlock this device". */
export function E2EBar({ conv }: { conv: Conversation | undefined }) {
  const s = useE2EState(conv);
  const uid = useSession((x) => x.user?.id ?? "");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  if (s.mode === "off" || s.mode === "on") return null;
  if (s.mode === "partial") {
    const who = s.missing.slice(0, 2).join(" and ") || "Someone here";
    return (
      <div className="e2e-bar" role="status">
        <Px name="lock" size={12} />
        <span>
          Not end-to-end encrypted yet: {who}{s.missing.length ? (s.missing.length > 1 ? " need" : " needs") : " needs"} to sign in to the latest Mercury once. Messages still travel over TLS.
        </span>
      </div>
    );
  }
  return (
    <form
      className="e2e-bar"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!pw) return;
        setBusy(true);
        const r = await unlockWithPassword(uid, pw);
        setBusy(false);
        setPw("");
        if (r === "ready") toast.success("Encrypted chats unlocked on this device");
        else if (r === "replaced") toast.success("New encryption key made. Older encrypted messages can’t be opened here.");
        else if (r === "failed") toast.error("That password didn’t unlock your key. Try again.");
      }}
    >
      <Px name="lock" size={12} />
      <span style={{ whiteSpace: "nowrap" }}>Unlock encrypted chats</span>
      <input
        type="password"
        autoComplete="current-password"
        placeholder="Your password"
        aria-label="Your password, to unlock encrypted chats on this device"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
      />
      <button type="submit" className="cn-btn" disabled={busy || !pw}>
        {busy ? "Unlocking…" : "Unlock"}
      </button>
    </form>
  );
}

/** Chat info section: encryption state and a safety code to compare in person. */
export function E2EInfo({ conv }: { conv: Conversation | undefined }) {
  const s = useE2EState(conv);
  const uid = useSession((x) => x.user?.id ?? "");
  const [code, setCode] = useState<string | null>(null);
  const peer = conv?.kind === "dm" ? conv.members.find((m) => m.id !== uid) : undefined;
  useEffect(() => {
    setCode(null);
    const mine = myKey();
    const theirs = peer && peerKey(peer.id);
    if (s.mode === "on" && mine && theirs) void safetyCode(mine.spki, theirs.spki).then(setCode);
  }, [s.mode, peer?.id]);
  return (
    <div className="info-sec">
      <h4>Privacy</h4>
      <p className="m-faint" style={{ margin: 0, fontSize: 13 }}>
        {s.mode === "on"
          ? "Messages here are end-to-end encrypted. Only the people in this chat can read them, not Mercury. Photos and files are stored privately but are not end-to-end encrypted yet."
          : s.mode === "locked"
            ? "This chat is end-to-end encrypted. Unlock this device with your password to read and send encrypted messages."
            : s.mode === "partial"
              ? "End-to-end encryption turns on once everyone here has signed in to the latest Mercury. Until then, messages travel over TLS."
              : "Messages are sent over TLS. Docks channels aren’t end-to-end encrypted."}
      </p>
      {code && peer && (
        <div style={{ marginTop: 10 }}>
          <p className="m-faint" style={{ margin: "0 0 4px", fontSize: 12 }}>
            Safety code with {peer.display_name}. If it matches on their screen, nobody is in the middle.
          </p>
          <div className="e2e-code">{code}</div>
        </div>
      )}
    </div>
  );
}
