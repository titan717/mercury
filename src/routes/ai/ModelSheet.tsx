import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Lock } from "lucide-react";
import { Modal, Spinner } from "../../ui";
import { fetchModels, type ModelOption } from "../../lib/ai/client";
import { BEST_MODEL, MODELS } from "../../lib/ai/catalog";
import { DEFAULT_MODELS, PROVIDER_LABEL, useAiSettings } from "../../lib/ai/settings";
import { BrandIcon } from "./BrandIcon";

/** The Secrets mark drawn as a line glyph, like the blueprint's "Best" icon. */
function BestGlyph() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden>
      <path d="M12 2.5v19M4 6.5l8 5 8-5M4 6.5v9l8 6 8-6v-9M4 15.5l8-5 8 5" />
    </svg>
  );
}

/** Models sheet (blueprint p6–7): Best, then the catalog. Locked on the Free plan; tapping a lock opens Apex. */
export function ModelSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const s = useAiSettings();
  const locked = s.plan !== "apex";
  const isMock = s.provider === "mock";
  const key = s.provider === "mock" ? "" : s.keys[s.provider];
  const [own, setOwn] = useState<ModelOption[]>([]);
  const [loading, setLoading] = useState(false);

  // With your own Gemini/OpenRouter key, the provider's live list is shown under the catalog.
  useEffect(() => {
    if (!open || isMock || !key) return setOwn([]);
    const ctrl = new AbortController();
    setLoading(true);
    fetchModels(s.provider, key, ctrl.signal)
      .then(setOwn)
      .catch(() => !ctrl.signal.aborted && setOwn([]))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [open, isMock, s.provider, key]);

  const best = isMock ? s.pick === null : s.modelChoice === "best";
  const chooseBest = () => {
    s.set({ pick: null, modelChoice: "best" });
    onClose();
  };
  const choose = (id: string) => {
    if (locked) {
      onClose();
      nav("/ai/apex");
      return;
    }
    s.set({ pick: id, ...(isMock ? {} : { modelChoice: "best" as const }) });
    onClose();
  };
  const pinned = s.models[s.provider] || DEFAULT_MODELS[s.provider];

  return (
    <Modal open={open} onClose={onClose} title="Models" className="g-sheet g-models">
      <button type="button" className={`g-model-best ${best ? "is-on" : ""}`} onClick={chooseBest} aria-pressed={best}>
        <span className="g-model-ico">
          <BestGlyph />
        </span>
        <span className="grow">
          <span className="g-model-name">{BEST_MODEL.name}</span>
          <span className="g-model-sub">{BEST_MODEL.sub}</span>
        </span>
        {best && <Check size={22} className="g-check" aria-label="Selected" />}
      </button>
      <div className="g-divider" />
      <div className="g-model-list" role="listbox" aria-label="Models">
        {MODELS.map((m) => {
          const on = isMock && s.pick === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="option"
              aria-selected={on}
              aria-label={`${m.name}${m.thinking ? " Thinking" : ""}${m.max ? ", Max" : ""}${m.isNew ? ", New" : ""}${locked ? ", locked. Needs Apex" : ""}`}
              title={`${m.vendor} · ${m.blurb}`}
              className={`g-model-row ${on ? "is-on" : ""} ${locked ? "is-locked" : ""}`}
              onClick={() => choose(m.id)}
            >
              <span className="g-model-ico">
                <BrandIcon name={m.icon} size={20} mono />
              </span>
              <span className="g-model-name truncate">
                {m.name}
                {m.thinking && <span className="g-model-think"> Thinking</span>}
              </span>
              {m.max && <span className="g-badge is-max">Max</span>}
              {m.isNew && <span className="g-badge is-new">New</span>}
              <span className="grow" />
              {locked ? <Lock size={20} className="g-lock" /> : on ? <Check size={20} className="g-check" /> : null}
            </button>
          );
        })}
        {!isMock && (
          <>
            <div className="g-model-group">From your {PROVIDER_LABEL[s.provider]} key</div>
            {!key && (
              <button type="button" className="g-lock-note" onClick={() => (onClose(), nav("/ai/providers"))}>
                <Lock size={16} /> Add your {PROVIDER_LABEL[s.provider]} key to use its models
              </button>
            )}
            {loading && (
              <div className="g-center">
                <Spinner size={18} />
              </div>
            )}
            {own.slice(0, 60).map((m) => {
              const on = s.modelChoice === "pinned" && m.id === pinned;
              return (
                <button key={m.id} type="button" role="option" aria-selected={on} className={`g-model-row ${on ? "is-on" : ""}`} onClick={() => (s.set({ modelChoice: "pinned", models: { ...s.models, [s.provider]: m.id } }), onClose())}>
                  <span className="g-model-name truncate">{m.name || m.id}</span>
                  <span className="grow" />
                  {on && <Check size={20} className="g-check" />}
                </button>
              );
            })}
          </>
        )}
      </div>
    </Modal>
  );
}
