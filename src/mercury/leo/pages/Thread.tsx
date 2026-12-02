import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Navigate, useParams } from "react-router-dom";
import { ChevronDown, FileText, ImageIcon } from "lucide-react";
import { spring, useMotionOK } from "../../../lib/motion";
import { Composer } from "../components/Composer";
import { ChatMenu, NewChatButton, Sheet, TopBar } from "../components/Chrome";
import { AssistantBlock, UserBubble } from "../components/Message";
import { QuestionSheet } from "../components/Questions";
import { AgentDot } from "../components/marks";
import { useLeo } from "../store";
import type { AssistantMsg } from "../types";

function fmtSize(n: number) {
  return n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
}

/** A conversation with leo or an agent (PDF p8–20, p22). */
export function LeoThread() {
  const ok = useMotionOK();
  const { chatId = "" } = useParams();
  const chat = useLeo((s) => s.chats.find((c) => c.id === chatId));
  const agent = useLeo((s) => s.agents.find((a) => a.id === chat?.agentId));
  const send = useLeo((s) => s.send);
  const stop = useLeo((s) => s.stop);
  const answer = useLeo((s) => s.answer);
  const rename = useLeo((s) => s.rename);
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const [atBottom, setAtBottom] = useState(true);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState(false);

  const last = chat?.messages[chat.messages.length - 1] as AssistantMsg | undefined;
  const running = !!last && last.role === "assistant" && last.status !== "done" && last.status !== "stopped";
  const asking = last?.role === "assistant" && last.questions?.state === "asking" ? last : null;

  // follow the run unless the reader scrolled up
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && pinned.current) el.scrollTo({ top: el.scrollHeight, behavior: "auto" });
  });

  useEffect(() => {
    pinned.current = true;
  }, [chat?.messages.length]);

  if (!chat) return <Navigate to="/leo" replace />;

  const attachments = chat.messages.flatMap((m) => (m.role === "user" ? m.attachments ?? [] : []));

  return (
    <div className="leo-screen leo-thread">
      <TopBar
        title={
          agent ? (
            <span className="leo-agent-title">
              <AgentDot hue={agent.hue} />
              {agent.name}
            </span>
          ) : null
        }
      >
        <NewChatButton to={agent ? `/leo/agents/${agent.id}` : "/leo"} />
        <ChatMenu chat={chat} onRename={() => (setDraft(chat.title), setRenaming(true))} onFiles={() => setFiles(true)} />
      </TopBar>

      <div
        ref={scroller}
        className="leo-scroll"
        onScroll={(e) => {
          const el = e.currentTarget;
          const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          pinned.current = bottom;
          setAtBottom(bottom);
        }}
      >
        <div className="leo-messages">
          {chat.messages.map((m) => (m.role === "user" ? <UserBubble key={m.id} msg={m} /> : <AssistantBlock key={m.id} chatId={chat.id} msg={m} />))}
        </div>
      </div>

      <AnimatePresence>
        {!atBottom && (
          <motion.button
            type="button"
            className="leo-jump"
            aria-label="Scroll to latest"
            initial={ok ? { opacity: 0, scale: 0.6, y: 10 } : { opacity: 0 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={ok ? { opacity: 0, scale: 0.6, y: 10 } : { opacity: 0 }}
            transition={spring.pop}
            onClick={() => {
              pinned.current = true;
              scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: ok ? "smooth" : "auto" });
            }}
          >
            <ChevronDown size={20} aria-hidden />
          </motion.button>
        )}
      </AnimatePresence>

      <div className="leo-dock">
        <Composer running={running} onStop={() => stop(chat.id)} onSend={(t, a) => send(chat.id, t, a)} placeholder={agent ? `Message ${agent.name}...` : "Ask anything..."} />
      </div>

      <AnimatePresence>{asking && asking.questions && <QuestionSheet key={asking.id} items={asking.questions.items} onDone={(a) => answer(chat.id, asking.id, a)} />}</AnimatePresence>

      <Sheet open={renaming} onClose={() => setRenaming(false)} title="Rename chat">
        <form
          className="leo-form"
          onSubmit={(e) => {
            e.preventDefault();
            rename(chat.id, draft);
            setRenaming(false);
          }}
        >
          <input className="leo-field" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Chat name" autoFocus maxLength={80} />
          <button type="submit" className="leo-primary">
            Save
          </button>
        </form>
      </Sheet>

      <Sheet open={files} onClose={() => setFiles(false)} title="Files">
        {attachments.length === 0 ? (
          <p className="leo-sheet-empty">No files in this chat yet. Add photos or files with the + button.</p>
        ) : (
          <ul className="leo-file-list">
            {attachments.map((f) => (
              <li key={f.id}>
                <span className="leo-tile">{f.kind === "image" ? <ImageIcon size={18} aria-hidden /> : <FileText size={18} aria-hidden />}</span>
                <span className="leo-file-name">{f.name}</span>
                <span className="leo-file-size">{fmtSize(f.size)}</span>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </div>
  );
}
