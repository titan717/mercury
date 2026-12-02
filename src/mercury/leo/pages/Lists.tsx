import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, BookText, Cable, EllipsisVertical, History, KeyRound, Layers, MessageCircle, Plus, Search, Trash2 } from "lucide-react";
import { ease, spring, useMotionOK } from "../../../lib/motion";
import { haptic } from "../../../lib/haptics";
import { uuid } from "../../../lib/id";
import { toast } from "../../../stores/toast";
import { Pressable } from "../../components/Pressable";
import { Sheet, useWide } from "../components/Chrome";
import { PixelAvatar } from "../components/marks";
import { LIBRARY, useLibrary, type LibraryKind } from "../library";
import { useLeo } from "../store";

function ListHeader({ title, onAdd, addLabel }: { title: string; onAdd?: () => void; addLabel?: string }) {
  const navigate = useNavigate();
  const wide = useWide();
  return (
    <header className="leo-list-head">
      {!wide && (
        <Pressable className="leo-icon-btn" aria-label="Back" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/leo"))}>
          <ArrowLeft size={24} strokeWidth={1.6} aria-hidden />
        </Pressable>
      )}
      <h1>{title}</h1>
      {onAdd && (
        <Pressable className="leo-icon-btn" aria-label={addLabel ?? "Add"} onClick={onAdd}>
          <Plus size={28} strokeWidth={1.5} aria-hidden />
        </Pressable>
      )}
    </header>
  );
}

function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="leo-search">
      <Search size={22} strokeWidth={1.6} aria-hidden />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

const rowMotion = (ok: boolean, i: number) => ({
  layout: true as const,
  initial: ok ? { opacity: 0, y: 14 } : false,
  animate: { opacity: 1, y: 0 },
  exit: ok ? { opacity: 0, x: -24, transition: { duration: 0.18 } } : { opacity: 0 },
  transition: { duration: 0.3, ease: ease.out, delay: Math.min(i, 8) * 0.04 },
});

function Kebab({ items }: { items: { label: string; icon: typeof Trash2; danger?: boolean; run: () => void }[] }) {
  const ok = useMotionOK();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", off);
    return () => window.removeEventListener("pointerdown", off);
  }, [open]);
  return (
    <div className="leo-kebab" ref={ref}>
      <Pressable className="leo-icon-btn" aria-label="More options" aria-expanded={open} onClick={(e) => (e.stopPropagation(), setOpen((o) => !o))}>
        <EllipsisVertical size={22} strokeWidth={2} aria-hidden />
      </Pressable>
      <AnimatePresence>
        {open && (
          <motion.div className="leo-popover leo-kebab-pop" role="menu" initial={ok ? { opacity: 0, scale: 0.7 } : { opacity: 0 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={spring.pop} style={{ transformOrigin: "calc(100% - 20px) 0" }}>
            {items.map((it) => (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                className={`leo-pop-item ${it.danger ? "is-danger" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  it.run();
                }}
              >
                <it.icon size={20} strokeWidth={1.5} aria-hidden />
                {it.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Empty({ icon, title, sub, action }: { icon: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  const ok = useMotionOK();
  return (
    <motion.div className="leo-empty" initial={ok ? { opacity: 0, y: 12 } : false} animate={{ opacity: 1, y: 0 }} transition={spring.soft}>
      <span className="leo-empty-icon">{icon}</span>
      <h2>{title}</h2>
      {sub && <p>{sub}</p>}
      {action}
    </motion.div>
  );
}

/* ---------- Agents (PDF p21) ---------- */

export function LeoAgents() {
  const ok = useMotionOK();
  const navigate = useNavigate();
  const agents = useLeo((s) => s.agents);
  const addAgent = useLeo((s) => s.addAgent);
  const removeAgent = useLeo((s) => s.removeAgent);
  const [tab, setTab] = useState<"all" | "mine">("all");
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", instructions: "" });

  const list = agents.filter((a) => (tab === "all" || a.mine) && (!q || `${a.name} ${a.description}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <div className="leo-screen leo-list">
      <ListHeader title="Agents" onAdd={() => setCreating(true)} addLabel="New agent" />

      <div className="leo-pills" role="tablist" aria-label="Agent filter">
        {(
          [
            ["all", "All"],
            ["mine", "My Agents"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`leo-pill ${tab === id ? "is-on" : ""}`} onClick={() => (haptic(), setTab(id))}>
            {tab === id && <motion.span layoutId="leo-pill-bg" className="leo-pill-bg" transition={spring.pop} aria-hidden />}
            <span>{label}</span>
          </button>
        ))}
      </div>

      <SearchField value={q} onChange={setQ} placeholder="Search agents" />

      <ul className="leo-rows">
        <AnimatePresence initial={true} mode="popLayout">
          {list.map((a, i) => (
            <motion.li key={a.id} {...rowMotion(ok, i)}>
              <div className="leo-row" role="button" tabIndex={0} onClick={() => navigate(`/leo/agents/${a.id}`)} onKeyDown={(e) => e.key === "Enter" && navigate(`/leo/agents/${a.id}`)}>
                <span className="leo-row-av">
                  <PixelAvatar seed={a.id} hue={a.hue} size={56} />
                </span>
                <span className="leo-row-body">
                  <span className="leo-row-name">{a.name}</span>
                  <span className="leo-row-desc">{a.description}</span>
                </span>
                <Kebab
                  items={[
                    { label: "Start chat", icon: MessageCircle, run: () => navigate(`/leo/agents/${a.id}`) },
                    ...(a.mine ? [{ label: "Delete agent", icon: Trash2, danger: true, run: () => (removeAgent(a.id), toast.info("Agent deleted")) }] : []),
                  ]}
                />
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {list.length === 0 && (
        <Empty
          icon={<PixelAvatar seed="empty" hue={30} size={48} />}
          title={tab === "mine" && !q ? "No agents yet" : "No agents found"}
          sub={tab === "mine" && !q ? "Make one with its own instructions and tools." : undefined}
          action={
            tab === "mine" && !q ? (
              <button type="button" className="leo-primary" onClick={() => setCreating(true)}>
                New agent
              </button>
            ) : undefined
          }
        />
      )}

      <Sheet open={creating} onClose={() => setCreating(false)} title="New agent">
        <form
          className="leo-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            const id = addAgent({ name: form.name.trim(), description: form.description.trim() || "Your custom agent.", instructions: form.instructions, hue: Math.floor(Math.random() * 360) });
            setForm({ name: "", description: "", instructions: "" });
            setCreating(false);
            toast.info("Agent created");
            navigate(`/leo/agents/${id}`);
          }}
        >
          <input className="leo-field" placeholder="Name" aria-label="Agent name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus maxLength={40} />
          <input className="leo-field" placeholder="What it does" aria-label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={90} />
          <textarea className="leo-field" placeholder="Instructions" aria-label="Instructions" rows={4} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          <button type="submit" className="leo-primary" disabled={!form.name.trim()}>
            Create agent
          </button>
        </form>
      </Sheet>
    </div>
  );
}

/* ---------- Connectors, Skills, Scheduled tasks, Knowledge base, Custom APIs ---------- */

const KIND_ICON: Record<LibraryKind, typeof Cable> = { connectors: Cable, skills: Layers, scheduled: History, knowledge: BookText, apis: KeyRound };
const SCHEDULES = ["Every day at 9:00", "Every Monday", "Every hour"];

function Monogram({ name, kind }: { name: string; kind: LibraryKind }) {
  const Icon = KIND_ICON[kind];
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span className="leo-mono" style={{ background: `hsl(${hue} 30% 18%)`, color: `hsl(${hue} 80% 78%)` }} aria-hidden>
      {kind === "connectors" || kind === "skills" ? name.slice(0, 1) : <Icon size={20} strokeWidth={1.6} />}
    </span>
  );
}

export function LeoLibrary({ kind }: { kind: LibraryKind }) {
  const ok = useMotionOK();
  const meta = LIBRARY[kind];
  const items = useLibrary((s) => s.items[kind]);
  const toggle = useLibrary((s) => s.toggle);
  const add = useLibrary((s) => s.add);
  const remove = useLibrary((s) => s.remove);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", meta: SCHEDULES[0] });
  const filePick = useRef<HTMLInputElement>(null);
  const Icon = KIND_ICON[kind];

  const list = items.filter((i) => !q || `${i.name} ${i.description}`.toLowerCase().includes(q.toLowerCase()));
  const canAdd = kind === "scheduled" || kind === "knowledge" || kind === "apis";

  function onAdd() {
    if (kind === "knowledge") filePick.current?.click();
    else setAdding(true);
  }

  return (
    <div className="leo-screen leo-list">
      <ListHeader title={meta.title} onAdd={canAdd ? onAdd : undefined} addLabel={meta.add} />
      <input
        ref={filePick}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          for (const f of Array.from(e.target.files ?? [])) add("knowledge", { name: f.name, description: `${Math.max(1, Math.round(f.size / 1e3))} KB · added just now` });
          if (e.target.files?.length) toast.info(`${e.target.files.length} file${e.target.files.length > 1 ? "s" : ""} added`);
          e.target.value = "";
        }}
      />

      {items.length > 0 && <SearchField value={q} onChange={setQ} placeholder={meta.search} />}

      <ul className="leo-rows">
        <AnimatePresence initial={true} mode="popLayout">
          {list.map((it, i) => (
            <motion.li key={it.id} {...rowMotion(ok, i)}>
              <div className="leo-row is-static">
                <Monogram name={it.name} kind={kind} />
                <span className="leo-row-body">
                  <span className="leo-row-name">{it.name}</span>
                  <span className="leo-row-desc">{it.meta ? `${it.meta} · ${it.description}` : it.description}</span>
                </span>
                <motion.button
                  type="button"
                  className={`leo-state ${it.on ? "is-on" : ""}`}
                  aria-pressed={it.on}
                  aria-label={`${it.name}: ${it.on ? meta.toggleOn : meta.toggleOff}`}
                  onClick={() => (haptic(), toggle(kind, it.id))}
                  whileTap={ok ? { scale: 0.92 } : undefined}
                  layout
                  transition={spring.pop}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span key={String(it.on)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.14 }}>
                      {it.on ? meta.toggleOn : meta.toggleOff}
                    </motion.span>
                  </AnimatePresence>
                </motion.button>
                {!it.builtin && <Kebab items={[{ label: "Remove", icon: Trash2, danger: true, run: () => remove(kind, it.id) }]} />}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {list.length === 0 && (
        <Empty
          icon={<Icon size={26} strokeWidth={1.5} />}
          title={q ? "Nothing matches" : meta.empty}
          sub={q ? undefined : meta.emptySub}
          action={
            !q && canAdd ? (
              <button type="button" className="leo-primary" onClick={onAdd}>
                {meta.add}
              </button>
            ) : undefined
          }
        />
      )}

      <Sheet open={adding} onClose={() => setAdding(false)} title={meta.add ?? "Add"}>
        <form
          className="leo-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            if (kind === "scheduled") add(kind, { name: form.name.trim(), description: form.description.trim() || "Runs in a new chat", meta: form.meta });
            else add(kind, { name: form.name.trim(), description: form.description.trim() || "https://", meta: `key ••••${uuid().slice(0, 4)}` });
            setForm({ name: "", description: "", meta: SCHEDULES[0] });
            setAdding(false);
            toast.info(kind === "scheduled" ? "Task scheduled" : "API added");
          }}
        >
          <input className="leo-field" placeholder={kind === "scheduled" ? "Task name" : "API name"} aria-label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          <input
            className="leo-field"
            placeholder={kind === "scheduled" ? "Prompt, e.g. Summarise new PRs" : "Base URL, e.g. https://api.example.com"}
            aria-label={kind === "scheduled" ? "Prompt" : "Base URL"}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          {kind === "scheduled" && (
            <div className="leo-choice" role="radiogroup" aria-label="Schedule">
              {SCHEDULES.map((s) => (
                <button key={s} type="button" role="radio" aria-checked={form.meta === s} className={`leo-choice-item ${form.meta === s ? "is-on" : ""}`} onClick={() => setForm({ ...form, meta: s })}>
                  {form.meta === s && <motion.span layoutId="leo-choice-bg" className="leo-choice-bg" transition={spring.pop} aria-hidden />}
                  <span>{s}</span>
                </button>
              ))}
            </div>
          )}
          <button type="submit" className="leo-primary" disabled={!form.name.trim()}>
            {meta.add}
          </button>
        </form>
      </Sheet>
    </div>
  );
}
