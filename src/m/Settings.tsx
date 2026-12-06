import { rewrapBackup } from "../lib/e2e";
import { appUrl } from "../root";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { api, apiRaw, errorMessage } from "../lib/api";
import { authError } from "../lib/authErrors";
import { isMissingRoute } from "../lib/missing";
import { useSession } from "../stores/session";
import { useSettings } from "../stores/settings";
import { useChat } from "../stores/chat";
import { toast } from "../stores/toast";
import { API_URL, ENV_URLS, USE_MOCKS, ENV_USE_MOCKS } from "../config";
import { useChangelog } from "../lib/changelog";
import { Avatar, Btn, Dialog, MOD, Toggle, shortWhen, useTitle } from "./kit";
import { Px, type PxName } from "./px";
import { ProfileCard, personTone } from "./ProfileCard";
import { ProfileMedia } from "./ProfileMedia";
import { AppVersionRow } from "./NativeUpdates";
import { ConnectionsSettings } from "./Connections";
import { TONES, accentFor, type Tone } from "../lib/onboarding";

const SECTIONS = [
  ["profile", "Profile", "user", "How you show up to everyone else.", "lilac"],
  ["appearance", "Appearance", "moon", "Day, night, or follow your device.", "sky"],
  ["connections", "Connections", "link", "Spotify, GitHub and the accounts on your profile.", "mint"],
  [
    "account",
    "Account",
    "key",
    "Username, email, password and your data.",
    "sky",
  ],
  ["devices", "Devices", "shield", "Where you're signed in right now.", "mint"],
  [
    "preferences",
    "Preferences",
    "settings",
    "Small things that make Mercury feel like yours.",
    "peach",
  ],
  [
    "notifications",
    "Notifications",
    "bell",
    "What can reach you, and when it should wait.",
    "rose",
  ],
  ["privacy", "Privacy", "eye", "Who sees what about you.", "lilac"],
  [
    "server",
    "Server",
    "terminal",
    "Which Mercury server this app talks to.",
    "sky",
  ],
] as const satisfies readonly (readonly [
  string,
  string,
  PxName,
  string,
  string,
])[];
type Section = (typeof SECTIONS)[number][0];

export { useSignOut } from "./signOut";
import { useSignOut } from "./signOut";

export function SettingsScreen() {
  const { section } = useParams();
  const s = (section ?? "profile") as Section;
  const cur = SECTIONS.find(([k]) => k === s);
  useTitle(cur ? `${cur[1]} · Settings` : "Settings");
  const clUnseen = useChangelog((st) => st.unseen);
  const user = useSession((st) => st.user);
  if (!cur) return <Navigate to="/settings/profile" replace />;
  return (
    <div className="m-page vx-page">
      <div className="set-shell">
        <aside className="set-rail">
          {user && (
            <Link to="/settings/profile" className="set-me">
              <span className="set-me-cover" aria-hidden />
              <Avatar user={user} size={52} />
              <span className="set-me-name">
                <strong>{user.display_name}</strong>
                <span className="m-mono">@{user.username}</span>
              </span>
            </Link>
          )}
          <nav className="set-nav" aria-label="Settings sections">
            {SECTIONS.map(([k, l, icon, , tone], i) => (
              <Link
                key={k}
                to={`/settings/${k}`}
                aria-current={k === s ? "page" : undefined}
                data-tone={tone}
                style={{ ["--i" as string]: i }}
              >
                <span className="set-nav-ic" aria-hidden>
                  <Px name={icon} size={15} bevel={false} />
                </span>
                {l}
              </Link>
            ))}
            <span className="set-nav-sep" aria-hidden />
            <Link to="/ai/plugins" data-tone="mint">
              <span className="set-nav-ic" aria-hidden>
                <Px name="plug" size={15} bevel={false} />
              </span>
              Plugins
            </Link>
            <Link to="/changelog" data-tone="peach">
              <span className="set-nav-ic" aria-hidden>
                <Px name="doc" size={15} bevel={false} />
              </span>
              Changelog
              {clUnseen > 0 && (
                <span className="cl-dot" aria-label="New changes" />
              )}
            </Link>
            <Link to="/legal" data-tone="sky">
              <span className="set-nav-ic" aria-hidden>
                <Px name="shield" size={15} bevel={false} />
              </span>
              Legal and policies
            </Link>
          </nav>
        </aside>
        <main className="set-main" key={s}>
          <header className="set-head" data-tone={cur[4]}>
            <span className="cube" data-tone={cur[4]} aria-hidden>
              <Px name={cur[2]} size={20} />
            </span>
            <div>
              <h1>{cur[1]}</h1>
              <p>{cur[3]}</p>
            </div>
          </header>
          {s === "profile" && <Profile />}
          {s === "appearance" && <Appearance />}
          {s === "connections" && user && <ConnectionsSettings userId={user.id} />}
          {s === "account" && <Account />}
          {s === "devices" && <Devices />}
          {s === "preferences" && <Preferences />}
          {s === "notifications" && <Notifications />}
          {s === "privacy" && <Privacy />}
          {s === "server" && <Server />}
        </main>
      </div>
    </div>
  );
}

function Row({
  title,
  sub,
  icon,
  tone,
  children,
}: {
  title: string;
  sub?: string;
  icon?: PxName;
  tone?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="set-row" data-icon={icon ? "" : undefined}>
      {icon && (
        <span className="set-row-ic" data-tone={tone ?? "lilac"} aria-hidden>
          <Px name={icon} size={15} />
        </span>
      )}
      <div className="row-main">
        <b>{title}</b>
        {sub && <span>{sub}</span>}
      </div>
      {children}
    </div>
  );
}

/* ---------- Profile ---------- */

const STATUS_IDEAS = [
  "Around",
  "Heads down until 4",
  "Out for a walk",
  "On a call",
  "Away this week",
];

function Profile() {
  const user = useSession((s) => s.user);
  const [name, setName] = useState(user?.display_name ?? "");
  const [about, setAbout] = useState(user?.about ?? "");
  const [status, setStatus] = useState(user?.status ?? "");
  const [tone, setTone] = useState<Tone>(
    personTone(user ?? { id: "", accent: null }),
  );
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(0);
  if (!user) return null;
  const startTone = personTone(user);
  const dirty =
    name !== user.display_name ||
    about !== (user.about ?? "") ||
    status !== (user.status ?? "") ||
    tone !== startTone;
  const draft = {
    ...user,
    display_name: name.trim() || user.username,
    about: about.trim(),
    status: status.trim() || null,
    accent: accentFor(tone),
  };
  const reset = () => {
    setName(user.display_name);
    setAbout(user.about ?? "");
    setStatus(user.status ?? "");
    setTone(startTone);
  };
  return (
    <form
      id="pe-form"
      className="pe"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!dirty || !name.trim()) return;
        setBusy(true);
        try {
          const body: Record<string, unknown> = {
            display_name: name.trim(),
            about: about.trim(),
            status: status.trim() || null,
          };
          if (tone !== startTone) body.accent = accentFor(tone);
          const u = await api("PATCH /v1/me", { body: body as never });
          useSession.getState().setUser(u);
          useChat.getState().rememberUsers([u]);
          setSaved((n) => n + 1);
          toast.success("Profile saved");
        } catch (e2) {
          toast.error(errorMessage(e2));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="pe-form">
        <ProfileMedia user={user} tone={tone} />
        <section className="pe-card">
          <div className="pe-label" id="pe-tone">
            Your colour
            <span>Your avatar, cover and status pill use it.</span>
          </div>
          <div className="ob-tones" role="radiogroup" aria-labelledby="pe-tone">
            {TONES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={tone === t}
                aria-label={t}
                className="ob-tone"
                data-tone={t}
                onClick={() => setTone(t)}
              >
                {tone === t && <Px name="check" size={14} bevel={false} />}
              </button>
            ))}
          </div>
        </section>

        <section className="pe-card">
          <label className="m-field">
            <span className="pe-field-top">
              Display name <em>{48 - name.length}</em>
            </span>
            <input
              className="m-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={48}
              aria-invalid={!name.trim() || undefined}
            />
            <span className="hint" data-tone={!name.trim() ? "bad" : undefined}>
              {name.trim()
                ? "What people see on messages and in docks."
                : "Your name can't be empty."}
            </span>
          </label>
          <div className="pe-handle">
            <Px name="user" size={13} bevel={false} />
            <span className="m-mono">@{user.username}</span>
            <span className="pe-handle-note">
              Your username stays the same. People find you with it.
            </span>
          </div>
        </section>

        <section className="pe-card">
          <label className="m-field">
            <span className="pe-field-top">
              Status <em>{80 - status.length}</em>
            </span>
            <span className="pe-input-wrap">
              <input
                className="m-input"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                maxLength={80}
                placeholder="What are you up to?"
              />
              {status && (
                <button
                  type="button"
                  className="pe-clear"
                  aria-label="Clear status"
                  onClick={() => setStatus("")}
                >
                  <Px name="close" size={12} bevel={false} />
                </button>
              )}
            </span>
          </label>
          <div className="ob-ideas pe-ideas">
            {STATUS_IDEAS.map((x) => (
              <button
                key={x}
                type="button"
                className="ob-idea"
                data-on={status === x || undefined}
                onClick={() => setStatus(x)}
              >
                {x}
              </button>
            ))}
          </div>
        </section>

        <section className="pe-card">
          <label className="m-field">
            <span className="pe-field-top">
              About <em>{280 - about.length}</em>
            </span>
            <textarea
              className="m-input pe-about"
              rows={4}
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              maxLength={280}
              placeholder="A line or two about you. What you make, what you like."
            />
          </label>
        </section>
      </div>

      <aside className="pe-preview" aria-label="Preview">
        <div className="pe-preview-head">
          <span>
            <Px name="eye" size={13} bevel={false} /> How others see you
          </span>
          <Link to={`/u/${user.username}`} className="pp-link">
            Open <Px name="arrow" size={11} />
          </Link>
        </div>
        <ProfileCard user={draft} compact key={saved} />
      </aside>

      {createPortal(
        <div
          className="pe-bar"
          data-show={dirty || undefined}
          aria-hidden={!dirty}
        >
          <span>
            <span className="pe-bar-dot" aria-hidden />
            Unsaved changes
          </span>
          <div>
            <Btn
              type="button"
              tone="ghost"
              onClick={reset}
              tabIndex={dirty ? 0 : -1}
            >
              Discard
            </Btn>
            <Btn
              type="submit"
              form="pe-form"
              tone="primary"
              busy={busy}
              disabled={!name.trim()}
              tabIndex={dirty ? 0 : -1}
            >
              Save changes
            </Btn>
          </div>
        </div>,
        document.querySelector(".mx") ?? document.body,
      )}
    </form>
  );
}

/* ---------- Account ---------- */

function Account() {
  const user = useSession((s) => s.user);
  const signOut = useSignOut();
  const [dlg, setDlg] = useState<null | "password" | "delete">(null);
  const [pw, setPw] = useState({ old: "", next: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!user) return null;
  const close = () => {
    setDlg(null);
    setErr(null);
    setPw({ old: "", next: "" });
  };

  const exportData = async () => {
    try {
      const data = await api("POST /v1/me/export", { body: {} });
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = Object.assign(document.createElement("a"), {
        href: url,
        download: `mercury-${user.username}.json`,
      });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(
        isMissingRoute(e)
          ? "Export isn't available on this server yet."
          : errorMessage(e),
      );
    }
  };

  return (
    <div className="section">
      <div className="set-card">
        <Row
          icon="user"
          tone="lilac"
          title="Username"
          sub="Your handle can't be changed yet."
        >
          <span className="m-mono m-dim">@{user.username}</span>
        </Row>
        <Row
          icon="bell"
          tone="sky"
          title="Email"
          sub={
            user.email
              ? user.email_verified
                ? "Verified"
                : "Not verified yet"
              : "Add one to recover your account."
          }
        >
          <span className="m-dim">{user.email ?? "None"}</span>
        </Row>
        <Row
          icon="key"
          tone="peach"
          title="Password"
          sub="Changing it signs out your other devices."
        >
          <Btn onClick={() => setDlg("password")}>Change</Btn>
        </Row>
        <Row
          icon="download"
          tone="mint"
          title="Export your data"
          sub="Profile, conversations, docks and notes as JSON."
        >
          <Btn onClick={() => void exportData()}>
            <Px name="download" size={14} /> Export
          </Btn>
        </Row>
        <Row
          icon="logout"
          tone="lilac"
          title="Sign out"
          sub="Sign out on this device."
        >
          <Btn onClick={() => void signOut()}>
            <Px name="logout" size={14} /> Sign out
          </Btn>
        </Row>
      </div>
      <div className="set-card set-danger" style={{ marginTop: 16 }}>
        <Row
          icon="trash"
          tone="rose"
          title="Delete account"
          sub="Removes your profile and signs out everywhere. Messages you sent stay with the people you sent them to."
        >
          <Btn tone="danger" onClick={() => setDlg("delete")}>
            Delete
          </Btn>
        </Row>
      </div>

      {dlg === "password" && (
        <Dialog title="Change password" onClose={close} width={420}>
          <form
            className="form-grid"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr(null);
              try {
                await api("POST /v1/auth/change-password", {
                  body: { current_password: pw.old, new_password: pw.next },
                });
                await rewrapBackup(pw.old, pw.next);
                toast.success("Password changed");
                close();
              } catch (e2) {
                setErr(
                  isMissingRoute(e2)
                    ? "Changing your password isn't available on this server yet."
                    : authError(e2, "change-password"),
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="m-field">
              <span>Current password</span>
              <input
                className="m-input"
                type="password"
                autoComplete="current-password"
                value={pw.old}
                onChange={(e) => setPw({ ...pw, old: e.target.value })}
                data-autofocus
              />
            </label>
            <label className="m-field">
              <span>New password</span>
              <input
                className="m-input"
                type="password"
                autoComplete="new-password"
                value={pw.next}
                onChange={(e) => setPw({ ...pw, next: e.target.value })}
              />
              <span className="hint">At least 8 characters.</span>
            </label>
            {err && (
              <div className="error" role="alert">
                {err}
              </div>
            )}
            <div
              style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
            >
              <Btn tone="ghost" onClick={close}>
                Cancel
              </Btn>
              <Btn
                type="submit"
                tone="primary"
                busy={busy}
                disabled={!pw.old || pw.next.length < 8}
              >
                Change password
              </Btn>
            </div>
          </form>
        </Dialog>
      )}

      {dlg === "delete" && (
        <Dialog title="Delete your account?" onClose={close} width={420}>
          <form
            className="form-grid"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr(null);
              try {
                await api("DELETE /v1/me", { body: { password: pw.old } });
                useSession.getState().clear();
                location.assign(appUrl("/hello"));
              } catch (e2) {
                setErr(authError(e2, "change-password"));
                setBusy(false);
              }
            }}
          >
            <p className="m-dim" style={{ margin: 0 }}>
              This can't be undone. Enter your password to confirm.
            </p>
            <label className="m-field">
              <span>Password</span>
              <input
                className="m-input"
                type="password"
                autoComplete="current-password"
                value={pw.old}
                onChange={(e) => setPw({ ...pw, old: e.target.value })}
                data-autofocus
              />
            </label>
            {err && (
              <div className="error" role="alert">
                {err}
              </div>
            )}
            <div
              style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
            >
              <Btn tone="ghost" onClick={close}>
                Keep account
              </Btn>
              <Btn type="submit" tone="danger" busy={busy} disabled={!pw.old}>
                Delete account
              </Btn>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

/* ---------- Devices ---------- */

interface Device {
  device_id: string;
  user_agent: string | null;
  created_at: string;
  last_seen_at: string;
  current: boolean;
}

function deviceName(ua: string | null) {
  if (!ua) return "Unknown device";
  const os = /iPhone|iPad/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  const br = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  return os ? `${br} on ${os}` : br;
}

function Devices() {
  const [list, setList] = useState<Device[] | null>(null);
  const [missing, setMissing] = useState(false);
  const load = () =>
    apiRaw<Device[]>("GET /v1/auth/sessions")
      .then(setList)
      .catch((e) => {
        if (isMissingRoute(e)) setMissing(true);
        setList([]);
      });
  useEffect(() => {
    void load();
  }, []);

  if (missing)
    return (
      <p className="section m-dim">This server doesn't list devices yet.</p>
    );
  return (
    <div className="section">
      <p className="m-dim" style={{ marginTop: 0 }}>
        Devices signed in to your account. Sign out anything you don't
        recognise.
      </p>
      <div className="set-card">
        {list === null && <Row title="Loading" />}
        {list?.map((d) => {
          const mobile = /iPhone|Android|Mobile/.test(d.user_agent ?? "");
          return (
            <div className="set-row" key={d.device_id}>
              <span
                className="cube sm"
                data-tone={d.current ? "mint" : "lilac"}
                aria-hidden
              >
                <Px name={mobile ? "phone" : "frame"} size={15} bevel={false} />
              </span>
              <div className="row-main">
                <b>
                  {deviceName(d.user_agent)}{" "}
                  {d.current && (
                    <span className="pill" data-tone="ember">
                      This device
                    </span>
                  )}
                </b>
                <span>
                  Active {shortWhen(d.last_seen_at)} · signed in{" "}
                  {shortWhen(d.created_at)}
                </span>
              </div>
              {!d.current && (
                <Btn
                  onClick={async () => {
                    try {
                      await apiRaw(`DELETE /v1/auth/sessions/:deviceId`, {
                        params: { deviceId: d.device_id },
                      });
                      toast.success("Signed out");
                      void load();
                    } catch (e) {
                      toast.error(errorMessage(e));
                    }
                  }}
                >
                  Sign out
                </Btn>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Preferences ---------- */

function Preferences() {
  const s = useSettings();
  const t = new Date();
  t.setHours(14, 5, 0, 0);
  const time = t.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    hour12: !s.clock24,
  });
  return (
    <div className="section set-stack">
      <AppVersionRow />
      <div className="pf" data-still={s.reduceMotion || undefined} aria-hidden>
        <div className="pf-thread">
          <span className="pf-msg">
            Lunch at the usual place?
            <i>{time}</i>
          </span>
        </div>
        <div className="pf-composer">
          <span className="pf-text">
            Sounds good
            <span className="pf-caret" />
          </span>
          <span className="pf-keys">
            {s.enterToSend ? (
              <>
                <kbd>Enter</kbd> sends
              </>
            ) : (
              <>
                <kbd>{MOD}</kbd>
                <kbd>Enter</kbd> sends
              </>
            )}
          </span>
        </div>
      </div>
      <div className="set-card">
        <Row
          icon="compose"
          tone="sky"
          title="Enter sends"
          sub={`When off, Enter adds a new line and ${MOD} Enter sends.`}
        >
          <Toggle
            label="Enter sends"
            on={s.enterToSend}
            onChange={(v) => s.set({ enterToSend: v })}
          />
        </Row>
        <Row
          icon="clock"
          tone="peach"
          title="24-hour clock"
          sub="Message times like 14:05 instead of 2:05 PM."
        >
          <Toggle
            label="24-hour clock"
            on={s.clock24}
            onChange={(v) => s.set({ clock24: v })}
          />
        </Row>
        <Row
          icon="pause"
          tone="mint"
          title="Reduce motion"
          sub="Calmer screens: no sliding, bouncing or animated presence."
        >
          <Toggle
            label="Reduce motion"
            on={s.reduceMotion}
            onChange={(v) => s.set({ reduceMotion: v })}
          />
        </Row>
      </div>
    </div>
  );
}

/* ---------- Appearance ---------- */

const THEMES = [
  ["light", "Day", "Lavender sky, frosted glass.", "sun"],
  ["dark", "Night", "Ink-violet sky, easy on the eyes.", "moon"],
  ["system", "Match device", "Switches with your system setting.", "settings"],
] as const;

function Appearance() {
  const s = useSettings();
  const cur = s.mxTheme ?? "light";
  return (
    <div className="section set-stack">
      <div className="ap-grid" role="radiogroup" aria-label="Theme">
        {THEMES.map(([id, label, sub, icon], i) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={cur === id}
            className="ap-opt"
            data-theme-preview={id}
            style={{ ["--i" as string]: i }}
            onClick={() => {
              if (cur === id) return;
              // Cross-fade the whole app between themes (skipped when motion is reduced).
              const go = () => s.set({ mxTheme: id });
              const vt = (document as Document & { startViewTransition?: (cb: () => void) => unknown }).startViewTransition;
              if (vt && !s.reduceMotion && !matchMedia("(prefers-reduced-motion: reduce)").matches) vt.call(document, go);
              else go();
            }}
          >
            <span className="ap-prev" aria-hidden>
              <span className="ap-sky" />
              <span className="ap-panel">
                <i />
                <i />
                <i />
              </span>
              <span className="ap-bubble a" />
              <span className="ap-bubble b" />
            </span>
            <span className="ap-label">
              <Px name={icon} size={13} bevel={false} />
              <b>{label}</b>
              {cur === id && (
                <span className="ap-tick" aria-hidden>
                  <Px name="check" size={10} bevel={false} />
                </span>
              )}
            </span>
            <span className="ap-sub">{sub}</span>
          </button>
        ))}
      </div>
      <div className="set-card">
        <Row icon="pause" tone="mint" title="Reduce motion" sub="Calmer screens: no sliding, bouncing, twinkling stars or animated banners.">
          <Toggle label="Reduce motion" on={s.reduceMotion} onChange={(v) => s.set({ reduceMotion: v })} />
        </Row>
      </div>
    </div>
  );
}

/* ---------- Notifications ---------- */

const hourOf = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) + (m || 0) / 60;
};
/** True when hour h (0..23, the start of the cell) falls inside from→to, wrapping past midnight. */
export function inQuiet(h: number, from: string, to: string) {
  const f = hourOf(from);
  const t = hourOf(to);
  const x = h + 0.5;
  return f <= t ? x >= f && x < t : x >= f || x < t;
}

function QuietStrip({
  from,
  to,
  on,
}: {
  from: string;
  to: string;
  on: boolean;
}) {
  const now = new Date().getHours();
  return (
    <div className="qh" data-on={on || undefined}>
      <div
        className="qh-cells"
        role="img"
        aria-label={on ? `Quiet from ${from} to ${to}` : "Quiet hours off"}
      >
        {Array.from({ length: 24 }, (_, h) => (
          <span
            key={h}
            className="qh-cell"
            data-q={on && inQuiet(h, from, to) ? "" : undefined}
            data-now={h === now ? "" : undefined}
            style={{ ["--i" as string]: h }}
          />
        ))}
      </div>
      <div className="qh-scale" aria-hidden>
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>24</span>
      </div>
    </div>
  );
}

function NotifPreview({
  previews,
  sounds,
}: {
  previews: boolean;
  sounds: boolean;
}) {
  return (
    <div className="np" aria-hidden>
      <span className="np-av">MP</span>
      <span className="np-copy">
        <strong>Maya Patel</strong>
        <span key={String(previews)}>
          {previews ? "Still on for 4? I'll bring the mockups." : "New message"}
        </span>
      </span>
      <span className="np-meta">
        now
        <Px name={sounds ? "bell" : "stop"} size={11} bevel={false} />
      </span>
    </div>
  );
}

function Notifications() {
  const s = useSettings();
  const n = s.notif;
  const qh = s.quietHours;
  return (
    <div className="section set-stack">
      <div className="set-card">
        <div className="set-card-head">
          <b>What reaches you</b>
          <NotifPreview previews={n.previews} sounds={n.sounds} />
        </div>
        <Row
          icon="chat"
          tone="rose"
          title="Direct messages"
          sub="When someone messages you."
        >
          <Toggle
            label="Direct messages"
            on={n.messages}
            onChange={(v) => s.setNotif({ messages: v })}
          />
        </Row>
        <Row
          icon="hash"
          tone="sky"
          title="Docks"
          sub="Mentions and replies in docks."
        >
          <Toggle
            label="Docks"
            on={n.docks}
            onChange={(v) => s.setNotif({ docks: v })}
          />
        </Row>
        <Row
          icon="phone"
          tone="mint"
          title="Calls"
          sub="Ring when someone calls."
        >
          <Toggle
            label="Calls"
            on={n.calls}
            onChange={(v) => s.setNotif({ calls: v })}
          />
        </Row>
        <Row
          icon="eye"
          tone="peach"
          title="Message previews"
          sub="Show the message text, not just who sent it."
        >
          <Toggle
            label="Message previews"
            on={n.previews}
            onChange={(v) => s.setNotif({ previews: v })}
          />
        </Row>
        <Row
          icon="bell"
          tone="lilac"
          title="Sounds"
          sub="A soft chime with each notification."
        >
          <Toggle
            label="Sounds"
            on={n.sounds}
            onChange={(v) => s.setNotif({ sounds: v })}
          />
        </Row>
      </div>
      <div className="set-card">
        <Row
          icon="clock"
          tone="lilac"
          title="Quiet hours"
          sub="Everything waits for you during these hours. Calls still ring."
        >
          <Toggle
            label="Quiet hours"
            on={qh.enabled}
            onChange={(v) => s.set({ quietHours: { ...qh, enabled: v } })}
          />
        </Row>
        <div className="qh-wrap">
          <QuietStrip from={qh.from} to={qh.to} on={qh.enabled} />
          <div className="qh-times" data-off={!qh.enabled || undefined}>
            <label className="m-field">
              <span>From</span>
              <input
                className="m-input m-mono"
                type="time"
                value={qh.from}
                disabled={!qh.enabled}
                onChange={(e) =>
                  s.set({ quietHours: { ...qh, from: e.target.value } })
                }
              />
            </label>
            <label className="m-field">
              <span>To</span>
              <input
                className="m-input m-mono"
                type="time"
                value={qh.to}
                disabled={!qh.enabled}
                onChange={(e) =>
                  s.set({ quietHours: { ...qh, to: e.target.value } })
                }
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Privacy ---------- */

const VISIBILITY = [
  {
    id: "public",
    label: "Everyone",
    sub: "Anyone on this server",
    icon: "people",
  },
  {
    id: "contacts",
    label: "Friends",
    sub: "Only people you added",
    icon: "heart",
  },
  {
    id: "private",
    label: "Only me",
    sub: "Name and avatar only",
    icon: "shield",
  },
] as const;

function SeenPreview({
  read,
  typing,
  online,
}: {
  read: boolean;
  typing: boolean;
  online: boolean;
}) {
  return (
    <div className="sp" aria-hidden>
      <div className="sp-top">
        <span className="sp-av">
          AC
          {online && <i className="sp-led" />}
        </span>
        <span>
          <strong>Ava Chen</strong>
          <em>{online ? "online" : "last seen recently"}</em>
        </span>
      </div>
      <div className="sp-msgs">
        <span className="sp-out">Morning. How's the deck going?</span>
        <span className="sp-in">
          Are we still on for 4?
          <i data-read={read || undefined}>
            {read ? "Read by Ava" : "Delivered"}
          </i>
        </span>
        {typing && (
          <span className="sp-typing">
            <i />
            <i />
            <i />
          </span>
        )}
      </div>
    </div>
  );
}

function Privacy() {
  const s = useSettings();
  const p = s.privacy;
  const user = useSession((st) => st.user);
  const [vis, setVis] = useState(user?.profile_visibility ?? "public");
  const pick = async (v: typeof vis) => {
    const prev = vis;
    setVis(v);
    try {
      const u = await api("PATCH /v1/me", {
        body: { profile_visibility: v } as never,
      });
      useSession.getState().setUser(u);
    } catch (e) {
      setVis(prev);
      toast.error(errorMessage(e));
    }
  };
  return (
    <div className="section set-stack">
      <div className="set-card set-split">
        <div>
          <Row
            icon="check"
            tone="mint"
            title="Read receipts"
            sub="Let people see when you've read their messages. Off hides theirs from you too."
          >
            <Toggle
              label="Read receipts"
              on={p.readReceipts}
              onChange={(v) => s.setPrivacy({ readReceipts: v })}
            />
          </Row>
          <Row
            icon="compose"
            tone="sky"
            title="Typing indicator"
            sub="Show others when you're typing."
          >
            <Toggle
              label="Typing indicator"
              on={p.typing}
              onChange={(v) => s.setPrivacy({ typing: v })}
            />
          </Row>
          <Row
            icon="activity"
            tone="peach"
            title="Online status"
            sub="Show when you're around."
          >
            <Toggle
              label="Online status"
              on={p.onlineStatus}
              onChange={(v) => s.setPrivacy({ onlineStatus: v })}
            />
          </Row>
        </div>
        <div className="set-split-side">
          <span className="set-split-label">
            <Px name="eye" size={12} bevel={false} /> What Maya sees
          </span>
          <SeenPreview
            read={p.readReceipts}
            typing={p.typing}
            online={p.onlineStatus}
          />
        </div>
      </div>
      <div className="set-card">
        <div className="set-card-head">
          <b>Who can see your about and status</b>
        </div>
        <div className="vis" role="radiogroup" aria-label="Profile visibility">
          {VISIBILITY.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={vis === o.id}
              className="vis-opt"
              onClick={() => void pick(o.id)}
            >
              <span
                className="cube sm"
                data-tone={vis === o.id ? "lilac" : "sky"}
                aria-hidden
              >
                <Px name={o.icon} size={15} />
              </span>
              <strong>{o.label}</strong>
              <span>{o.sub}</span>
              {vis === o.id && (
                <span className="vis-check" aria-hidden>
                  <Px name="check" size={11} bevel={false} />
                </span>
              )}
            </button>
          ))}
        </div>
        {user && (
          <Link to={`/u/${user.username}`} className="pp-link vis-link">
            See your profile as others do <Px name="arrow" size={11} />
          </Link>
        )}
      </div>
      <p className="set-foot">
        <Px name="shield" size={12} bevel={false} /> Messages travel over TLS
        and are stored on your server. Passwords are kept by Supabase Auth when
        your server has it switched on.
      </p>
    </div>
  );
}

/* ---------- Server ---------- */

type Health =
  | { state: "checking" }
  | { state: "ok"; db: string; auth: string; ms: number }
  | { state: "down" };

function useHealth(skip: boolean) {
  const [h, setH] = useState<Health>({ state: "checking" });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (skip) return;
    let live = true;
    setH({ state: "checking" });
    const t0 = performance.now();
    fetch(`${API_URL}/health`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(
        (j) =>
          live &&
          setH({
            state: "ok",
            db: j.db ?? "postgres",
            auth: j.auth ?? "local",
            ms: Math.round(performance.now() - t0),
          }),
      )
      .catch(() => live && setH({ state: "down" }));
    return () => {
      live = false;
    };
  }, [skip, n]);
  return [h, () => setN((x) => x + 1)] as const;
}

function Server() {
  const s = useSettings();
  const [api, setApi] = useState(s.devUrls.api);
  const [ai, setAi] = useState(s.devUrls.ai);
  const [voice, setVoice] = useState(s.devUrls.voice);
  const demo = s.demoMode ?? ENV_USE_MOCKS;
  const [health, recheck] = useHealth(USE_MOCKS);
  const apply = (patch: Partial<typeof s>) => {
    s.set(patch);
    // config.ts reads overrides once at boot.
    setTimeout(() => location.reload(), 50);
  };
  const state = USE_MOCKS ? "demo" : health.state;
  return (
    <div className="section set-stack">
      <div className="srv" data-state={state}>
        <span className="srv-led" aria-hidden />
        <div className="srv-copy">
          <strong>
            {state === "demo"
              ? "Demo server in this tab"
              : state === "checking"
                ? "Checking your server"
                : state === "ok"
                  ? "Connected"
                  : "Can't reach your server"}
          </strong>
          <span className="m-mono">
            {USE_MOCKS ? "Sample data, resets on reload" : API_URL}
          </span>
        </div>
        {health.state === "ok" && !USE_MOCKS && (
          <div className="srv-chips">
            <span>
              {health.auth === "supabase" ? "Supabase Auth" : "Local sign-in"}
            </span>
            <span>
              {health.db === "postgres" ? "Postgres" : "Embedded Postgres"}
            </span>
            <span>{health.ms} ms</span>
          </div>
        )}
        {!USE_MOCKS && (
          <Btn
            tone="ghost"
            onClick={recheck}
            busy={health.state === "checking"}
          >
            Check again
          </Btn>
        )}
      </div>
      <div className="set-card">
        <Row
          icon="play"
          tone="peach"
          title="Demo mode"
          sub={
            demo
              ? "Running on sample data. Nothing leaves this browser."
              : "Connected to a real Mercury server."
          }
        >
          <Toggle
            label="Demo mode"
            on={demo}
            onChange={(v) => apply({ demoMode: v })}
          />
        </Row>
      </div>
      <form
        className="set-card srv-form"
        onSubmit={(e) => {
          e.preventDefault();
          apply({
            devUrls: { api: api.trim(), ai: ai.trim(), voice: voice.trim() },
          });
        }}
      >
        <div className="set-card-head">
          <b>Your own deployment</b>
          <span>
            Point Mercury at api.secrets running on your server, with Supabase
            for sign-in and storage.
          </span>
        </div>
        <label className="m-field">
          <span>API URL</span>
          <input
            className="m-input m-mono"
            value={api}
            onChange={(e) => setApi(e.target.value)}
            placeholder={ENV_URLS.api}
          />
        </label>
        <label className="m-field">
          <span>Agents URL</span>
          <input
            className="m-input m-mono"
            value={ai}
            onChange={(e) => setAi(e.target.value)}
            placeholder={ENV_URLS.ai}
          />
        </label>
        <label className="m-field">
          <span>Voice URL</span>
          <input
            className="m-input m-mono"
            value={voice}
            onChange={(e) => setVoice(e.target.value)}
            placeholder={ENV_URLS.voice}
          />
          <span className="hint">
            Leave blank to use the build defaults. Saving reloads the app.
          </span>
        </label>
        <div>
          <Btn type="submit">Save and reload</Btn>
        </div>
      </form>
    </div>
  );
}
