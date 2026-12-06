import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Px, type PxName } from "../px";
import { Btn, Ib, Toggle, useTitle } from "../kit";
import { toast } from "../../stores/toast";
import { PLATFORM_LABEL, device, parsePairing, useDevice } from "../../lib/device/bridge";
import { AGENT_META, type ChatAgent } from "../../lib/device/agentChats";
import { askNotifications, useDevicePrefs } from "../../lib/device/prefs";
import { AGENT_ICON } from "./DeviceRun";

type Section = "device" | "tools" | "skills" | "rea" | "github" | "agents";

const SECTIONS: { id: Section; label: string; icon: PxName }[] = [
  { id: "device", label: "Device", icon: "link" },
  { id: "tools", label: "Tools", icon: "download" },
  { id: "agents", label: "Agents", icon: "spark" },
  { id: "skills", label: "Skills", icon: "bookmark" },
  { id: "rea", label: "REA", icon: "frame" },
  { id: "github", label: "GitHub", icon: "branch" },
];

export function DevicePage() {
  const { section = "device" } = useParams();
  const nav = useNavigate();
  const phase = useDevice((s) => s.phase);
  const sec = (SECTIONS.some((s) => s.id === section) ? section : "device") as Section;
  useTitle(`${SECTIONS.find((s) => s.id === sec)!.label} · Agents`);
  const needsDevice = sec !== "device" && sec !== "agents";
  return (
    <div className="d-page">
      <header className="pane-head">
        <Ib label="Back to agents" className="back" onClick={() => nav("/ai")}>
          <Px name="back" />
        </Ib>
        <div className="title-block">
          <h2>Your device</h2>
          <span className="sub">Where Claude Code, Codex and Cursor actually run</span>
        </div>
      </header>
      <nav className="d-tabs" aria-label="Device settings">
        {SECTIONS.map((s) => (
          <button key={s.id} type="button" className="d-tab" aria-current={s.id === sec ? "page" : undefined} onClick={() => nav(s.id === "device" ? "/ai/device" : `/ai/device/${s.id}`)}>
            <Px name={s.icon} size={12} />
            {s.label}
          </button>
        ))}
      </nav>
      <div className="d-page-body">
        <div className="d-page-col" key={sec}>
          {needsDevice && phase !== "online" ? (
            <NotPaired />
          ) : sec === "device" ? (
            <DeviceSection />
          ) : sec === "tools" ? (
            <ToolsSection />
          ) : sec === "skills" ? (
            <SkillsSection />
          ) : sec === "rea" ? (
            <ReaSection />
          ) : sec === "github" ? (
            <GithubSection />
          ) : (
            <AgentsSection />
          )}
        </div>
      </div>
    </div>
  );
}

function NotPaired() {
  const nav = useNavigate();
  const phase = useDevice((s) => s.phase);
  return (
    <div className="d-card d-center">
      <span className="cube" data-tone="sky" aria-hidden>
        <Px name="link" size={18} />
      </span>
      <h3>{phase === "offline" ? "Your device is offline" : phase === "unauthorized" ? "Pair your device again" : "No device paired yet"}</h3>
      <p className="m-faint">This page reads straight from the bridge on your device, so it needs a connection first.</p>
      <Btn tone="primary" onClick={() => nav("/ai/device")}>
        Go to pairing
      </Btn>
    </div>
  );
}

/* ---------------------------------------------------------------- pairing */

function Copyable({ cmd }: { cmd: string }) {
  return (
    <div className="d-cmd">
      <code>{cmd}</code>
      <Ib
        label="Copy command"
        onClick={() => {
          void navigator.clipboard?.writeText(cmd);
          toast.success("Copied");
        }}
      >
        <Px name="copy" />
      </Ib>
    </div>
  );
}

function DeviceSection() {
  const { url, phase, info, error, pair, forget, refresh, checkedAt } = useDevice();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (url) void refresh();
  }, [url, refresh]);

  const submit = async () => {
    const p = parsePairing(link.trim());
    if (!p) {
      toast.error("That doesn't look like a pairing link. It has #u= and t= in it.");
      return;
    }
    setBusy(true);
    const ok = await pair(p.url, p.token);
    setBusy(false);
    if (ok) {
      setLink("");
      toast.success("Paired");
    }
  };

  return (
    <>
      {url && (
        <section className="d-card d-device" data-phase={phase}>
          <div className="d-device-top">
            <span className="cube d-device-cube" data-tone={phase === "online" ? "mint" : phase === "checking" ? "sky" : "rose"} aria-hidden>
              <Px name={info?.platform === "termux" ? "android" : "terminal"} size={20} />
            </span>
            <div className="d-device-copy">
              <h3>{info?.name ?? "Your device"}</h3>
              <span className="d-device-state">
                <span className="d-dot" data-on={phase === "online" || undefined} data-warn={phase === "checking" || undefined} aria-hidden />
                {phase === "online" ? "Connected" : phase === "checking" ? "Checking" : phase === "unauthorized" ? "Token no longer accepted" : "Can't reach it right now"}
              </span>
            </div>
            <Ib label="Check again" onClick={() => void refresh()}>
              <Px name="repost" />
            </Ib>
          </div>
          {error && phase !== "online" && <p className="d-sheet-note" data-tone="bad">{error}</p>}
          {info && (
            <dl className="d-facts">
              <div>
                <dt>System</dt>
                <dd>{PLATFORM_LABEL[info.platform] ?? info.platform}</dd>
              </div>
              <div>
                <dt>Bridge</dt>
                <dd className="m-mono">v{info.bridge}</dd>
              </div>
              <div>
                <dt>Workspace</dt>
                <dd className="m-mono">{info.workspace}</dd>
              </div>
              <div>
                <dt>Terminal</dt>
                <dd>{info.terminal.backend === "none" ? "Not available" : `${info.terminal.backend}${info.terminal.tmux ? " + tmux" : ""}`}</dd>
              </div>
              <div>
                <dt>Address</dt>
                <dd className="m-mono">{url}</dd>
              </div>
              {checkedAt > 0 && (
                <div>
                  <dt>Checked</dt>
                  <dd>{new Date(checkedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</dd>
                </div>
              )}
            </dl>
          )}
          {info && (
            <div className="d-agent-strip">
              {info.agents.map((a) => (
                <span key={a.id} className="d-agent-pill" data-on={a.installed || undefined}>
                  <span className="d-dot" data-on={a.installed || undefined} aria-hidden />
                  {a.name}
                </span>
              ))}
            </div>
          )}
          <div className="d-card-foot">
            <Btn
              tone="ghost"
              onClick={() => {
                if (window.confirm("Forget this device? Your chats stay in Mercury; pair again to keep using them.")) forget();
              }}
            >
              Forget device
            </Btn>
          </div>
        </section>
      )}

      <section className="d-card">
        <h3 className="d-card-title">{url ? "Pair a different device" : "Pair your PC, VPS or phone"}</h3>
        <p className="m-faint d-card-lede">
          Agents run on a machine you own. Mercury talks to it through the Secrets AI bridge, so your code and logins never leave it. Take your time; nothing here changes your machine until you run the command.
        </p>
        <ol className="d-steps">
          <li>
            <span className="d-step-n" aria-hidden />
            <div>
              <strong>Install the bridge</strong>
              <span className="m-faint">Needs Node 20 or newer. On Android, run this inside Termux.</span>
              <Copyable cmd="npm install -g https://github.com/titan717/ai.secrets/releases/latest/download/secrets-ai.tgz" />
            </div>
          </li>
          <li>
            <span className="d-step-n" aria-hidden />
            <div>
              <strong>Start pairing</strong>
              <span className="m-faint">On this same computer, the plain command is enough. From a phone or another machine, add --tunnel for a private https address.</span>
              <Copyable cmd="secrets-ai pair" />
              <Copyable cmd="secrets-ai pair --tunnel" />
            </div>
          </li>
          <li>
            <span className="d-step-n" aria-hidden />
            <div>
              <strong>Open the link it prints</strong>
              <span className="m-faint">Or paste it here.</span>
              <div className="d-pair-row">
                <input
                  className="m-input"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void submit()}
                  placeholder="https://secretsgg.vercel.app/connect#u=…&t=…"
                  aria-label="Pairing link"
                />
                <Btn tone="primary" onClick={() => void submit()} disabled={!link.trim() || busy}>
                  {busy ? "Checking" : "Pair"}
                </Btn>
              </div>
            </div>
          </li>
        </ol>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- tools */

interface Tool {
  id: string;
  name: string;
  blurb: string;
  installed: boolean;
  version?: string;
  path?: string;
  docs: string;
  canInstall: boolean;
  login?: string;
}

interface Job {
  id: string;
  tool: string;
  kind: "install" | "update";
  state: "running" | "done" | "failed";
  log: string;
  size?: number;
}

const TOOL_LOOK: Record<string, [PxName, string]> = {
  claude: ["asterisk", "peach"],
  cursor: ["cursor", "sky"],
  codex: ["brackets", "lilac"],
  grok: ["bolt", "rose"],
  opencode: ["code", "mint"],
  dsh: ["search", "sky"],
  gemini: ["spark", "lilac"],
  gh: ["branch", "mint"],
  tmux: ["frame", "peach"],
  git: ["branch", "rose"],
};

function useJob(onDone: () => void) {
  const [job, setJob] = useState<Job | null>(null);
  const off = useRef(0);
  useEffect(() => {
    if (!job || job.state !== "running") return;
    const t = setInterval(async () => {
      try {
        const r = await device<{ job: Job & { size: number } }>("GET", `/v1/env/jobs/${job.id}?offset=${off.current}`);
        off.current = r.job.size;
        setJob((j) => (j ? { ...r.job, log: j.log + r.job.log } : j));
        if (r.job.state !== "running") {
          onDone();
          if (r.job.state === "done") toast.success(`${r.job.tool} is ready`);
          else toast.error(`${r.job.tool} didn't install. The log shows why.`);
        }
      } catch {
        /* keep polling */
      }
    }, 900);
    return () => clearInterval(t);
  }, [job?.id, job?.state, onDone]);
  const start = async (tool: string, kind: "install" | "update") => {
    try {
      const r = await device<{ job: Job }>("POST", `/v1/env/tools/${tool}/install`, { kind });
      off.current = r.job.log.length;
      setJob(r.job);
    } catch (e) {
      toast.error(String((e as Error).message));
    }
  };
  return { job, start, clear: () => setJob(null) };
}

function ToolsSection() {
  const nav = useNavigate();
  const [tools, setTools] = useState<Tool[] | null>(null);
  const [platform, setPlatform] = useState("");
  const load = useCallback(() => {
    device<{ platform: string; tools: Tool[] }>("GET", "/v1/env/tools")
      .then((r) => {
        setTools(r.tools);
        setPlatform(r.platform);
      })
      .catch((e) => toast.error(String((e as Error).message)));
  }, []);
  useEffect(load, [load]);
  const { job, start, clear } = useJob(load);
  const logRef = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [job?.log]);
  const ready = tools?.filter((t) => t.installed).length ?? 0;
  return (
    <>
      <section className="d-card">
        <div className="d-card-row">
          <div>
            <h3 className="d-card-title">Tools on this device</h3>
            <p className="m-faint d-card-lede">
              Everything below installs on {PLATFORM_LABEL[platform] ?? "your device"}, the same way you would by hand. {tools ? `${ready} of ${tools.length} ready.` : ""}
            </p>
          </div>
          <span className="d-meter" aria-hidden>
            <i style={{ width: tools ? `${(ready / Math.max(1, tools.length)) * 100}%` : "0%" }} />
          </span>
        </div>
        {!tools && <SkeletonList />}
        <div className="d-list">
          {tools?.map((t) => {
            const [icon, tone] = TOOL_LOOK[t.id] ?? ["bolt", "lilac"];
            const mine = job?.tool === t.id && job.state === "running";
            return (
              <div key={t.id} className="d-item" data-on={t.installed || undefined}>
                <span className="cube" data-tone={tone} aria-hidden>
                  <Px name={icon} size={14} />
                </span>
                <div className="d-item-copy">
                  <span className="d-item-title">
                    {t.name}
                    {t.installed ? <span className="d-tag" data-tone="ok">Ready</span> : <span className="d-tag">Not installed</span>}
                  </span>
                  <span className="d-item-sub">{t.installed ? <span className="m-mono">{t.version ?? t.path}</span> : t.blurb}</span>
                  {t.installed && t.login && <span className="d-item-sub">Sign in once: <code>{t.login}</code></span>}
                </div>
                <div className="d-item-act">
                  {t.installed && t.login && (
                    <Btn tone="ghost" onClick={() => nav(`/ai/term?program=shell`)}>
                      Sign in
                    </Btn>
                  )}
                  {t.canInstall ? (
                    <Btn tone={t.installed ? "ghost" : "secondary"} disabled={!!job && job.state === "running"} onClick={() => void start(t.id, t.installed ? "update" : "install")}>
                      {mine ? <span className="shimmer">Working</span> : t.installed ? "Update" : "Install"}
                    </Btn>
                  ) : (
                    !t.installed && (
                      <a className="m-btn m-btn-ghost" href={t.docs} target="_blank" rel="noreferrer">
                        How to install
                      </a>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      {job && (
        <section className="d-card d-job" data-state={job.state}>
          <div className="d-card-row">
            <h3 className="d-card-title">
              {job.kind === "install" ? "Installing" : "Updating"} {job.tool}
              <span className="d-tag" data-tone={job.state === "done" ? "ok" : job.state === "failed" ? "bad" : undefined}>
                {job.state === "running" ? "running" : job.state}
              </span>
            </h3>
            {job.state !== "running" && (
              <Ib label="Hide log" onClick={clear}>
                <Px name="close" />
              </Ib>
            )}
          </div>
          <pre ref={logRef} className="d-log">
            {job.log || "Starting…"}
          </pre>
        </section>
      )}
    </>
  );
}

function SkeletonList() {
  return (
    <div className="d-list" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="d-item">
          <span className="cube" data-tone="lilac" />
          <div className="d-item-copy">
            <span className="skel" style={{ width: `${40 + i * 9}%` }} />
            <span className="skel" style={{ width: `${60 - i * 5}%`, opacity: 0.6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- skills */

interface SkillEntry {
  name: string;
  description: string;
  path: string;
  enabled: boolean;
}
interface SkillRepo {
  id: string;
  repo: string;
  ref?: string;
  addedAt: number;
  updatedAt: number;
  skills: SkillEntry[];
}

function useSkills() {
  const [repos, setRepos] = useState<SkillRepo[] | null>(null);
  const [targets, setTargets] = useState<string[]>([]);
  const load = useCallback(() => {
    device<{ repos: SkillRepo[]; targets: string[] }>("GET", "/v1/skills")
      .then((r) => {
        setRepos(r.repos);
        setTargets(r.targets);
      })
      .catch((e) => toast.error(String((e as Error).message)));
  }, []);
  useEffect(load, [load]);
  const replace = (r: SkillRepo) => setRepos((xs) => (xs ? (xs.some((x) => x.id === r.id) ? xs.map((x) => (x.id === r.id ? r : x)) : [r, ...xs]) : [r]));
  return { repos, targets, load, replace, setRepos };
}

function SkillsSection() {
  const { repos, targets, replace, setRepos } = useSkills();
  const [repo, setRepo] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const add = async () => {
    const r = repo.trim();
    if (!r) return;
    setBusy("add");
    try {
      const out = await device<{ repo: SkillRepo }>("POST", "/v1/skills", { repo: r });
      replace(out.repo);
      setRepo("");
      toast.success(`Found ${out.repo.skills.length} ${out.repo.skills.length === 1 ? "skill" : "skills"}`);
    } catch (e) {
      toast.error(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      <section className="d-card">
        <h3 className="d-card-title">Skills from GitHub</h3>
        <p className="m-faint d-card-lede">
          A skill is a folder with a SKILL.md that teaches an agent one job. Add a repo and the bridge copies its skills to {targets.length ? targets.map((t, i) => <code key={t}>{i ? ", " : ""}{t}</code>) : "your agents' skill folders"}.
        </p>
        <div className="d-pair-row">
          <input className="m-input" value={repo} onChange={(e) => setRepo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void add()} placeholder="owner/repo" aria-label="GitHub repo" />
          <Btn tone="primary" onClick={() => void add()} disabled={!repo.trim() || busy === "add"}>
            {busy === "add" ? <span className="shimmer">Finding</span> : (<><Px name="search" /> Find</>)}
          </Btn>
        </div>
      </section>
      {!repos && <SkeletonList />}
      {repos?.map((r) => (
        <section key={r.id} className="d-card">
          <div className="d-card-row">
            <div>
              <h3 className="d-card-title m-mono">{r.repo}</h3>
              <span className="d-item-sub">
                {r.skills.filter((s) => s.enabled).length} of {r.skills.length} on · updated {new Date(r.updatedAt).toLocaleDateString()}
              </span>
            </div>
            <div className="d-item-act">
              <Btn
                tone="ghost"
                disabled={busy === r.id}
                onClick={async () => {
                  setBusy(r.id);
                  try {
                    replace((await device<{ repo: SkillRepo }>("POST", `/v1/skills/${r.id}/update`)).repo);
                    toast.success("Up to date");
                  } catch (e) {
                    toast.error(String((e as Error).message));
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {busy === r.id ? <span className="shimmer">Updating</span> : "Update"}
              </Btn>
              <Ib
                label={`Remove ${r.repo}`}
                onClick={async () => {
                  if (!window.confirm(`Remove ${r.repo} and its skills from your device?`)) return;
                  await device("DELETE", `/v1/skills/${r.id}`).catch((e) => toast.error(String(e.message)));
                  setRepos((xs) => xs?.filter((x) => x.id !== r.id) ?? null);
                }}
              >
                <Px name="trash" />
              </Ib>
            </div>
          </div>
          <div className="d-list">
            {r.skills.map((s) => (
              <div key={s.name} className="d-item" data-on={s.enabled || undefined}>
                <div className="d-item-copy">
                  <span className="d-item-title">{s.name}</span>
                  <span className="d-item-sub">{s.description || s.path}</span>
                </div>
                <Toggle
                  on={s.enabled}
                  label={`Use ${s.name}`}
                  onChange={async (v) => {
                    try {
                      replace((await device<{ repo: SkillRepo }>("PATCH", `/v1/skills/${r.id}`, { skill: s.name, enabled: v })).repo);
                    } catch (e) {
                      toast.error(String((e as Error).message));
                    }
                  }}
                />
              </div>
            ))}
            {!r.skills.length && <p className="d-sheet-note">This repo has no SKILL.md files.</p>}
          </div>
        </section>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- REA */

const REA_REPO = "antigem/antigem_plugins";

function ReaSection() {
  const { repos, replace } = useSkills();
  const [busy, setBusy] = useState(false);
  const rea = repos?.find((r) => r.repo.toLowerCase() === REA_REPO);
  const on = rea?.skills.filter((s) => s.enabled).length ?? 0;
  const total = rea?.skills.length ?? 0;
  const install = async (update: boolean) => {
    setBusy(true);
    try {
      const out = update && rea ? await device<{ repo: SkillRepo }>("POST", `/v1/skills/${rea.id}/update`) : await device<{ repo: SkillRepo }>("POST", "/v1/skills", { repo: REA_REPO });
      replace(out.repo);
      toast.success(update ? "REA files are current" : "REA is set up");
    } catch (e) {
      toast.error(String((e as Error).message));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <section className="d-card d-rea">
        <div className="d-device-top">
          <span className="cube d-device-cube" data-tone="peach" aria-hidden>
            <Px name="frame" size={20} />
          </span>
          <div className="d-device-copy">
            <h3>REA, reverse engineering for agents</h3>
            <span className="d-item-sub">Lets Claude Code and OpenCode take apart APKs, binaries and web bundles you're allowed to study, then rebuild what they learn.</span>
          </div>
        </div>
        <dl className="d-facts">
          <div>
            <dt>Setup files</dt>
            <dd className="m-mono">{REA_REPO}@main</dd>
          </div>
          <div>
            <dt>Parts</dt>
            <dd>{rea ? `${on} of ${total} on` : "Not installed"}</dd>
          </div>
          {rea && (
            <div>
              <dt>Updated</dt>
              <dd>{new Date(rea.updatedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</dd>
            </div>
          )}
        </dl>
        {rea && (
          <span className="d-meter" aria-hidden>
            <i style={{ width: `${total ? (on / total) * 100 : 0}%` }} />
          </span>
        )}
        <div className="d-card-foot">
          {rea ? (
            <>
              <Btn tone="ghost" disabled={busy} onClick={() => void install(true)}>
                {busy ? <span className="shimmer">Checking</span> : "Check for update"}
              </Btn>
              <Btn tone="secondary" disabled={busy} onClick={() => void install(false)}>
                <Px name="download" /> Download again
              </Btn>
            </>
          ) : (
            <Btn tone="primary" disabled={busy} onClick={() => void install(false)}>
              {busy ? <span className="shimmer">Installing</span> : (<><Px name="download" /> Install REA</>)}
            </Btn>
          )}
        </div>
      </section>
      {rea && (
        <section className="d-card">
          <h3 className="d-card-title">Install</h3>
          <div className="d-list">
            {rea.skills.map((s) => (
              <div key={s.name} className="d-item" data-on={s.enabled || undefined}>
                <span className="d-check" data-on={s.enabled || undefined} aria-hidden>
                  <Px name="check" size={9} />
                </span>
                <div className="d-item-copy">
                  <span className="d-item-title">{s.name}</span>
                  <span className="d-item-sub">{s.description}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- GitHub */

interface GhStatus {
  gh: { installed: boolean; version?: string; path?: string };
  account?: { login: string; host: string; scopes: string[]; protocol?: string; gitUsesLogin: boolean };
  identity: { name?: string; email?: string };
  runsOn: string;
}

function GithubSection() {
  const nav = useNavigate();
  const [st, setSt] = useState<GhStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const load = useCallback(() => {
    device<GhStatus>("GET", "/v1/env/github")
      .then((r) => {
        setSt(r);
        setName(r.identity.name ?? "");
        setEmail(r.identity.email ?? "");
      })
      .catch((e) => setErr(String((e as Error).message)));
  }, []);
  useEffect(load, [load]);
  if (err) return <div className="d-card"><p className="d-sheet-note" data-tone="bad">{err}</p></div>;
  if (!st) return <SkeletonList />;
  const dirty = name !== (st.identity.name ?? "") || email !== (st.identity.email ?? "");
  return (
    <>
      <section className="d-card">
        <div className="d-device-top">
          <span className="cube d-device-cube" data-tone={st.account ? "mint" : "lilac"} aria-hidden>
            <Px name="branch" size={20} />
          </span>
          <div className="d-device-copy">
            <h3>{st.account ? st.account.login : "GitHub isn't signed in"}</h3>
            <span className="d-item-sub">{st.account ? `${st.account.host}${st.account.protocol ? ` over ${st.account.protocol}` : ""}` : "Agents use the GitHub CLI on your device to push, open PRs and read issues."}</span>
          </div>
          <Ib label="Check again" onClick={load}>
            <Px name="repost" />
          </Ib>
        </div>
        <dl className="d-facts">
          <div>
            <dt>gh</dt>
            <dd className="m-mono">{st.gh.installed ? st.gh.version : "Not installed"}</dd>
          </div>
          <div>
            <dt>Runs on</dt>
            <dd>{st.runsOn}</dd>
          </div>
          {st.account && (
            <>
              <div>
                <dt>Token scopes</dt>
                <dd className="m-mono">{st.account.scopes.join(", ") || "none listed"}</dd>
              </div>
              <div>
                <dt>git uses this login</dt>
                <dd>{st.account.gitUsesLogin ? "Yes" : "No"}</dd>
              </div>
            </>
          )}
        </dl>
        <div className="d-card-foot">
          {!st.gh.installed ? (
            <Btn tone="primary" onClick={() => nav("/ai/device/tools")}>
              <Px name="download" /> Install gh
            </Btn>
          ) : st.account ? (
            <Btn tone="ghost" onClick={() => nav("/ai/term?program=shell")}>
              Sign out in a terminal
            </Btn>
          ) : (
            <Btn tone="primary" onClick={() => nav("/ai/term?program=shell")}>
              <Px name="terminal" /> Sign in with gh auth login
            </Btn>
          )}
        </div>
      </section>
      <section className="d-card">
        <h3 className="d-card-title">Commit identity</h3>
        <p className="m-faint d-card-lede">The name and email on commits your agents make. Saved to git's global config on the device.</p>
        <div className="d-form">
          <label>
            <span>user.name</span>
            <input className="m-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          </label>
          <label>
            <span>user.email</span>
            <input className="m-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" type="email" />
          </label>
        </div>
        <div className="d-card-foot">
          <Btn
            tone="primary"
            disabled={!dirty || !name.trim() || !/.+@.+/.test(email)}
            onClick={async () => {
              try {
                await device("PUT", "/v1/env/github/identity", { name: name.trim(), email: email.trim() });
                toast.success("Saved");
                load();
              } catch (e) {
                toast.error(String((e as Error).message));
              }
            }}
          >
            Save identity
          </Btn>
        </div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- agents + notifications */

function AgentsSection() {
  const p = useDevicePrefs();
  const info = useDevice((s) => s.info);
  const [perm, setPerm] = useState(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  const needPerm = async (v: boolean, key: "notifyNeeds" | "notifyDone") => {
    if (v) {
      const ok = await askNotifications();
      setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
      if (!ok) toast.warn("Your browser is blocking notifications for Mercury. Allow them in site settings.");
    }
    p.set({ [key]: v });
  };
  const agents: (ChatAgent | "terminal")[] = ["claude", "codex", "cursor", "terminal"];
  return (
    <>
      <section className="d-card">
        <h3 className="d-card-title">Agents you use</h3>
        <p className="m-faint d-card-lede">Turned-off agents are hidden when you start something new. Nothing is uninstalled.</p>
        <div className="d-list">
          {agents.map((a) => {
            const meta = a === "terminal" ? { name: "Terminal agents", blurb: "Grok Build, OpenCode, Gemini, DeepSeek Harness and Antigravity in a terminal", tone: "mint" } : AGENT_META[a];
            const inst = a === "terminal" ? undefined : info?.agents.find((x) => x.id === a)?.installed;
            return (
              <div key={a} className="d-item" data-on={p.enabled[a] || undefined}>
                <span className="cube" data-tone={meta.tone} aria-hidden>
                  <Px name={a === "terminal" ? "terminal" : AGENT_ICON[a]} size={14} />
                </span>
                <div className="d-item-copy">
                  <span className="d-item-title">
                    {meta.name}
                    {inst !== undefined && <span className="d-tag" data-tone={inst ? "ok" : undefined}>{inst ? "Installed" : "Not installed"}</span>}
                  </span>
                  <span className="d-item-sub">{meta.blurb}</span>
                </div>
                <Toggle on={p.enabled[a]} label={`Use ${meta.name}`} onChange={(v) => p.set({ enabled: { ...p.enabled, [a]: v } })} />
              </div>
            );
          })}
        </div>
      </section>
      <section className="d-card">
        <h3 className="d-card-title">Global context</h3>
        <p className="m-faint d-card-lede">Added to the first message of every new device chat. Good for how you like to work.</p>
        <textarea className="m-input d-textarea" rows={4} value={p.globalContext} onChange={(e) => p.set({ globalContext: e.target.value })} placeholder="I use pnpm. Keep diffs small and explain risky changes before making them." />
      </section>
      <section className="d-card">
        <h3 className="d-card-title">Notifications</h3>
        {perm === "denied" && <p className="d-sheet-note" data-tone="bad">Notifications are blocked for this site. Allow them in your browser's site settings to get alerts.</p>}
        <div className="d-list">
          <PrefRow title="Notify when it needs you" sub="Approvals and questions, so a run never waits silently" on={p.notifyNeeds} onChange={(v) => void needPerm(v, "notifyNeeds")} />
          <PrefRow title="Notify when it finishes" sub="A quiet alert when a run ends while Mercury is in the background" on={p.notifyDone} onChange={(v) => void needPerm(v, "notifyDone")} />
          <PrefRow title="Vibrate when finished" sub="On phones that support it" on={p.vibrate} onChange={(v) => p.set({ vibrate: v })} />
          <PrefRow title="In-app banner" sub="A small note when another chat needs you while you're elsewhere in Mercury" on={p.banner} onChange={(v) => p.set({ banner: v })} />
        </div>
      </section>
    </>
  );
}

function PrefRow({ title, sub, on, onChange }: { title: string; sub: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="d-item" data-on={on || undefined}>
      <div className="d-item-copy">
        <span className="d-item-title">{title}</span>
        <span className="d-item-sub">{sub}</span>
      </div>
      <Toggle on={on} label={title} onChange={onChange} />
    </div>
  );
}
