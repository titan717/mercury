import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUp, AudioLines, Mic, MicOff, Monitor, Paperclip, Plug, Plus, Search } from "lucide-react";
import type { SessionKind } from "../../../lib/ai/agent";
import { useSettings } from "../../../stores/settings";
import { toast } from "../../../stores/toast";
import { speechCtor, type SpeechRec } from "../Composer";
import { Popover, MenuItem } from "../Popover";

/**
 * Agent composer (blueprint p5, p14, p15): text on top, then
 * [+] [search | computer] [Model] … [mic] [voice / send].
 */
export function AgentComposer({
  mode,
  onMode,
  onSend,
  onModel,
  modelLabel,
  autoFocus,
}: {
  mode: SessionKind;
  onMode: (m: SessionKind) => void;
  onSend: (text: string) => void;
  onModel: () => void;
  modelLabel: string;
  autoFocus?: boolean;
}) {
  const nav = useNavigate();
  const [text, setText] = useState("");
  const [plus, setPlus] = useState(false);
  const [listening, setListening] = useState(false);
  const [files, setFiles] = useState<string[]>([]);
  const rec = useRef<SpeechRec | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const enterToSend = useSettings((s) => s.enterToSend);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 360)}px`;
  }, [text]);
  useEffect(() => {
    if (autoFocus && window.matchMedia("(pointer: fine)").matches) ref.current?.focus();
  }, [autoFocus]);
  useEffect(() => () => rec.current?.stop(), []);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    rec.current?.stop();
    setText("");
    setFiles([]);
    onSend(files.length ? `${t}\n\nAttached: ${files.join(", ")}` : t);
  };

  const dictate = () => {
    if (listening) return rec.current?.stop();
    const Ctor = speechCtor();
    if (!Ctor) return toast.error("Voice input isn’t supported in this browser.");
    const r = new Ctor();
    r.lang = navigator.language || "en-US";
    r.interimResults = true;
    r.continuous = false;
    const base = text ? `${text.trimEnd()} ` : "";
    r.onresult = (e) => {
      let s = "";
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
      setText(base + s);
    };
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      setListening(false);
      if (e.error !== "aborted" && e.error !== "no-speech") toast.error(e.error === "not-allowed" ? "Microphone permission was denied." : "Voice input stopped.");
    };
    rec.current = r;
    setListening(true);
    r.start();
  };

  const has = !!text.trim();
  return (
    <form
      className="a-composer"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {files.length > 0 && (
        <div className="a-files">
          {files.map((f) => (
            <span key={f} className="a-file">
              <Paperclip size={14} /> {f}
            </span>
          ))}
        </div>
      )}
      <textarea
        ref={ref}
        className="a-input"
        rows={1}
        value={text}
        placeholder={mode === "do" ? "Do anything…" : "Ask anything…"}
        aria-label={mode === "do" ? "Do anything" : "Ask anything"}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && enterToSend && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
      />
      <div className="a-cbar">
        <div className="g-plus-wrap">
          <button type="button" className="a-cbtn" aria-label="Add" aria-haspopup="menu" aria-expanded={plus} data-popover-anchor onClick={() => setPlus((v) => !v)}>
            <Plus size={22} strokeWidth={1.8} />
          </button>
          <Popover open={plus} onClose={() => setPlus(false)} label="Add" className="g-pop-up">
            <MenuItem icon={<Paperclip size={18} />} onClick={() => (setPlus(false), fileRef.current?.click())}>
              Add files
            </MenuItem>
            <MenuItem icon={<Plug size={18} />} onClick={() => (setPlus(false), nav("/ai/plugins"))}>
              Plugins and skills
            </MenuItem>
          </Popover>
          <input
            ref={fileRef}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              const names = Array.from(e.target.files ?? []).map((f) => f.name);
              setFiles((f) => [...new Set([...f, ...names])]);
              e.target.value = "";
            }}
          />
        </div>
        <div className="a-seg" role="radiogroup" aria-label="Mode">
          <button type="button" role="radio" aria-checked={mode === "ask"} aria-label="Ask: search and answer" className={mode === "ask" ? "is-on" : ""} onClick={() => onMode("ask")}>
            <Search size={20} strokeWidth={1.9} />
          </button>
          <button type="button" role="radio" aria-checked={mode === "do"} aria-label="Do: Grace uses a computer" className={mode === "do" ? "is-on" : ""} onClick={() => onMode("do")}>
            <Monitor size={18} strokeWidth={1.9} />
          </button>
        </div>
        {mode === "ask" && (
          <button type="button" className="a-model" onClick={onModel} aria-label={`Model: ${modelLabel}. Change model`}>
            {modelLabel === "Best" ? "Model" : modelLabel}
          </button>
        )}
        <span className="grow" />
        <button type="button" className={`a-cbtn ${listening ? "is-rec" : ""}`} aria-label={listening ? "Stop dictation" : "Dictate"} aria-pressed={listening} onClick={dictate}>
          {listening ? <MicOff size={20} /> : <Mic size={20} strokeWidth={1.8} />}
        </button>
        {has ? (
          <button type="submit" className="a-send" aria-label="Send">
            <ArrowUp size={22} strokeWidth={2.2} />
          </button>
        ) : (
          <button type="button" className="a-send" aria-label="Voice mode" onClick={dictate}>
            <AudioLines size={20} strokeWidth={2.2} />
          </button>
        )}
      </div>
    </form>
  );
}
