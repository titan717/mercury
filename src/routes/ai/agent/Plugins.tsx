import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Check, ChevronDown, ChevronRight, ChevronUp, Plus, Search, XCircle } from "lucide-react";
import { Toggle } from "../../../ui";
import { PLUGINS, SKILLS, type CatalogItem } from "../../../lib/ai/catalog";
import { ASSISTANT_NAME } from "../../../lib/ai/settings";
import { useAgent } from "../../../lib/ai/agent";
import { toast } from "../../../stores/toast";
import { BrandIcon } from "../BrandIcon";
import { AgentPage, Tile } from "./parts";

/**
 * Search (p13): items whose words start with any query word rank first; each section is then
 * topped up with related items you haven't installed, like the blueprint's "ship a full" results.
 */
export function searchItems(list: CatalogItem[], q: string, installed: Record<string, boolean>): CatalogItem[] {
  const words = q.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  if (!words.length) return list.filter((i) => `${i.name} ${i.desc}`.toLowerCase().includes(q.toLowerCase()));
  const score = (i: CatalogItem) => {
    const text = `${i.name} ${i.desc}`.toLowerCase();
    const toks = text.split(/[^a-z0-9]+/);
    return (text.includes(q.toLowerCase()) ? 5 : 0) + words.filter((w) => toks.some((t) => t.startsWith(w) && t.length - w.length <= 2)).length * (i.name.toLowerCase().includes(words[0]) ? 2 : 1);
  };
  const hits = list.map((i) => ({ i, s: score(i) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.i);
  if (!hits.length) return [];
  // Prefer related items from categories the hits don't already cover.
  const cats = new Set(hits.map((h) => h.category));
  const related = list.filter((i) => !hits.includes(i) && !(i.id in installed) && !i.recommended).sort((a, b) => Number(cats.has(a.category)) - Number(cats.has(b.category)));
  return [...hits, ...related].slice(0, Math.max(3, hits.length));
}

function ItemRow({ item, mode }: { item: CatalogItem; mode: "add" | "toggle" }) {
  const installed = useAgent((s) => s.installed);
  const { install, toggle } = useAgent.getState();
  const has = item.id in installed;
  const tone = item.icon === "notion" ? "notion" : item.icon === "stripe" ? "link" : undefined;
  return (
    <li className="a-item">
      <Tile tone={tone}>
        <BrandIcon name={item.icon} size={tone === "link" ? 26 : 36} />
      </Tile>
      <span className="a-item-txt">
        <span className="a-item-name truncate">{item.name}</span>
        <span className="a-item-desc">{item.desc}</span>
      </span>
      {mode === "toggle" ? (
        <Toggle checked={!!installed[item.id]} onChange={(v) => toggle(item.id, v)} label={`${item.name} ${installed[item.id] ? "on" : "off"}`} />
      ) : has ? (
        <span className="a-item-act is-done" aria-label={`${item.name} installed`} title="Installed">
          <Check size={23} />
        </span>
      ) : (
        <button
          type="button"
          className="a-item-act"
          aria-label={`Install ${item.name}`}
          onClick={() => {
            install(item.id);
            toast.success(`${item.name} installed`);
          }}
        >
          <Plus size={25} strokeWidth={1.8} />
        </button>
      )}
    </li>
  );
}

function Group({ title, items, mode, collapsible, link }: { title: string; items: CatalogItem[]; mode: "add" | "toggle"; collapsible?: boolean; link?: boolean }) {
  const [open, setOpen] = useState(true);
  if (!items.length) return null;
  return (
    <section className="a-group">
      {collapsible ? (
        <button type="button" className="a-group-head is-split" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {title} {open ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>
      ) : (
        <h2 className={`a-group-head ${link ? "is-link" : ""}`}>
          {title} {link && <ChevronRight size={20} />}
        </h2>
      )}
      {open && (
        <ul className="a-items">
          {items.map((i) => (
            <ItemRow key={i.id} item={i} mode={mode} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Plugins (blueprint p10–13): Plugins/Skills × Discover/Installed, plus search. */
export default function PluginsPage() {
  const loc = useLocation();
  const init = (loc.state ?? {}) as { tab?: "discover" | "installed"; kind?: "plugin" | "skill" };
  const [kind, setKind] = useState<"plugin" | "skill">(init.kind ?? "plugin");
  const [tab, setTab] = useState<"discover" | "installed">(init.tab ?? "discover");
  const [q, setQ] = useState("");
  const installed = useAgent((s) => s.installed);

  const search = q.trim().toLowerCase();
  const body = useMemo(() => {
    if (search) {
      const p = searchItems(PLUGINS, search, installed);
      const s = searchItems(SKILLS, search, installed);
      if (!p.length && !s.length) return <p className="a-empty">Nothing matches “{q.trim()}”. Try a tool name like GitHub or Notion.</p>;
      return (
        <>
          <Group title="Plugins" items={p} mode="add" />
          <Group title="Skills" items={s} mode="add" />
        </>
      );
    }
    const list = kind === "plugin" ? PLUGINS : SKILLS;
    if (tab === "installed") {
      const mine = list.filter((i) => i.id in installed);
      if (!mine.length) return <p className="a-empty">No {kind === "plugin" ? "plugins" : "skills"} installed yet. Find one in Discover.</p>;
      return <Group title={kind === "plugin" ? "Plugins" : "Skills"} items={mine} mode="toggle" collapsible />;
    }
    if (kind === "plugin") return <Group title="Recommended for you" items={PLUGINS.filter((p) => p.recommended)} mode="add" link />;
    const cats = [...new Set(SKILLS.map((s) => s.category))];
    return cats.map((c) => <Group key={c} title={c ?? "Other"} items={SKILLS.filter((s) => s.category === c)} mode="add" link />);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, kind, tab, installed]);

  return (
    <AgentPage title="Plugins" sub={`Extend what ${ASSISTANT_NAME} can do with custom plugin bundles`}>
      <label className="a-search">
        <Search size={22} strokeWidth={1.8} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search plugins, skills, and connectors…" aria-label="Search plugins, skills, and connectors" />
        {q && (
          <button type="button" aria-label="Clear search" onClick={() => setQ("")}>
            <XCircle size={22} strokeWidth={1.6} />
          </button>
        )}
      </label>
      {!search && (
        <div className="a-chips">
          <div role="radiogroup" aria-label="Type" className="a-chip-g">
            {(["plugin", "skill"] as const).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} className={`a-chip ${kind === k ? "is-on" : ""}`} onClick={() => setKind(k)}>
                {k === "plugin" ? "Plugins" : "Skills"}
              </button>
            ))}
          </div>
          <span className="a-chip-sep" aria-hidden />
          <div role="radiogroup" aria-label="View" className="a-chip-g">
            {(["discover", "installed"] as const).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={tab === k} className={`a-chip ${tab === k ? "is-on" : ""}`} onClick={() => setTab(k)}>
                {k === "discover" ? "Discover" : "Installed"}
              </button>
            ))}
          </div>
        </div>
      )}
      {body}
    </AgentPage>
  );
}
