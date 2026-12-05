import { appUrl } from "../root";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { api, apiRaw, errorMessage } from "../lib/api";
import { authError } from "../lib/authErrors";
import { isMissingRoute } from "../lib/missing";
import { useSession } from "../stores/session";
import { useSettings } from "../stores/settings";
import { toast } from "../stores/toast";
import { ENV_URLS, USE_MOCKS, ENV_USE_MOCKS } from "../config";
import { useChangelog } from "../lib/changelog";
import { Avatar, Btn, Dialog, Toggle, shortWhen, useTitle } from "./kit";
import { Px, type PxName } from "./px";

const SECTIONS = [
  ["profile", "Profile", "user", "How you show up to everyone else.", "lilac"],
  ["account", "Account", "key", "Username, email, password and your data.", "sky"],
  ["devices", "Devices", "shield", "Where you're signed in right now.", "mint"],
  ["preferences", "Preferences", "settings", "Small things that make Mercury feel like yours.", "peach"],
  ["notifications", "Notifications", "bell", "What can reach you, and when it should wait.", "rose"],
  ["privacy", "Privacy", "eye", "Who sees what about you.", "lilac"],
  ["server", "Server", "terminal", "Which Mercury server this app talks to.", "sky"],
] as const satisfies readonly (readonly [string, string, PxName, string, string])[];
type Section = (typeof SECTIONS)[number][0];

export function useSignOut() {
  const nav = useNavigate();
  return async () => {
    try {
      await api("POST /v1/auth/logout", { body: {} });
    } catch {
      /* the token may already be gone */
    }
    useSession.getState().clear();
    nav("/hello", { replace: true });
  };
}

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
              {clUnseen > 0 && <span className="cl-dot" aria-label="New changes" />}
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
  children,
}: {
  title: string;
  sub?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="set-row">
      <div className="row-main">
        <b>{title}</b>
        {sub && <span>{sub}</span>}
      </div>
      {children}
    </div>
  );
}

/* ---------- Profile ---------- */

function Profile() {
  const user = useSession((s) => s.user);
  const [name, setName] = useState(user?.display_name ?? "");
  const [about, setAbout] = useState(user?.about ?? "");
  const [status, setStatus] = useState(user?.status ?? "");
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const dirty =
    name !== user.display_name ||
    about !== (user.about ?? "") ||
    status !== (user.status ?? "");
  return (
    <form
      className="section form-grid"
      style={{ maxWidth: 520 }}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const u = await api("PATCH /v1/me", {
            body: {
              display_name: name.trim(),
              about: about.trim(),
              status: status.trim() || null,
            },
          });
          useSession.getState().setUser(u);
          toast.success("Profile saved");
        } catch (e2) {
          toast.error(errorMessage(e2));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Avatar user={user} size={56} />
        <div>
          <div style={{ fontWeight: 600, fontSize: 16 }}>
            {name || user.display_name}
          </div>
          <div className="m-mono m-faint">@{user.username}</div>
        </div>
      </div>
      <label className="m-field">
        <span>Display name</span>
        <input
          className="m-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={48}
        />
      </label>
      <label className="m-field">
        <span>Status</span>
        <input
          className="m-input"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          maxLength={80}
          placeholder="Heads down until 4"
        />
        <span className="hint">
          Shown next to your name in chats. {80 - status.length} characters
          left.
        </span>
      </label>
      <label className="m-field">
        <span>About</span>
        <textarea
          className="m-input"
          rows={3}
          value={about}
          onChange={(e) => setAbout(e.target.value)}
          maxLength={280}
          style={{ height: "auto", paddingTop: 8, resize: "vertical" }}
        />
      </label>
      <div>
        <Btn
          type="submit"
          tone="primary"
          busy={busy}
          disabled={!dirty || !name.trim()}
        >
          Save changes
        </Btn>
      </div>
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
        <Row title="Username" sub="Your handle can't be changed yet.">
          <span className="m-mono m-dim">@{user.username}</span>
        </Row>
        <Row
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
        <Row title="Password" sub="Changing it signs out your other devices.">
          <Btn onClick={() => setDlg("password")}>Change</Btn>
        </Row>
        <Row
          title="Export your data"
          sub="Profile, conversations, docks and notes as JSON."
        >
          <Btn onClick={() => void exportData()}>
            <Px name="download" size={14} /> Export
          </Btn>
        </Row>
        <Row title="Sign out" sub="Sign out on this device.">
          <Btn onClick={() => void signOut()}>
            <Px name="logout" size={14} /> Sign out
          </Btn>
        </Row>
      </div>
      <div
        className="set-card"
        style={{ marginTop: 16, borderColor: "rgba(244,80,94,.25)" }}
      >
        <Row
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
              <span className="cube sm" data-tone={d.current ? "mint" : "lilac"} aria-hidden>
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
  return (
    <div className="section set-card">
      <Row
        title="Enter sends"
        sub="When off, Enter adds a new line and ⌘ Enter sends."
      >
        <Toggle
          label="Enter sends"
          on={s.enterToSend}
          onChange={(v) => s.set({ enterToSend: v })}
        />
      </Row>
      <Row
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
        title="Reduce motion"
        sub="Turns off transitions and animated presence."
      >
        <Toggle
          label="Reduce motion"
          on={s.reduceMotion}
          onChange={(v) => s.set({ reduceMotion: v })}
        />
      </Row>
    </div>
  );
}

/* ---------- Notifications ---------- */

function Notifications() {
  const s = useSettings();
  const n = s.notif;
  const qh = s.quietHours;
  return (
    <div className="section">
      <div className="set-card">
        <Row title="Direct messages" sub="Notify me when someone messages me.">
          <Toggle
            label="Direct messages"
            on={n.messages}
            onChange={(v) => s.setNotif({ messages: v })}
          />
        </Row>
        <Row title="Docks" sub="Mentions and replies in docks.">
          <Toggle
            label="Docks"
            on={n.docks}
            onChange={(v) => s.setNotif({ docks: v })}
          />
        </Row>
        <Row title="Calls" sub="Ring when someone calls me.">
          <Toggle
            label="Calls"
            on={n.calls}
            onChange={(v) => s.setNotif({ calls: v })}
          />
        </Row>
        <Row title="Message previews" sub="Show message text in notifications.">
          <Toggle
            label="Message previews"
            on={n.previews}
            onChange={(v) => s.setNotif({ previews: v })}
          />
        </Row>
        <Row title="Sounds">
          <Toggle
            label="Sounds"
            on={n.sounds}
            onChange={(v) => s.setNotif({ sounds: v })}
          />
        </Row>
      </div>
      <div className="set-card" style={{ marginTop: 16 }}>
        <Row
          title="Quiet hours"
          sub="Mute everything except calls during these hours."
        >
          <Toggle
            label="Quiet hours"
            on={qh.enabled}
            onChange={(v) => s.set({ quietHours: { ...qh, enabled: v } })}
          />
        </Row>
        {qh.enabled && (
          <div className="set-row">
            <label className="m-field" style={{ flex: 1 }}>
              <span>From</span>
              <input
                className="m-input m-mono"
                type="time"
                value={qh.from}
                onChange={(e) =>
                  s.set({ quietHours: { ...qh, from: e.target.value } })
                }
              />
            </label>
            <label className="m-field" style={{ flex: 1 }}>
              <span>To</span>
              <input
                className="m-input m-mono"
                type="time"
                value={qh.to}
                onChange={(e) =>
                  s.set({ quietHours: { ...qh, to: e.target.value } })
                }
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Privacy ---------- */

function Privacy() {
  const s = useSettings();
  const p = s.privacy;
  return (
    <div className="section">
      <div className="set-card">
        <Row
          title="Read receipts"
          sub="Let people see when you've read their messages. Turning this off hides theirs from you too."
        >
          <Toggle
            label="Read receipts"
            on={p.readReceipts}
            onChange={(v) => s.setPrivacy({ readReceipts: v })}
          />
        </Row>
        <Row title="Typing indicator" sub="Show others when you're typing.">
          <Toggle
            label="Typing indicator"
            on={p.typing}
            onChange={(v) => s.setPrivacy({ typing: v })}
          />
        </Row>
        <Row title="Online status" sub="Show when you're active.">
          <Toggle
            label="Online status"
            on={p.onlineStatus}
            onChange={(v) => s.setPrivacy({ onlineStatus: v })}
          />
        </Row>
      </div>
      <p className="m-faint" style={{ fontSize: 12.5, marginTop: 14 }}>
        Messages travel over TLS and are stored on your server. End-to-end
        encryption is on the roadmap and not switched on yet.
      </p>
    </div>
  );
}

/* ---------- Server ---------- */

function Server() {
  const s = useSettings();
  const [api, setApi] = useState(s.devUrls.api);
  const [ai, setAi] = useState(s.devUrls.ai);
  const [voice, setVoice] = useState(s.devUrls.voice);
  const demo = s.demoMode ?? ENV_USE_MOCKS;
  const apply = (patch: Partial<typeof s>) => {
    s.set(patch);
    // config.ts reads overrides once at boot.
    setTimeout(() => location.reload(), 50);
  };
  return (
    <div className="section">
      <div className="set-card">
        <Row
          title="Demo mode"
          sub={
            demo
              ? "Running on in-memory sample data. Nothing leaves this browser."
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
      {!USE_MOCKS || !demo ? null : (
        <p className="m-faint" style={{ fontSize: 12.5 }}>
          Turn demo mode off to point the app at your own api.secrets
          deployment.
        </p>
      )}
      <form
        className="form-grid"
        style={{ marginTop: 20, maxWidth: 520 }}
        onSubmit={(e) => {
          e.preventDefault();
          apply({
            devUrls: { api: api.trim(), ai: ai.trim(), voice: voice.trim() },
          });
        }}
      >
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
