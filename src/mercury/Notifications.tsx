import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Asterisk, Bell, BellOff, Check, UserRound, UserRoundPlus } from "lucide-react";
import { ease, useMotionOK } from "../lib/motion";
import {
  CURRENT_USER,
  featuredNotifications,
  weekNotifications,
  type MercuryNotification,
} from "./mockData";
import { Pressable } from "./components/Pressable";
import "./tokens.css";
import "./mercury.css";

function VerifiedBadge() {
  return (
    <span className="mercury-verified" role="img" aria-label="Verified">
      <Check size={11} strokeWidth={3.5} aria-hidden />
    </span>
  );
}

function NotifAvatar({ item }: { item: MercuryNotification }) {
  return (
    <span className={`mercury-notif-avatar ${item.ring ? "is-ring" : ""}`} aria-hidden>
      <span
        className={`mercury-notif-avatar-face ${item.placeholder ? "is-placeholder" : ""}`}
        style={item.avatar ? { background: item.avatar } : undefined}
      >
        {item.placeholder ? (
          <UserRound size={28} strokeWidth={1.6} />
        ) : item.icon === "asterisk" ? (
          <Asterisk size={27} strokeWidth={1.7} />
        ) : (
          item.initials
        )}
      </span>
    </span>
  );
}

function NotificationRow({ item }: { item: MercuryNotification }) {
  return (
    <li className="mercury-notif-row">
      <NotifAvatar item={item} />

      <div className="mercury-notif-copy">
        <p className="mercury-notif-text">
          <span className="mercury-notif-name">{item.name}</span>
          {item.verified && <VerifiedBadge />}{" "}
          <span>{item.text}</span>
          {item.more && (
            <>
              {" "}
              <span className="mercury-notif-ellipsis">…</span>{" "}
              <button type="button" className="mercury-notif-more" aria-label="Read more">
                {item.more}
              </button>
            </>
          )}{" "}
          <span className="mercury-notif-time">{item.time}</span>
        </p>
      </div>

      {item.action && (
        <Pressable className="mercury-notif-action" hapticFeedback={false}>
          {item.action}
        </Pressable>
      )}

      {item.thumbnail && <span className="mercury-notif-thumb" aria-hidden />}
    </li>
  );
}

export function MercuryNotifications() {
  const motionOK = useMotionOK();
  const navigate = useNavigate();
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const previous = document.title;
    document.title = "Notifications · Mercury";
    return () => {
      document.title = previous;
    };
  }, []);

  const { container, item } = useMemo(() => {
    const container = {
      hidden: {},
      show: { transition: { staggerChildren: 0.055, delayChildren: 0.02 } },
    };

    const item = motionOK
      ? {
          hidden: { opacity: 0, y: 12 },
          show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: ease.out } },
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
          className="mercury-scroll mercury-notif-scroll"
          initial={motionOK ? "hidden" : false}
          animate="show"
          variants={container}
        >
          <motion.header className="mercury-notif-header" variants={item}>
            <Pressable
              className="mercury-icon-btn"
              aria-label="Back to chats"
              onClick={() => navigate("/chats")}
              hapticFeedback={false}
            >
              <ArrowLeft size={26} strokeWidth={2} aria-hidden />
            </Pressable>

            <h1 className="mercury-notif-title">Notifications</h1>

            <Pressable
              className="mercury-icon-btn"
              aria-label={muted ? "Unmute notifications" : "Mute notifications"}
              aria-pressed={muted}
              onClick={() => setMuted((value) => !value)}
              hapticFeedback={false}
            >
              {muted ? (
                <BellOff size={26} strokeWidth={1.8} aria-hidden />
              ) : (
                <Bell size={26} strokeWidth={1.8} aria-hidden />
              )}
            </Pressable>
          </motion.header>

          <motion.div variants={item}>
            <Pressable className="mercury-notif-follow" hapticFeedback={false}>
              <span className="mercury-notif-follow-icon" aria-hidden>
                <UserRoundPlus size={28} strokeWidth={1.7} />
              </span>
              <span className="mercury-notif-follow-copy">
                <span className="mercury-notif-follow-title">Follow requests</span>
                <span className="mercury-notif-follow-sub">Approve or ignore requests</span>
              </span>
            </Pressable>
          </motion.div>

          <motion.section className="mercury-notif-featured" aria-labelledby="mercury-notif-featured-title" variants={item}>
            <h2 id="mercury-notif-featured-title" className="mercury-notif-section-title">
              Featured
            </h2>
            <ul className="mercury-notif-featured-list">
              {featuredNotifications.map((notification) => (
                <NotificationRow key={notification.id} item={notification} />
              ))}
            </ul>
          </motion.section>

          <motion.div className="mercury-notif-caught" variants={item}>
            <span className="mercury-notif-caught-icon" aria-hidden>
              <Check size={26} strokeWidth={2.2} />
            </span>
            <span className="mercury-notif-caught-copy">
              <span className="mercury-notif-caught-title">You&rsquo;re all caught up</span>
              <button type="button" className="mercury-notif-caught-link">
                See new activity for {CURRENT_USER.handle}
              </button>
            </span>
          </motion.div>

          <motion.section className="mercury-notif-week" aria-labelledby="mercury-notif-week-title" variants={item}>
            <h2 id="mercury-notif-week-title" className="mercury-notif-section-title">
              Last 7 days
            </h2>
            <ul className="mercury-notif-week-list">
              {weekNotifications.map((notification) => (
                <NotificationRow key={notification.id} item={notification} />
              ))}
            </ul>
          </motion.section>
        </motion.div>
      </div>
    </div>
  );
}
