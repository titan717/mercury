import { useEffect, useState } from "react";
import { CHANGELOG_ENTRIES } from "../../../../src/lib/changelogData";
import { enterApp } from "../lib/site";
import { Icon } from "./Icon";

/* ---------------------------------------------------------------- Keys */

const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = MAC ? "⌘" : "Ctrl";

const COMBOS: { keys: string[]; label: string; match: (e: KeyboardEvent) => boolean }[] = [
  { keys: [MOD, "K"], label: "Search everything", match: (e) => (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" },
  { keys: ["N"], label: "New message", match: (e) => e.key.toLowerCase() === "n" && !e.metaKey && !e.ctrlKey },
  { keys: ["G", "D"], label: "Go to Docks", match: (e) => e.key.toLowerCase() === "d" },
  { keys: ["Esc"], label: "Close anything", match: (e) => e.key === "Escape" },
];

const JUMPS = [
  ["Messages", "#messages"],
  ["Docks", "#docks"],
  ["Grace", "#grace"],
  ["Changelog", "#changelog"],
  ["Run your own", "#self-host"],
] as const;

export function Keys() {
  const [hit, setHit] = useState<number | null>(null);
  const [palette, setPalette] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA";
      const i = COMBOS.findIndex((c) => c.match(e));
      if (i === 0) {
        e.preventDefault();
        setPalette((p) => !p);
        setQ("");
      }
      if (i === 3) setPalette(false);
      if (i >= 0 && (!typing || i === 0 || i === 3)) {
        setHit(i);
        setTimeout(() => setHit((h) => (h === i ? null : h)), 420);
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  const list = JUMPS.filter(([l]) => l.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <ul className="keys">
        {COMBOS.map((c, i) => (
          <li key={c.label} className={hit === i ? "hit" : ""}>
            <span className="caps">
              {c.keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </span>
            <span>{c.label}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-quiet keys-try" onClick={() => setPalette(true)}>
        Press {MOD} K, or tap here
      </button>
      {palette && (
        <div className="pal-scrim" onClick={() => setPalette(false)}>
          <div className="pal" role="dialog" aria-label="Jump to" onClick={(e) => e.stopPropagation()}>
            <div className="pal-in">
              <Icon.search />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Jump to a section"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && list[0]) {
                    setPalette(false);
                    document.querySelector(list[0][1])?.scrollIntoView({ behavior: "smooth" });
                  }
                }}
              />
              <kbd>Esc</kbd>
            </div>
            <ul>
              {list.map(([l, h], i) => (
                <li key={h}>
                  <button
                    type="button"
                    className={i === 0 ? "first" : ""}
                    onClick={() => {
                      setPalette(false);
                      document.querySelector(h)?.scrollIntoView({ behavior: "smooth" });
                    }}
                  >
                    {l}
                    <Icon.arrow />
                  </button>
                </li>
              ))}
              {!list.length && <li className="pal-empty">Nothing called that. Try “docks”.</li>}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- Changelog */

const KIND = { new: "New", improved: "Better", fixed: "Fixed" } as const;

export function ChangelogTeaser() {
  return (
    <div className="cl-grid">
      {CHANGELOG_ENTRIES.slice(0, 2).map((e, i) => (
        <article key={e.id} className="cl-card reveal" style={{ ["--d" as string]: `${i * 90}ms` }}>
          <header>
            <time dateTime={e.date}>{new Date(`${e.date}T12:00:00`).toLocaleDateString("en", { month: "short", day: "numeric" })}</time>
            <span>v{e.version}</span>
          </header>
          <h3>{e.title}</h3>
          <ul>
            {e.items.slice(0, 4).map((it) => (
              <li key={it.title}>
                <span className={`k k-${it.kind}`}>{KIND[it.kind]}</span>
                {it.title}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Self-host */

const CMD = `git clone https://github.com/titan717/api.secrets
cd api.secrets && docker build -t mercury-api .
docker run -p 8080:8080 -e JWT_SECRET=$(openssl rand -hex 32) mercury-api`;

export function SelfHost() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="code">
      <div className="code-bar">
        <span>Terminal</span>
        <button
          type="button"
          className={copied ? "done" : ""}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(CMD);
            } catch {
              /* blocked */
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
        >
          {copied ? <Icon.check /> : <Icon.copy />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        {CMD.split("\n").map((l) => (
          <span key={l}>
            <i>$</i> {l}
            {"\n"}
          </span>
        ))}
      </pre>
    </div>
  );
}

export function OpenApp({ children, route = "", primary }: { children: string; route?: string; primary?: boolean }) {
  return (
    <button type="button" className={`btn ${primary ? "btn-primary" : "btn-quiet"}`} onClick={() => enterApp(route)}>
      {children}
    </button>
  );
}
