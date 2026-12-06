import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Px, type PxName } from "./px";
import { Btn, Toggle, shortWhen, useTitle } from "./kit";
import { toast } from "../stores/toast";
import { useAiSettings } from "../lib/ai/settings";
import { useGithub, GITHUB_TOKEN_URL } from "../lib/agents/github";
import { useAdb, webUsbSupported, ANTIGEM_RELEASES } from "../lib/agents/adb";
import {
  AGENTS,
  PKG_LABEL,
  commandFor,
  detectPlatform,
  downloadInstaller,
  packagesFor,
  runHint,
  supported,
  type AgentId,
  type AgentSpec,
  type Platform,
} from "../lib/agents/installers";

type Tab = "agents" | "github" | "android";
const TABS: { id: Tab; label: string; icon: PxName }[] = [
  { id: "agents", label: "Coding agents", icon: "terminal" },
  { id: "github", label: "GitHub", icon: "branch" },
  { id: "android", label: "Android", icon: "android" },
];

const GLYPH: Record<AgentId, PxName> = {
  cursor: "cursor",
  codex: "brackets",
  opencode: "frame",
  antigravity: "rocket",
  claude: "asterisk",
};

const PLATFORMS: { id: Platform; label: string }[] = [
  { id: "unix", label: "macOS & Linux" },
  { id: "windows", label: "Windows" },
  { id: "termux", label: "Android · Termux" },
];

async function copy(text: string, what = "Command") {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Couldn’t reach the clipboard. Select the text and copy it instead.");
  }
}

export function PluginsPanel() {
  useTitle("Plugins · Agents");
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "agents") as Tab;
  const setTab = (t: Tab) => setParams((p) => (p.set("tab", t), p), { replace: true });
  const gh = useGithub();
  const adb = useAdb();
  const token = useAiSettings((s) => s.githubConnected || !!s.githubToken);
  const [picked, setPicked] = useState<AgentId[]>([]);

  useEffect(() => {
    if (token && useGithub.getState().phase === "idle") void useGithub.getState().connect();
  }, [token]);

  const idx = TABS.findIndex((t) => t.id === tab);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  return (
    <div className="m-page plug-page">
      <div className="plug-inner">
        <button type="button" className="plug-back m-only" onClick={() => nav("/ai")}>
          <Px name="back" size={14} /> Agents
        </button>
        <header className="plug-hero">
          <div className="plug-hero-copy">
            <span className="plug-kicker">
              <Px name="plug" size={13} /> Plugins
            </span>
            <h1>Your workshop</h1>
            <p>
              Hook up GitHub, plug in an Android phone and set up coding agents on your own machine. Nothing here runs
              until you press the button, and you can come back to any step later.
            </p>
          </div>
          <PlugStack gh={gh.phase === "connected"} phone={adb.phase === "connected"} agents={picked.length} />
        </header>

        <div className="plug-status" role="list">
          <StatusChip
            on={gh.phase === "connected"}
            busy={gh.phase === "checking"}
            icon="branch"
            label="GitHub"
            value={gh.profile ? `@${gh.profile.login}` : "Not connected"}
            onClick={() => setTab("github")}
          />
          <StatusChip
            on={adb.phase === "connected"}
            busy={adb.phase === "picking" || adb.phase === "authorizing"}
            icon="android"
            label="Android"
            value={adb.info ? adb.info.model : "No phone"}
            onClick={() => setTab("android")}
          />
          <StatusChip
            on={picked.length > 0}
            icon="terminal"
            label="Agents"
            value={picked.length ? `${picked.length} picked` : "Pick a few"}
            onClick={() => setTab("agents")}
          />
        </div>

        <div
          className="plug-tabs"
          role="tablist"
          aria-label="Plugins"
          style={{ "--i": idx, "--n": TABS.length } as CSSProperties}
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            const n = (idx + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length;
            setTab(TABS[n].id);
            tabRefs.current[n]?.focus();
          }}
        >
          <span className="plug-tab-ink" aria-hidden />
          {TABS.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => (tabRefs.current[i] = el)}
              type="button"
              role="tab"
              id={`plug-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`plug-panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              className="plug-tab"
              onClick={() => setTab(t.id)}
            >
              <Px name={t.icon} size={15} /> {t.label}
            </button>
          ))}
        </div>

        <section key={tab} className="plug-panel" role="tabpanel" id={`plug-panel-${tab}`} aria-labelledby={`plug-tab-${tab}`}>
          {tab === "agents" && <AgentsPanel picked={picked} setPicked={setPicked} />}
          {tab === "github" && <GithubPanel />}
          {tab === "android" && <AndroidPanel />}
        </section>
      </div>
    </div>
  );
}

/* ---------- Header art: three stacked voxel blocks that light up as you connect ---------- */

function PlugStack({ gh, phone, agents }: { gh: boolean; phone: boolean; agents: number }) {
  return (
    <div className="plug-stack" aria-hidden>
      <span className="ps-block" data-tone="lilac" data-on={agents > 0 || undefined} style={{ "--d": "0s" } as CSSProperties}>
        <Px name="terminal" size={22} />
      </span>
      <span className="ps-block" data-tone="sky" data-on={gh || undefined} style={{ "--d": "-1.2s" } as CSSProperties}>
        <Px name="branch" size={22} />
      </span>
      <span className="ps-block" data-tone="mint" data-on={phone || undefined} style={{ "--d": "-2.4s" } as CSSProperties}>
        <Px name="android" size={22} />
      </span>
      <span className="ps-shadow" />
    </div>
  );
}

function StatusChip(p: { on: boolean; busy?: boolean; icon: PxName; label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" role="listitem" className="plug-chip" data-on={p.on || undefined} data-busy={p.busy || undefined} onClick={p.onClick}>
      <span className="led" aria-hidden />
      <span className="plug-chip-label">{p.label}</span>
      <span className="plug-chip-value">{p.value}</span>
    </button>
  );
}

/* ---------- Coding agents ---------- */

function AgentsPanel({ picked, setPicked }: { picked: AgentId[]; setPicked: (v: AgentId[]) => void }) {
  const [platform, setPlatform] = useState<Platform>(() => detectPlatform());
  const usable = picked.filter((id) => supported(AGENTS.find((a) => a.id === id)!, platform));
  const pkgs = useMemo(() => packagesFor(usable, platform), [usable, platform]);
  const toggle = (id: AgentId) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);

  return (
    <>
      <div className="plug-row-head">
        <div>
          <h2>Coding agents</h2>
          <p>Pick the agents you want. Mercury writes one setup script with the packages they need, using each maker’s official installer.</p>
        </div>
        <div className="seg" role="radiogroup" aria-label="Your computer">
          {PLATFORMS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={platform === p.id} className="seg-btn" onClick={() => setPlatform(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="agent-grid">
        {AGENTS.map((a, i) => (
          <AgentCard key={a.id} a={a} i={i} platform={platform} on={picked.includes(a.id)} onToggle={() => toggle(a.id)} />
        ))}
      </div>

      <div className="pack-tray" data-open={usable.length > 0 || undefined} aria-live="polite">
        <div className="pack-tray-main">
          <div className="pack-cubes" aria-hidden>
            {usable.map((id) => (
              <span key={id} className="pack-cube" data-tone={AGENTS.find((a) => a.id === id)!.tone}>
                <Px name={GLYPH[id]} size={14} bevel={false} />
              </span>
            ))}
            {!usable.length && <span className="pack-cube pack-cube-empty" />}
          </div>
          <div className="pack-copy">
            <strong>
              {usable.length
                ? `${usable.length} agent${usable.length > 1 ? "s" : ""} for ${PLATFORMS.find((p) => p.id === platform)!.label}`
                : "Nothing picked yet"}
            </strong>
            <span className="pack-pkgs">
              {usable.length ? (
                <>
                  Includes{" "}
                  {pkgs.map((k, i) => (
                    <span key={k} className="pkg" style={{ "--k": i } as CSSProperties}>
                      {PKG_LABEL[k]}
                    </span>
                  ))}
                </>
              ) : (
                "Tap a card to add it. Take your time."
              )}
            </span>
          </div>
          <PackButton ids={usable} platform={platform} />
        </div>
        {usable.length > 0 && (
          <div className="pack-hint">
            <span>Then run</span>
            <code>{runHint(usable, platform)}</code>
            <button type="button" className="ib-mini" aria-label="Copy run command" onClick={() => copy(runHint(usable, platform))}>
              <Px name="copy" size={13} />
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function AgentCard({ a, i, platform, on, onToggle }: { a: AgentSpec; i: number; platform: Platform; on: boolean; onToggle: () => void }) {
  const ok = supported(a, platform);
  const cmd = commandFor(a, platform);
  return (
    <article className="agent-card" data-on={on || undefined} data-off={!ok || undefined} style={{ "--i": i } as CSSProperties}>
      <button
        type="button"
        className="agent-pick"
        aria-pressed={on}
        disabled={!ok && !on}
        onClick={onToggle}
        aria-label={`${on ? "Remove" : "Add"} ${a.name}`}
      >
        <span className="agent-tile" data-tone={a.tone}>
          <span className="agent-tile-face">
            <Px name={GLYPH[a.id]} size={26} />
          </span>
        </span>
        <span className="agent-check" aria-hidden>
          <Px name="check" size={12} bevel={false} />
        </span>
      </button>
      <div className="agent-body">
        <div className="agent-title">
          <h3>{a.name}</h3>
          <span className="agent-maker">{a.maker}</span>
        </div>
        <p>{a.blurb}</p>
        {ok ? (
          <div className="agent-cmd">
            <code>{cmd}</code>
            <button type="button" className="ib-mini" aria-label={`Copy ${a.name} install command`} onClick={() => copy(cmd!, `${a.name} command`)}>
              <Px name="copy" size={13} />
            </button>
          </div>
        ) : (
          <p className="agent-na">Not available for this platform yet.</p>
        )}
        <div className="agent-foot">
          <span className="m-mono">
            runs as <b>{a.bin}</b>
          </span>
          <a href={a.docs} target="_blank" rel="noreferrer">
            Docs <Px name="arrow" size={11} bevel={false} />
          </a>
        </div>
      </div>
      {ok && <PackButton ids={[a.id]} platform={platform} small />}
    </article>
  );
}

/** Download with a little "packing" moment: blocks drop into the box, then a check. */
function PackButton({ ids, platform, small }: { ids: AgentId[]; platform: Platform; small?: boolean }) {
  const [st, setSt] = useState<"idle" | "packing" | "done">("idle");
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const go = () => {
    if (!ids.length || st !== "idle") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setSt("packing");
    timers.current.push(
      window.setTimeout(() => {
        const name = downloadInstaller(ids, platform);
        setSt("done");
        toast.success(`${name} saved to your downloads`);
        timers.current.push(window.setTimeout(() => setSt("idle"), 2200));
      }, reduce ? 120 : 820),
    );
  };
  return (
    <button
      type="button"
      className={`pack-btn ${small ? "pack-btn-sm" : ""}`}
      data-st={st}
      disabled={!ids.length}
      onClick={go}
      aria-label={small ? `Download ${ids[0]} installer` : "Download setup script"}
    >
      <span className="pack-box" aria-hidden>
        <i />
        <i />
        <i />
        <span className="pack-box-lid" />
      </span>
      <span className="pack-label">
        {st === "packing" ? "Packing…" : st === "done" ? "Saved" : small ? "Download" : "Download setup"}
      </span>
    </button>
  );
}

/* ---------- GitHub ---------- */

function GithubPanel() {
  const gh = useGithub();
  const tools = useAiSettings((s) => s.tools);
  const set = useAiSettings((s) => s.set);
  const [val, setVal] = useState("");
  const [show, setShow] = useState(false);
  const [shake, setShake] = useState(0);

  const submit = async () => {
    if (!val.trim()) return;
    const ok = await useGithub.getState().connect(val);
    if (ok) {
      setVal("");
      toast.success("GitHub connected");
    } else setShake((n) => n + 1);
  };

  if (gh.phase === "connected" && gh.profile) {
    const p = gh.profile;
    return (
      <>
        <div className="gh-card">
          <img className="gh-ava" src={p.avatar_url} alt="" width={56} height={56} />
          <div className="gh-who">
            <strong>{p.name || p.login}</strong>
            <a href={p.html_url} target="_blank" rel="noreferrer" className="m-mono">
              @{p.login}
            </a>
            <span className="m-faint">{p.public_repos} public repositories</span>
          </div>
          <Btn tone="ghost" onClick={() => (void gh.disconnect().then(() => toast.info("GitHub disconnected. Mercury no longer holds the token.")))}>
            Disconnect
          </Btn>
        </div>
        <label className="plug-setting">
          <span>
            <strong>Let agents use GitHub</strong>
            <span>Agents can read repos, issues and pull requests. Anything that writes still asks you first.</span>
          </span>
          <Toggle on={tools.github} onChange={(v) => set({ tools: { ...tools, github: v } })} label="Let agents use GitHub" />
        </label>
        <h2 className="plug-sub">Recently pushed</h2>
        <ul className="gh-repos">
          {gh.repos.map((r, i) => (
            <li key={r.id} style={{ "--i": i } as CSSProperties}>
              <a href={r.html_url} target="_blank" rel="noreferrer">
                <span className="cube" data-tone={r.private ? "rose" : "sky"}>
                  <Px name={r.private ? "shield" : "folder"} size={15} />
                </span>
                <span className="gh-repo-name">{r.full_name}</span>
                {r.private && <span className="tag">Private</span>}
                <span className="gh-repo-meta m-mono">
                  {r.language ? `${r.language} · ` : ""}{shortWhen(r.pushed_at)}
                </span>
              </a>
            </li>
          ))}
          {!gh.repos.length && <li className="m-faint gh-none">This token can’t see any repositories yet.</li>}
        </ul>
      </>
    );
  }

  return (
    <div className="plug-steps">
      <Step n={1} title="Make a token on GitHub">
        <p>
          A fine-grained token lets you choose exactly which repositories Mercury can see. We pre-fill read access to code
          and write access to issues and pull requests; change anything you like.
        </p>
        <a className="m-btn m-btn-secondary" href={GITHUB_TOKEN_URL} target="_blank" rel="noreferrer">
          <Px name="key" size={14} /> Create token on GitHub
        </a>
      </Step>
      <Step n={2} title="Paste it here">
        <form
          className="gh-form"
          key={shake}
          data-shake={shake > 0 || undefined}
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="field-wrap">
            <input
              className="m-input"
              type={show ? "text" : "password"}
              autoComplete="off"
              spellCheck={false}
              placeholder="github_pat_…"
              aria-label="GitHub token"
              value={val}
              onChange={(e) => setVal(e.target.value)}
            />
            <button type="button" className="ib-mini" aria-label={show ? "Hide token" : "Show token"} onClick={() => setShow(!show)}>
              <Px name="eye" size={14} />
            </button>
          </div>
          <Btn tone="primary" type="submit" busy={gh.phase === "checking"} disabled={!val.trim()}>
            {gh.phase === "checking" ? "Checking…" : "Connect"}
          </Btn>
        </form>
        {gh.error && (
          <p className="plug-err" role="alert">
            {gh.error}
          </p>
        )}
        <p className="m-faint plug-fine">The token stays in this browser and is only sent to GitHub.</p>
      </Step>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="step" style={{ "--i": n } as CSSProperties}>
      <span className="step-n" aria-hidden>
        {n}
      </span>
      <div className="step-body">
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

/* ---------- Android over ADB ---------- */

const QUICK = [
  ["Model", "getprop ro.product.model"],
  ["Storage", "df -h /data"],
  ["Your apps", "pm list packages -3"],
  ["Uptime", "uptime"],
] as const;

function AndroidPanel() {
  const adb = useAdb();
  const [cmd, setCmd] = useState("");
  const [busy, setBusy] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const canUsb = webUsbSupported();

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [adb.log.length]);

  const run = async (c: string) => {
    if (!c.trim() || busy) return;
    setBusy(true);
    try {
      await adb.run(c.trim());
      setCmd("");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const phase = adb.phase;
  return (
    <>
      <div className="adb-stage" data-phase={phase}>
        <div className="adb-art" aria-hidden>
          <span className="adb-laptop">
            <Px name="terminal" size={26} />
          </span>
          <svg className="adb-cable" viewBox="0 0 120 24" preserveAspectRatio="none">
            <path d="M2 12 C 36 12, 40 4, 60 12 S 92 20, 118 12" />
          </svg>
          <span className="adb-phone">
            <span className="adb-screen">
              <Px name={phase === "connected" ? "check" : "android"} size={20} />
            </span>
          </span>
        </div>
        <div className="adb-copy" aria-live="polite">
          {phase === "connected" && adb.info ? (
            <>
              <h2>
                {adb.info.manufacturer} {adb.info.model}
              </h2>
              <p>Connected over USB. You can unplug any time.</p>
            </>
          ) : phase === "authorizing" ? (
            <>
              <h2>Check your phone</h2>
              <p>Tap “Allow” on “Allow USB debugging?”. Tick “Always allow from this computer” to skip this next time.</p>
            </>
          ) : phase === "picking" ? (
            <>
              <h2>Choose your phone</h2>
              <p>Pick it from the browser’s list. If it isn’t there, unlock it and check the cable carries data.</p>
            </>
          ) : (
            <>
              <h2>Plug in an Android phone</h2>
              <p>Mercury talks to it straight from this tab over ADB. No drivers, no desktop app.</p>
            </>
          )}
          {phase === "error" && adb.error && (
            <p className="plug-err" role="alert">
              {adb.error}
            </p>
          )}
          <div className="adb-actions">
            {phase === "connected" ? (
              <>
                <Btn onClick={() => void adb.refresh()}>
                  <Px name="repost" size={14} /> Refresh
                </Btn>
                <Btn tone="ghost" onClick={() => void adb.disconnect()}>
                  Disconnect
                </Btn>
              </>
            ) : (
              <Btn tone="primary" onClick={() => void adb.connect()} busy={phase === "picking" || phase === "authorizing"} disabled={!canUsb}>
                <Px name="plug" size={14} /> {phase === "error" ? "Try again" : "Connect phone"}
              </Btn>
            )}
          </div>
          {!canUsb && <p className="m-faint plug-fine">USB needs Chrome or Edge on a computer. Wireless steps are below.</p>}
        </div>
      </div>

      {phase === "connected" && adb.info ? (
        <>
          <dl className="adb-facts">
            {[
              ["Android", `${adb.info.android} · API ${adb.info.sdk}`],
              ["Chip", adb.info.abi || "Unknown"],
              ["Battery", adb.info.battery != null ? `${adb.info.battery}%` : "Unknown"],
              ["Serial", adb.info.serial],
            ].map(([k, v], i) => (
              <div key={k} style={{ "--i": i } as CSSProperties}>
                <dt>{k}</dt>
                <dd className="m-mono">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="antigem" data-on={adb.info.antigem || undefined}>
            <span className="cube" data-tone="peach">
              <Px name="rocket" size={18} />
            </span>
            <div>
              <strong>{adb.info.antigem ? "AntiGem is on this phone" : "Run agents on the phone with AntiGem"}</strong>
              <span>
                {adb.info.antigem
                  ? "Open it to run Cursor, Codex, OpenCode or Antigravity on-device."
                  : "AntiGem is an open-source Android app that runs the same coding agents in a local Linux shell."}
              </span>
            </div>
            {adb.info.antigem ? (
              <Btn tone="primary" onClick={() => void adb.openAntigem().then(() => toast.success("Opened AntiGem on your phone"))}>
                Open on phone
              </Btn>
            ) : (
              <a className="m-btn m-btn-primary" href={ANTIGEM_RELEASES} target="_blank" rel="noreferrer">
                <Px name="download" size={14} /> Get the APK
              </a>
            )}
          </div>

          <h2 className="plug-sub">Shell</h2>
          <div className="adb-quick">
            {QUICK.map(([l, c]) => (
              <button key={l} type="button" className="tpill" onClick={() => void run(c)} disabled={busy}>
                {l}
              </button>
            ))}
          </div>
          <div className="adb-term" ref={logRef}>
            {adb.log.map((l) => (
              <div key={l.at} className="adb-line">
                <span className="adb-ps">$</span> {l.cmd}
                <pre>{l.out || "(no output)"}</pre>
              </div>
            ))}
            {!adb.log.length && <p className="m-faint">Output from your phone shows up here.</p>}
          </div>
          <form
            className="adb-input"
            onSubmit={(e) => {
              e.preventDefault();
              void run(cmd);
            }}
          >
            <span className="adb-ps">$</span>
            <input className="m-input" value={cmd} onChange={(e) => setCmd(e.target.value)} placeholder="Type a shell command" aria-label="Shell command" spellCheck={false} />
            <Btn tone="primary" type="submit" busy={busy} disabled={!cmd.trim()}>
              Run
            </Btn>
          </form>
        </>
      ) : (
        <div className="plug-steps">
          <Step n={1} title="Turn on USB debugging">
            <p>
              On the phone: Settings → About phone → tap Build number seven times. Then Settings → System → Developer
              options → USB debugging.
            </p>
          </Step>
          <Step n={2} title="Plug in and connect">
            <p>Use a cable that carries data, unlock the phone, then press Connect phone above.</p>
          </Step>
          <Step n={3} title="Prefer wireless?">
            <p>Browsers can’t open network sockets, so pair from a terminal with Android platform-tools:</p>
            <Wireless />
          </Step>
        </div>
      )}
    </>
  );
}

function Wireless() {
  const [pair, setPair] = useState("");
  const [dev, setDev] = useState("");
  const ok = (v: string) => /^[\w.-]+:\d{2,5}$/.test(v.trim());
  return (
    <div className="adb-wireless">
      <label>
        <span>Pairing address</span>
        <input className="m-input m-mono" value={pair} onChange={(e) => setPair(e.target.value)} placeholder="192.168.1.20:37099" spellCheck={false} />
      </label>
      {ok(pair) && <CopyLine text={`adb pair ${pair.trim()}`} />}
      <label>
        <span>Device address</span>
        <input className="m-input m-mono" value={dev} onChange={(e) => setDev(e.target.value)} placeholder="192.168.1.20:5555" spellCheck={false} />
      </label>
      {ok(dev) && <CopyLine text={`adb connect ${dev.trim()}`} />}
      <p className="m-faint plug-fine">Both are shown under Developer options → Wireless debugging on your phone.</p>
    </div>
  );
}

function CopyLine({ text }: { text: string }) {
  return (
    <div className="agent-cmd">
      <code>{text}</code>
      <button type="button" className="ib-mini" aria-label={`Copy ${text}`} onClick={() => copy(text)}>
        <Px name="copy" size={13} />
      </button>
    </div>
  );
}
