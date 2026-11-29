import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, LogIn, Plus, Search, Trash2 } from "lucide-react";
import { Button, Input, Modal } from "../../../ui";
import { PROVIDER_CONNECT, PROVIDER_DIRECTORY, PROVIDER_TOTAL } from "../../../lib/ai/catalog";
import { useAgent } from "../../../lib/ai/agent";
import { PROVIDER_LABEL, useAiSettings } from "../../../lib/ai/settings";
import { toast } from "../../../stores/toast";
import { RoundBtn } from "../agent/parts";

/** Providers that this frontend can actually call with a key (the rest are bridge-side). */
const LIVE: Record<string, "openrouter" | "gemini"> = { openrouter: "openrouter" };

/** Custom providers (AI blueprint p19). */
export default function ProvidersPage() {
  const nav = useNavigate();
  const s = useAiSettings();
  const { providers, manual, connectProvider, disconnectProvider, addManual, removeManual } = useAgent();
  const [edit, setEdit] = useState<{ id: string; name: string } | null>(null);
  const [key, setKey] = useState("");
  const [all, setAll] = useState(false);
  const [q, setQ] = useState("");
  const [man, setMan] = useState<{ name: string; url: string; kind: "openai" | "anthropic" } | null>(null);

  const open = (id: string, name: string) => {
    setKey("");
    setEdit({ id, name });
  };
  const connect = () => {
    if (!edit) return;
    const live = LIVE[edit.id];
    if (live) s.set({ keys: { ...s.keys, [live]: key }, provider: live });
    connectProvider(edit.id);
    toast.success(`${edit.name} connected`);
    setEdit(null);
  };
  const dir = PROVIDER_DIRECTORY.filter((n) => n.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="a-root a-prov">
      <header className="a-head a-prov-head">
        <RoundBtn label="Back" onClick={() => nav(-1)} className="is-flat">
          <ArrowLeft size={26} />
        </RoundBtn>
        <div className="a-prov-t">
          <h1 className="truncate">OpenCode · Custom providers</h1>
          <p className="truncate">Sign in or add an API key, or add any OpenAI-compatible API</p>
        </div>
        <button type="button" className="a-done" onClick={() => nav("/ai")}>
          Done
        </button>
      </header>
      <div className="a-scroll">
        <div className="a-page">
          <section className="a-box">
            <h2>Connect</h2>
            <div className="a-prov-grid">
              {PROVIDER_CONNECT.map((p) => {
                const n = providers[p.id] ?? 0;
                return (
                  <button key={p.id} type="button" className={`a-prov-card ${n ? "is-on" : ""}`} onClick={() => open(p.id, p.name)} aria-label={`${p.name}${n ? ", connected. Add another" : ""}`}>
                    <span className="a-prov-ico">
                      <LogIn size={22} />
                    </span>
                    <span className="a-prov-txt">
                      <span className="a-prov-name">
                        <span className="truncate">{p.name}</span>
                        {n > 0 && (
                          <span className="a-prov-check" aria-hidden>
                            <Check size={11} strokeWidth={3.5} />
                          </span>
                        )}
                      </span>
                      <span className="a-prov-sub">{n ? `Connected${n > 1 ? ` (${n})` : ""} · tap to add another` : p.sub}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <button type="button" className="a-prov-all" onClick={() => setAll(true)}>
              <Search size={18} /> All {PROVIDER_TOTAL} providers
            </button>
          </section>

          <section className="a-box">
            <h2>Manual</h2>
            <p className="a-box-p">Any OpenAI-compatible API (Ollama, LM Studio, vLLM, LiteLLM, a company gateway…) or an Anthropic-compatible one, added by its address. It must be reachable from the server.</p>
            {manual.length > 0 && (
              <ul className="a-man-list">
                {manual.map((m) => (
                  <li key={m.id}>
                    <span className="grow">
                      <strong>{m.name}</strong>
                      <span className="a-faint">
                        {m.kind === "openai" ? "OpenAI" : "Anthropic"}-compatible · {m.url}
                      </span>
                    </span>
                    <button type="button" className="a-cbtn" aria-label={`Remove ${m.name}`} onClick={() => removeManual(m.id)}>
                      <Trash2 size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="a-prov-man" onClick={() => setMan({ name: "", url: "", kind: "openai" })}>
              <Plus size={20} /> Add manually
            </button>
          </section>

          {(["gemini", "openrouter"] as const).some((p) => s.keys[p]) && (
            <section className="a-box">
              <h2>Keys on this device</h2>
              {(["gemini", "openrouter"] as const)
                .filter((p) => s.keys[p])
                .map((p) => (
                  <div key={p} className="a-man-row">
                    <span className="grow">{PROVIDER_LABEL[p]}</span>
                    <span className="a-faint">••••{s.keys[p].slice(-4)}</span>
                    <button type="button" className="a-cbtn" aria-label={`Remove ${PROVIDER_LABEL[p]} key`} onClick={() => (s.set({ keys: { ...s.keys, [p]: "" }, provider: s.provider === p ? "mock" : s.provider }), disconnectProvider(p))}>
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
            </section>
          )}
        </div>
      </div>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        size="sm"
        title={edit ? `Connect ${edit.name}` : ""}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button disabled={!key} onClick={connect}>
              Connect
            </Button>
          </>
        }
      >
        <Input
          label="API key or sign-in token"
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value.trim())}
          autoFocus
          autoComplete="off"
          hint={edit && LIVE[edit.id] ? "Stored on this device and used for Grace chats." : "Stored on this device. Used once the ai.secrets bridge is running."}
        />
      </Modal>

      <Modal open={all} onClose={() => setAll(false)} title={`All ${PROVIDER_TOTAL} providers`}>
        <Input label="Search providers" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mistral, Groq, Ollama…" autoFocus />
        <ul className="a-dir">
          {dir.map((n) => (
            <li key={n}>
              <button type="button" onClick={() => (setAll(false), open(n.toLowerCase().replace(/[^a-z0-9]+/g, "-"), n))}>
                {n}
                <span className="grow" />
                {providers[n.toLowerCase().replace(/[^a-z0-9]+/g, "-")] ? <Check size={16} className="g-accent" /> : <Plus size={16} />}
              </button>
            </li>
          ))}
          {dir.length === 0 && <li className="a-faint">No provider by that name. Use Add manually for any compatible API.</li>}
        </ul>
        <p className="a-faint">Showing {dir.length} of {PROVIDER_TOTAL}. The full directory loads from the ai.secrets bridge.</p>
      </Modal>

      <Modal
        open={!!man}
        onClose={() => setMan(null)}
        size="sm"
        title="Add manually"
        footer={
          <>
            <Button variant="ghost" onClick={() => setMan(null)}>
              Cancel
            </Button>
            <Button
              disabled={!man?.name.trim() || !/^https?:\/\/\S+$/.test(man?.url.trim() ?? "")}
              onClick={() => {
                if (!man) return;
                addManual({ name: man.name.trim(), url: man.url.trim(), kind: man.kind });
                toast.success(`${man.name.trim()} added`);
                setMan(null);
              }}
            >
              Add
            </Button>
          </>
        }
      >
        {man && (
          <div className="a-form">
            <Input label="Name" value={man.name} onChange={(e) => setMan({ ...man, name: e.target.value })} placeholder="Company gateway" autoFocus />
            <Input label="Base URL" value={man.url} onChange={(e) => setMan({ ...man, url: e.target.value })} placeholder="http://localhost:11434/v1" />
            <div className="a-seg-row" role="radiogroup" aria-label="API type">
              {(["openai", "anthropic"] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={man.kind === k} className={`a-chip ${man.kind === k ? "is-on" : ""}`} onClick={() => setMan({ ...man, kind: k })}>
                  {k === "openai" ? "OpenAI-compatible" : "Anthropic-compatible"}
                </button>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
