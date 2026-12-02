import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  Mic,
  MoreVertical,
  Paperclip,
  Phone,
  Search,
  Smile,
  Users,
  Wand2,
} from "lucide-react";
import { ease, useMotionOK } from "../lib/motion";
import { dockRoom, dockSettingsTip, mercuryProfile } from "./mockData";
import { MercuryProfileSheet } from "./Profile";
import { Pressable } from "./components/Pressable";
import "./tokens.css";
import "./mercury.css";

interface DockMessage {
  id: number;
  text: string;
  time: string;
}

function mulberry32(seed: number) {
  return function next() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(0x51f15e);
const STARS = Array.from({ length: 96 }, (_, index) => {
  const bright = index % 19 === 0;
  return {
    left: `${(random() * 100).toFixed(2)}%`,
    top: `${(random() * 100).toFixed(2)}%`,
    size: bright ? 3.4 : index % 5 === 0 ? 2.1 : index % 3 === 0 ? 1.4 : 1,
    opacity: bright ? 0.95 : 0.24 + random() * 0.56,
    delay: `${(random() * 5).toFixed(2)}s`,
    duration: `${(4 + random() * 4).toFixed(2)}s`,
    blur: bright ? 0 : index % 11 === 0 ? 0.8 : 0,
    bright,
    twinkle: index % 13 === 0,
  };
});

function Starfield() {
  return (
    <div className="mercury-dock-stars" aria-hidden>
      {STARS.map((star, index) => (
        <span
          key={index}
          className={`mercury-dock-star ${star.twinkle ? "twinkles" : ""} ${star.bright ? "is-bright" : ""}`}
          style={{
            left: star.left,
            top: star.top,
            width: star.size,
            height: star.size,
            opacity: star.opacity,
            animationDelay: star.delay,
            animationDuration: star.duration,
            filter: star.blur ? `blur(${star.blur}px)` : undefined,
          }}
        />
      ))}
    </div>
  );
}

export function MercuryDockRoom() {
  const motionOK = useMotionOK();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const nextMessageId = useRef(0);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<DockMessage[]>([]);
  const [showTip, setShowTip] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);

  const hasDraft = draft.trim().length > 0;

  useEffect(() => {
    const previous = document.title;
    document.title = `${dockRoom.name} · Mercury`;
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    if (!showTip) inputRef.current?.focus();
  }, [showTip]);

  function toggleTip() {
    const next = !showTip;
    if (next) inputRef.current?.blur();
    setShowTip(next);
  }

  function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    setMessages((current) => [
      ...current,
      { id: nextMessageId.current++, text, time: dockRoom.sentAt },
    ]);
    setDraft("");
    setShowTip(false);
    inputRef.current?.blur();
  }

  return (
    <div className="mercury">
      <div className="mercury-column mercury-dock-column">
        <Starfield />

        <header className="mercury-dock-header">
          <Pressable
            className="mercury-dock-back"
            aria-label="Back to chats"
            onClick={() => navigate("/chats")}
            hapticFeedback={false}
          >
            <ChevronLeft size={30} strokeWidth={2.2} aria-hidden />
          </Pressable>

          <Pressable
            className="mercury-dock-avatar"
            aria-label={`View ${mercuryProfile.name}'s profile`}
            aria-haspopup="dialog"
            aria-expanded={profileOpen}
            onClick={() => {
              setShowTip(false);
              setProfileOpen(true);
            }}
            hapticFeedback={false}
          >
            {dockRoom.initials}
          </Pressable>

          <div className="mercury-dock-identity">
            <h1 className="mercury-dock-name">{dockRoom.name}</h1>
            <span className="mercury-dock-members">
              <Users size={12} strokeWidth={2.2} aria-hidden />
              <span>{dockRoom.memberLabel}</span>
            </span>
          </div>

          <Pressable className="mercury-dock-invite" hapticFeedback={false}>
            Invite
          </Pressable>

          <Pressable className="mercury-dock-call" aria-label="Start a call" hapticFeedback={false}>
            <Phone size={19} strokeWidth={1.9} aria-hidden />
          </Pressable>

          <Pressable className="mercury-dock-icon" aria-label="Search messages" hapticFeedback={false}>
            <Search size={22} strokeWidth={1.9} aria-hidden />
          </Pressable>

          <Pressable
            className={`mercury-dock-icon mercury-dock-more ${showTip ? "is-ringed" : ""}`}
            aria-label="Dock options"
            aria-expanded={showTip}
            onClick={toggleTip}
            hapticFeedback={false}
          >
            <MoreVertical size={22} strokeWidth={2.2} aria-hidden />
          </Pressable>
        </header>

        <div className="mercury-dock-stage">
          <div className="mercury-dock-messages" aria-live="polite">
            {messages.length > 0 && (
              <>
                <span className="mercury-dock-day">Today</span>
                {messages.map((message) => (
                  <motion.div
                    key={message.id}
                    className="mercury-dock-message"
                    initial={motionOK ? { opacity: 0, y: 10, scale: 0.98 } : false}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.28, ease: ease.out }}
                  >
                    <div className="mercury-dock-bubble">
                      <span className="mercury-dock-bubble-text">{message.text}</span>
                      <span className="mercury-dock-bubble-meta">
                        <span>{message.time}</span>
                        <CheckCircle2 size={14} strokeWidth={2.2} role="img" aria-label="Read" />
                      </span>
                    </div>
                  </motion.div>
                ))}
              </>
            )}
          </div>

          <AnimatePresence>
            {showTip && (
              <motion.div
                className="mercury-dock-tip"
                role="dialog"
                aria-labelledby="mercury-dock-tip-title"
                initial={motionOK ? { opacity: 0, y: -10, scale: 0.98 } : { opacity: 0 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={motionOK ? { opacity: 0, y: -8, scale: 0.98 } : { opacity: 0 }}
                transition={{ duration: 0.24, ease: ease.out }}
              >
                <span className="mercury-dock-tip-arrow" aria-hidden />
                <h2 id="mercury-dock-tip-title" className="mercury-dock-tip-title">
                  {dockSettingsTip.title}
                </h2>
                <p className="mercury-dock-tip-body">{dockSettingsTip.body}</p>
                <div className="mercury-dock-tip-footer">
                  <span className="mercury-dock-tip-dots" aria-hidden>
                    <span className="is-active" />
                    <span />
                  </span>
                  <Pressable
                    className="mercury-dock-tip-btn"
                    onClick={() => setShowTip(false)}
                    hapticFeedback={false}
                  >
                    Got it
                  </Pressable>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="mercury-dock-composer-wrap">
          <form className="mercury-dock-composer-row" onSubmit={handleSend}>
            <div className="mercury-dock-composer">
              <Pressable className="mercury-dock-composer-btn" aria-label="Add an emoji" hapticFeedback={false}>
                <Smile size={23} strokeWidth={1.8} aria-hidden />
              </Pressable>

              <input
                ref={inputRef}
                className="mercury-dock-input"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onFocus={() => setShowTip(false)}
                placeholder="Message..."
                aria-label="Message"
                autoComplete="off"
              />

              {hasDraft && (
                <Pressable className="mercury-dock-composer-btn is-ai" aria-label="AI tools" hapticFeedback={false}>
                  <Wand2 size={20} strokeWidth={1.8} aria-hidden />
                </Pressable>
              )}

              <Pressable className="mercury-dock-composer-btn" aria-label="Attach a file" hapticFeedback={false}>
                <Paperclip size={22} strokeWidth={1.8} aria-hidden />
              </Pressable>
            </div>

            {hasDraft ? (
              <Pressable
                type="submit"
                className="mercury-dock-send"
                aria-label="Send message"
                pressScale={0.92}
                hapticFeedback={false}
              >
                <ArrowUp size={25} strokeWidth={2.4} aria-hidden />
                <span className="mercury-dock-send-dot" aria-hidden />
              </Pressable>
            ) : (
              <Pressable
                className="mercury-dock-mic"
                aria-label="Record a voice message"
                pressScale={0.92}
                hapticFeedback={false}
              >
                <Mic size={22} strokeWidth={2} aria-hidden />
              </Pressable>
            )}
          </form>
        </div>

        <AnimatePresence>
          {profileOpen && (
            <MercuryProfileSheet onClose={() => setProfileOpen(false)} />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
