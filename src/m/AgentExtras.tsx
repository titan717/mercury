import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { AiProvider } from "@shared";
import { useAiSettings, DEFAULT_MODELS, FAST_MODELS, PROVIDER_LABEL, currentModel } from "../lib/ai/settings";
import { fetchModels, type ModelOption } from "../lib/ai/client";
import { useAiMemory } from "../lib/ai/memory";
import { Px } from "./px";
import { toast } from "../stores/toast";

const SKIP = /embed|aqa|imagen|veo|tts|audio|live|image-generation|learnlm|gemma-3n|robotics|computer-use/i;
const cache: Partial<Record<AiProvider, ModelOption[]>> = {};

/** Curated picks shown before (or instead of) the provider's own list. */
function curated(p: AiProvider): ModelOption[] {
  if (p === "gemini")
    return [
      { id: DEFAULT_MODELS.gemini, name: "Gemini Flash (newest)" },
      { id: "gemini-3.5-flash", name: "Gemini 3.5 Flash" },
      { id: FAST_MODELS.gemini, name: "Gemini Flash Lite (fastest)" },
      { id: "gemini-3.5-pro", name: "Gemini 3.5 Pro" },
    ];
  if (p === "openrouter")
    return [
      { id: "openrouter/auto", name: "Auto (OpenRouter picks)" },
      { id: "anthropic/claude-sonnet-4.5", name: "Claude Sonnet" },
      { id: "openai/gpt-5-mini", name: "GPT-5 mini" },
      { id: "google/gemini-3.5-flash", name: "Gemini 3.5 Flash" },
    ];
  return [{ id: "mock-1", name: "Demo agent" }];
}

const short = (id: string) => {
  const s = id.split("/").pop() ?? id;
  return s.length > 24 ? `${s.slice(0, 23)}…` : s;
};

/** Claude-style model switcher that lives in the chat composer. */
export function ModelSwitch() {
  const s = useAiSettings();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [list, setList] = useState<ModelOption[] | null>(null);
  const [loading, setLoading] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const providers: AiProvider[] = (["gemini", "openrouter", "mock"] as AiProvider[]).filter((p) => p === "mock" || p === s.provider || !!s.keys[p as "gemini" | "openrouter"]);
  const active = currentModel(s);
  const label = s.provider === "mock" ? "Demo" : s.modelChoice === "best" ? "Best" : short(active);

  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), setOpen(false));
    window.addEventListener("pointerdown", off);
    window.addEventListener("keydown", esc, true);
    setTimeout(() => search.current?.focus(), 30);
    return () => {
      window.removeEventListener("pointerdown", off);
      window.removeEventListener("keydown", esc, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open || s.provider === "mock") return;
    const p = s.provider;
    if (cache[p]) return setList(cache[p]!);
    const key = s.keys[p as "gemini" | "openrouter"];
    if (!key && p === "gemini") return setList(null);
    const ctrl = new AbortController();
    setLoading(true);
    fetchModels(p, key, ctrl.signal)
      .then((m) => {
        const clean = m.filter((x) => !SKIP.test(x.id));
        cache[p] = clean;
        setList(clean);
      })
      .catch(() => setList(null))
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [open, s.provider, s.keys]);

  const rows = useMemo(() => {
    const base = curated(s.provider);
    const extra = (list ?? []).filter((m) => !base.some((b) => b.id === m.id));
    const all = [...base, ...extra];
    const t = q.trim().toLowerCase();
    return t ? all.filter((m) => m.id.toLowerCase().includes(t) || m.name.toLowerCase().includes(t)) : all;
  }, [list, q, s.provider]);

  const pick = (id: string | "best") => {
    if (id === "best") s.set({ modelChoice: "best" });
    else s.set({ modelChoice: "pinned", models: { ...s.models, [s.provider]: id } });
    setOpen(false);
    toast.success(id === "best" ? "Grace picks the best model for each task" : `Now using ${short(id)}`);
  };

  return (
    <div className="mswitch" ref={box}>
      <button type="button" className="mswitch-btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)} title={`Model: ${active}`}>
        <Px name="spark" size={12} />
        <span>{label}</span>
        <Px name="up" size={10} className="mswitch-caret" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="mswitch-pop"
            role="dialog"
            aria-label="Choose a model"
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
          >
            {providers.length > 1 && (
              <div className="seg mswitch-prov" role="radiogroup" aria-label="Provider">
                {providers.map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={s.provider === p} aria-pressed={s.provider === p} onClick={() => (s.set({ provider: p }), setQ(""))}>
                    {p === "mock" ? "Demo" : PROVIDER_LABEL[p]}
                  </button>
                ))}
              </div>
            )}
            {s.provider !== "mock" && (
              <>
                <input ref={search} className="m-input mswitch-q" placeholder="Search models" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search models" />
                <div className="mswitch-list" role="listbox" aria-label="Models">
                  <button type="button" role="option" aria-selected={s.modelChoice === "best"} className="mswitch-row" onClick={() => pick("best")}>
                    <b>Best</b>
                    <span>Fast model for quick asks, strongest for deep work</span>
                    {s.modelChoice === "best" && <Px name="check" size={12} />}
                  </button>
                  {rows.map((m) => {
                    const on = s.modelChoice !== "best" && active === m.id;
                    return (
                      <button key={m.id} type="button" role="option" aria-selected={on} className="mswitch-row" onClick={() => pick(m.id)}>
                        <b>{m.name === m.id ? short(m.id) : m.name}</b>
                        <span className="m-mono">{m.id}</span>
                        {on && <Px name="check" size={12} />}
                      </button>
                    );
                  })}
                  {q.trim() && !rows.some((r) => r.id === q.trim()) && (
                    <button type="button" className="mswitch-row" onClick={() => pick(q.trim())}>
                      <b>Use “{q.trim()}”</b>
                      <span>Any model id your key can reach</span>
                    </button>
                  )}
                  {loading && <p className="mswitch-note">Loading your models…</p>}
                  {!loading && !list && s.provider === "gemini" && !s.keys.gemini && <p className="mswitch-note">Add a Gemini key in agent settings to see every model.</p>}
                </div>
              </>
            )}
            {s.provider === "mock" && <p className="mswitch-note">The demo agent answers without a key. Add a Gemini or OpenRouter key in agent settings for real models.</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** What Grace remembers, editable. */
export function MemoryList() {
  const facts = useAiMemory((m) => m.facts);
  const add = useAiMemory((m) => m.add);
  const remove = useAiMemory((m) => m.remove);
  const clear = useAiMemory((m) => m.clear);
  const [text, setText] = useState("");
  return (
    <div className="mem">
      <div className="mem-head">
        <b>Memory</b>
        <span>{facts.length ? `${facts.length} thing${facts.length > 1 ? "s" : ""} Grace knows about you` : "Nothing saved yet"}</span>
        {facts.length > 0 && (
          <button type="button" className="cn-btn" onClick={() => (clear(), toast.success("Memory cleared"))}>
            Clear all
          </button>
        )}
      </div>
      <form
        className="mem-add"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          add(text, "user");
          setText("");
        }}
      >
        <input className="m-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Add something, like “I work in Bengaluru time”" aria-label="Add a memory" maxLength={300} />
        <button type="submit" className="cn-btn" disabled={!text.trim()}>
          Add
        </button>
      </form>
      <ul className="mem-list">
        <AnimatePresence initial={false}>
          {facts.map((f) => (
            <motion.li key={f.id} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12, height: 0 }}>
              <span>{f.text}</span>
              <small>{f.source === "assistant" ? "Saved by Grace" : "You added"}</small>
              <button type="button" className="mem-x" aria-label={`Forget “${f.text}”`} onClick={() => remove(f.id)}>
                <Px name="close" size={11} />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
