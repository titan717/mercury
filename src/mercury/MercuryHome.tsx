import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ease, useMotionOK } from "../lib/motion";
import { chats } from "./mockData";
import { Header } from "./components/Header";
import { StoryRow } from "./components/StoryRow";
import { SavedMessagesRow } from "./components/SavedMessagesRow";
import { EmptyChats } from "./components/EmptyChats";
import { ChatList } from "./components/ChatList";
import { AskPill } from "./components/AskPill";
import { Fab } from "./components/Fab";
import { BottomNav } from "./components/BottomNav";
import { useMercuryTab } from "./useMercuryTab";
import "./tokens.css";
import "./mercury.css";

export function MercuryHome() {
  const motionOK = useMotionOK();
  const { active: activeTab, select: handleTab } = useMercuryTab("chats");
  const [askHidden, setAskHidden] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastScrollTop = useRef(0);

  useEffect(() => {
    const previous = document.title;
    document.title = "Mercury";
    return () => {
      document.title = previous;
    };
  }, []);

  function handleScroll() {
    const element = scrollRef.current;
    if (!element) return;

    const y = element.scrollTop;
    const last = lastScrollTop.current;

    if (y > last + 4 && y > 24) setAskHidden(true);
    else if (y < last - 4 || y <= 24) setAskHidden(false);

    lastScrollTop.current = y;
  }

  const hasChats = chats.length > 0;

  const { container, item } = useMemo(() => {
    const container = {
      hidden: {},
      show: { transition: { staggerChildren: 0.055, delayChildren: 0.02 } },
    };

    const item = motionOK
      ? {
          hidden: { opacity: 0, y: 12 },
          show: { opacity: 1, y: 0, transition: { duration: 0.25, ease: ease.out } },
        }
      : {
          hidden: { opacity: 1 },
          show: { opacity: 1 },
        };

    return { container, item };
  }, [motionOK]);

  return (
    <div className="mercury">
      <div className="mercury-column">
        <motion.div
          ref={scrollRef}
          className="mercury-scroll"
          onScroll={handleScroll}
          initial={motionOK ? "hidden" : false}
          animate="show"
          variants={container}
        >
          <motion.div variants={item}>
            <Header />
          </motion.div>

          <motion.div variants={item} className="mercury-story-wrap">
            <StoryRow />
          </motion.div>

          <motion.div variants={item} className="mercury-saved-wrap">
            <SavedMessagesRow />
          </motion.div>

          <motion.div variants={item} className={`mercury-content ${hasChats ? "has-chats" : ""}`}>
            {hasChats ? <ChatList chats={chats} /> : <EmptyChats />}
          </motion.div>
        </motion.div>

        <div className="mercury-floating">
          <AskPill hidden={askHidden} />
          <Fab />
        </div>

        <BottomNav active={activeTab} onChange={handleTab} />
      </div>
    </div>
  );
}
