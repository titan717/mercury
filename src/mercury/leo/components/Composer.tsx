import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Camera, FileText, ImagePlus, Mic, Paperclip, Plus, Square, X } from "lucide-react";
import { spring, useMotionOK } from "../../../lib/motion";
import { haptic } from "../../../lib/haptics";
import { uuid } from "../../../lib/id";
import { Pressable } from "../../components/Pressable";
import type { Attachment } from "../types";

interface Props {
  placeholder?: string;
  running?: boolean;
  onSend: (text: string, attachments: Attachment[]) => void;
  onStop?: () => void;
  onFocusChange?: (focused: boolean) => void;
  autoFocus?: boolean;
}

type SpeechRec = {
  start(): void;
  stop(): void;
  abort(): void;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
};

function speechCtor(): (new () => SpeechRec) | null {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const BARS = 34;

/** Dotted waveform for voice input (PDF p7). Follows the mic level when it can, idles otherwise. */
function Waveform({ level }: { level: number[] }) {
  return (
    <div className="leo-wave" aria-hidden>
      {level.map((v, i) => (
        <motion.span key={i} className="leo-wave-dot" animate={{ scaleY: 1 + v * 9, opacity: 0.45 + v * 0.55 }} transition={{ type: "spring", stiffness: 600, damping: 30 }} />
      ))}
    </div>
  );
}

export function Composer({ placeholder = "Ask anything...", running, onSend, onStop, onFocusChange, autoFocus }: Props) {
  const ok = useMotionOK();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [menu, setMenu] = useState(false);
  const [voice, setVoice] = useState(false);
  const [level, setLevel] = useState<number[]>(() => Array(BARS).fill(0));
  const ta = useRef<HTMLTextAreaElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const voiceStop = useRef<() => void>(() => {});
  const baseText = useRef("");

  // auto-grow up to 6 lines
  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [text]);

  useEffect(() => {
    if (autoFocus && window.matchMedia?.("(pointer: fine)").matches) ta.current?.focus();
  }, [autoFocus]);

  useEffect(() => () => voiceStop.current(), []);

  const canSend = !running && (text.trim().length > 0 || files.length > 0);

  function submit() {
    if (running) {
      onStop?.();
      return;
    }
    if (!canSend) return;
    haptic();
    onSend(text.trim() || "Take a look at these files.", files);
    setText("");
    setFiles([]);
  }

  function openPicker(kind: "photos" | "camera" | "files") {
    setMenu(false);
    const el = pick.current;
    if (!el) return;
    el.accept = kind === "files" ? "" : "image/*";
    if (kind === "camera") el.setAttribute("capture", "environment");
    else el.removeAttribute("capture");
    el.click();
  }

  function onPicked(list: FileList | null) {
    if (!list) return;
    const next = Array.from(list).map((f) => ({ id: uuid(), name: f.name, size: f.size, kind: f.type.startsWith("image/") ? "image" : "file" }) as Attachment);
    setFiles((cur) => [...cur, ...next].slice(0, 8));
  }

  async function startVoice() {
    haptic();
    setMenu(false);
    setVoice(true);
    baseText.current = text;
    let raf = 0;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let rec: SpeechRec | null = null;
    let fake: ReturnType<typeof setInterval> | null = null;

    const Rec = speechCtor();
    if (Rec) {
      try {
        rec = new Rec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (e) => {
          let said = "";
          for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
          setText(`${baseText.current}${baseText.current ? " " : ""}${said}`.trimStart());
        };
        rec.start();
      } catch {
        rec = null;
      }
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 128;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      const tick = () => {
        an.getByteFrequencyData(buf);
        const step = Math.max(1, Math.floor(buf.length / BARS));
        setLevel(Array.from({ length: BARS }, (_, i) => Math.min(1, (buf[i * step] ?? 0) / 200)));
        raf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // No mic permission: keep a gentle idle ripple so the state still reads as "listening".
      let ph = 0;
      fake = setInterval(() => {
        ph += 0.35;
        setLevel(Array.from({ length: BARS }, (_, i) => (ok ? Math.max(0, Math.sin(ph + i * 0.45) * 0.18) : 0)));
      }, 70);
    }
    voiceStop.current = () => {
      cancelAnimationFrame(raf);
      if (fake) clearInterval(fake);
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close().catch(() => {});
      try {
        rec?.stop();
      } catch {
        /* already stopped */
      }
      voiceStop.current = () => {};
      setLevel(Array(BARS).fill(0));
    };
  }

  function endVoice(keep: boolean) {
    voiceStop.current();
    setVoice(false);
    if (!keep) setText(baseText.current);
    requestAnimationFrame(() => ta.current?.focus());
  }

  function voiceSend() {
    voiceStop.current();
    setVoice(false);
    const t = text.trim();
    if (t) {
      onSend(t, files);
      setText("");
      setFiles([]);
    }
  }

  return (
    <div className={`leo-composer ${voice ? "is-voice" : ""}`}>
      <input ref={pick} type="file" multiple hidden onChange={(e) => (onPicked(e.target.files), (e.target.value = ""))} data-testid="leo-file" />

      <AnimatePresence>
        {menu && (
          <>
            <motion.button type="button" className="leo-menu-scrim" aria-label="Close menu" onClick={() => setMenu(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.div
              className="leo-plus-menu"
              role="menu"
              initial={ok ? { opacity: 0, scale: 0.6, y: 18 } : { opacity: 0 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={ok ? { opacity: 0, scale: 0.8, y: 10 } : { opacity: 0 }}
              transition={spring.pop}
            >
              {[
                { id: "photos" as const, label: "Photos", icon: ImagePlus },
                { id: "camera" as const, label: "Take photo", icon: Camera },
                { id: "files" as const, label: "Files", icon: FileText },
              ].map((it, i) => (
                <motion.button
                  key={it.id}
                  type="button"
                  role="menuitem"
                  className="leo-plus-item"
                  onClick={() => openPicker(it.id)}
                  initial={ok ? { opacity: 0, x: -8 } : false}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 + i * 0.045, duration: 0.22 }}
                >
                  <it.icon size={24} strokeWidth={1.6} aria-hidden />
                  {it.label}
                </motion.button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {files.length > 0 && (
          <motion.ul className="leo-chips" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <AnimatePresence initial={false}>
              {files.map((f) => (
                <motion.li key={f.id} layout className="leo-chip" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={spring.pop}>
                  {f.kind === "image" ? <ImagePlus size={14} aria-hidden /> : <Paperclip size={14} aria-hidden />}
                  <span>{f.name}</span>
                  <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((c) => c.filter((x) => x.id !== f.id))}>
                    <X size={13} aria-hidden />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>

      <textarea
        ref={ta}
        className="leo-input"
        rows={1}
        value={text}
        placeholder={placeholder}
        aria-label="Message leo"
        readOnly={voice}
        onChange={(e) => setText(e.target.value)}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
      />

      <div className="leo-composer-row">
        <AnimatePresence mode="popLayout" initial={false}>
          {voice ? (
            <motion.div key="voice" className="leo-voice-row" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Pressable className="leo-icon-btn" aria-label="Cancel voice input" onClick={() => endVoice(false)}>
                <X size={24} strokeWidth={1.6} aria-hidden />
              </Pressable>
              <Waveform level={level} />
              <Pressable className="leo-icon-btn" aria-label="Stop recording" onClick={() => endVoice(true)}>
                <Square size={22} strokeWidth={1.8} aria-hidden />
              </Pressable>
            </motion.div>
          ) : (
            <motion.div key="tools" className="leo-tools-row" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Pressable className={`leo-icon-btn leo-plus ${menu ? "is-open" : ""}`} aria-label="Add photos and files" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
                <motion.span animate={{ rotate: menu ? 45 : 0 }} transition={spring.pop} style={{ display: "grid" }}>
                  <Plus size={26} strokeWidth={1.6} aria-hidden />
                </motion.span>
              </Pressable>
              <span className="leo-spacer" />
              <Pressable className="leo-icon-btn" aria-label="Voice input" onClick={startVoice} disabled={running}>
                <Mic size={22} strokeWidth={1.7} aria-hidden />
              </Pressable>
            </motion.div>
          )}
        </AnimatePresence>

        <Pressable
          className={`leo-send ${canSend || running || (voice && text.trim()) ? "is-live" : ""}`}
          aria-label={running ? "Stop" : "Send"}
          onClick={voice ? voiceSend : submit}
          disabled={!running && !canSend && !(voice && text.trim())}
          pressScale={0.9}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={running ? "stop" : "send"}
              initial={ok ? { scale: 0.3, rotate: running ? -90 : 90, opacity: 0 } : { opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={ok ? { scale: 0.3, opacity: 0 } : { opacity: 0 }}
              transition={spring.pop}
              style={{ display: "grid" }}
            >
              {running ? <Square size={22} strokeWidth={2.4} aria-hidden /> : <ArrowUp size={24} strokeWidth={2} aria-hidden />}
            </motion.span>
          </AnimatePresence>
        </Pressable>
      </div>
    </div>
  );
}
