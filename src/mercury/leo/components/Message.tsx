import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, FileText, ImageIcon, ThumbsDown, ThumbsUp, Volume2, VolumeX } from "lucide-react";
import { ease, spring, useMotionOK } from "../../../lib/motion";
import { haptic } from "../../../lib/haptics";
import { Markdown } from "../../../lib/ai/markdown";
import { Pressable } from "../../components/Pressable";
import { useLeo } from "../store";
import type { AssistantMsg, UserMsg } from "../types";
import { Bloom } from "./marks";
import { AnsweredCard } from "./Questions";
import { StepGroup } from "./Steps";

export function UserBubble({ msg }: { msg: UserMsg }) {
  const ok = useMotionOK();
  return (
    <motion.div
      className="leo-user"
      initial={ok ? { opacity: 0, y: 40, scale: 0.92 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      style={{ transformOrigin: "100% 100%" }}
    >
      {msg.attachments?.length ? (
        <ul className="leo-user-files">
          {msg.attachments.map((a) => (
            <li key={a.id}>
              {a.kind === "image" ? <ImageIcon size={14} aria-hidden /> : <FileText size={14} aria-hidden />}
              {a.name}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="leo-user-text">{msg.text}</p>
    </motion.div>
  );
}

function Actions({ chatId, msg }: { chatId: string; msg: AssistantMsg }) {
  const ok = useMotionOK();
  const feedback = useLeo((s) => s.feedback);
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function speak() {
    const synth = window.speechSynthesis;
    if (!synth) return;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(msg.answer.replace(/[#*`>_-]/g, ""));
    u.onend = () => setSpeaking(false);
    synth.speak(u);
    setSpeaking(true);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(msg.answer);
    } catch {
      /* clipboard blocked */
    }
    haptic();
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }

  const items = [
    { id: "speak", label: speaking ? "Stop reading" : "Read aloud", icon: speaking ? VolumeX : Volume2, on: speaking, run: speak },
    { id: "up", label: "Good response", icon: ThumbsUp, on: msg.feedback === "up", run: () => (haptic(), feedback(chatId, msg.id, "up")) },
    { id: "down", label: "Bad response", icon: ThumbsDown, on: msg.feedback === "down", run: () => (haptic(), feedback(chatId, msg.id, "down")) },
    { id: "copy", label: copied ? "Copied" : "Copy", icon: copied ? Check : Copy, on: copied, run: copy },
  ];

  return (
    <div className="leo-actions" role="toolbar" aria-label="Response actions">
      {items.map((it, i) => (
        <motion.span key={it.id} initial={ok ? { opacity: 0, y: 6 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.05, duration: 0.24, ease: ease.out }}>
          <Pressable className={`leo-action ${it.on ? "is-on" : ""}`} aria-label={it.label} aria-pressed={it.id === "up" || it.id === "down" ? it.on : undefined} onClick={it.run} pressScale={0.82} hapticFeedback={false}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={`${it.id}-${it.on}`} initial={ok ? { scale: 0.4, rotate: it.on ? -20 : 0 } : false} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0 }} transition={spring.pop} style={{ display: "grid" }}>
                <it.icon size={20} strokeWidth={1.6} fill={it.on && (it.id === "up" || it.id === "down") ? "currentColor" : "none"} aria-hidden />
              </motion.span>
            </AnimatePresence>
          </Pressable>
        </motion.span>
      ))}
    </div>
  );
}

export function AssistantBlock({ chatId, msg }: { chatId: string; msg: AssistantMsg }) {
  const ok = useMotionOK();
  const q = msg.questions;
  const at = q ? q.at ?? 0 : msg.steps.length;
  const first = msg.steps.slice(0, at);
  const second = msg.steps.slice(at);
  const live = msg.status === "thinking" || msg.status === "working";
  const text = msg.answer.slice(0, msg.streamed);

  return (
    <div className="leo-bot">
      {msg.status === "thinking" && msg.steps.length === 0 && (
        <motion.div className="leo-thinking" initial={ok ? { scale: 0, rotate: -90 } : false} animate={{ scale: 1, rotate: 0 }} transition={spring.pop} aria-label="leo is thinking" role="status">
          <Bloom size={20} />
        </motion.div>
      )}

      {first.length > 0 && <StepGroup steps={first} live={live && !q} loader="dots" />}
      {q && q.state !== "asking" && <AnsweredCard set={q} />}
      {second.length > 0 && <StepGroup steps={second} live={msg.status === "working"} />}

      {text && (
        <div className={`leo-answer ${msg.status === "streaming" ? "is-streaming" : ""}`}>
          <Markdown text={text} className="leo-md" />
          {msg.status === "streaming" && <span className="leo-caret" aria-hidden />}
        </div>
      )}

      {msg.status === "stopped" && <p className="leo-stopped">Stopped</p>}
      {msg.status === "done" && msg.answer && <Actions chatId={chatId} msg={msg} />}
    </div>
  );
}
