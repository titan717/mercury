import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, CalendarDays, ChevronRight, Link2, Phone, PhoneMissed, Plus, Video } from "lucide-react";
import { ease, spring, useMotionOK } from "../lib/motion";
import { recentMeetings, type Meeting } from "./mockData";
import { BottomNav, type TabId } from "./components/BottomNav";
import { Pressable } from "./components/Pressable";
import "./tokens.css";
import "./mercury.css";

type RecentFilter = "all" | "missed";

const FILTERS: { id: RecentFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "missed", label: "Missed" },
];

function MeetingRow({ meeting }: { meeting: Meeting }) {
  return (
    <Pressable className="mercury-meeting-row" aria-label={`${meeting.title}, ${meeting.meta}`} hapticFeedback={false}>
      <span className="mercury-meeting-avatar" aria-hidden>
        <Video size={19} strokeWidth={2} />
      </span>

      <span className="mercury-meeting-body">
        <span className="mercury-meeting-name">{meeting.title}</span>
        <span className="mercury-meeting-meta">{meeting.meta}</span>
      </span>

      <span className="mercury-meeting-call" aria-hidden>
        <Phone size={16} strokeWidth={2} />
      </span>
    </Pressable>
  );
}

export function MercuryMeetings() {
  const motionOK = useMotionOK();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabId>("meetings");
  const [filter, setFilter] = useState<RecentFilter>("all");

  useEffect(() => {
    const previous = document.title;
    document.title = "Meetings · Mercury";
    return () => {
      document.title = previous;
    };
  }, []);

  function handleTab(id: TabId) {
    if (id === "chats") {
      navigate("/chats");
      return;
    }
    if (id === "meetings") return;
    setActiveTab(id);
  }

  const meetings = useMemo(
    () => (filter === "all" ? recentMeetings : recentMeetings.filter((meeting) => meeting.missed)),
    [filter],
  );

  const { container, item } = useMemo(() => {
    const container = {
      hidden: {},
      show: { transition: { staggerChildren: 0.06, delayChildren: 0.03 } },
    };

    const item = motionOK
      ? {
          hidden: { opacity: 0, y: 14 },
          show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: ease.out } },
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
          className="mercury-scroll mercury-meetings-scroll"
          initial={motionOK ? "hidden" : false}
          animate="show"
          variants={container}
        >
          <motion.header className="mercury-meetings-header" variants={item}>
            <div className="mercury-meetings-topline">
              <span className="mercury-meetings-mark">Mercury</span>
              <span className="mercury-meetings-date">Sat, 28 Nov</span>
            </div>
            <h1 className="mercury-meetings-title">Meetings</h1>
          </motion.header>

          <motion.section className="mercury-meeting-actions" aria-label="Start a meeting" variants={item}>
            <Pressable className="mercury-tile mercury-tile-new" aria-label="New meeting" pressScale={0.985}>
              <span className="mercury-tile-top">
                <span className="mercury-tile-icon mercury-tile-icon-dark" aria-hidden>
                  <Plus size={21} strokeWidth={2.4} />
                </span>
                <span className="mercury-tile-arrow" aria-hidden>
                  <ArrowUpRight size={19} strokeWidth={2.2} />
                </span>
              </span>
              <span className="mercury-tile-copy">
                <span className="mercury-tile-title">New meeting</span>
                <span className="mercury-tile-sub">Start a room instantly</span>
              </span>
            </Pressable>

            <div className="mercury-tile-pair">
              <Pressable className="mercury-tile mercury-tile-dark" aria-label="Join a meeting">
                <span className="mercury-tile-icon mercury-tile-icon-join" aria-hidden>
                  <Link2 size={19} strokeWidth={2.2} />
                </span>
                <span className="mercury-tile-copy">
                  <span className="mercury-tile-title">Join</span>
                  <span className="mercury-tile-sub">With a code</span>
                </span>
              </Pressable>

              <Pressable className="mercury-tile mercury-tile-dark" aria-label="Schedule a meeting">
                <span className="mercury-tile-icon" aria-hidden>
                  <CalendarDays size={19} strokeWidth={2.2} />
                </span>
                <span className="mercury-tile-copy">
                  <span className="mercury-tile-title">Schedule</span>
                  <span className="mercury-tile-sub">For later</span>
                </span>
              </Pressable>
            </div>
          </motion.section>

          <motion.section className="mercury-recent" aria-labelledby="mercury-recent-title" variants={item}>
            <div className="mercury-recent-head">
              <h2 id="mercury-recent-title" className="mercury-recent-title">
                Recent
              </h2>

              <div className="mercury-segment" role="group" aria-label="Filter recent meetings">
                {FILTERS.map(({ id, label }) => {
                  const isActive = filter === id;

                  return (
                    <Pressable
                      key={id}
                      className={`mercury-segment-btn ${isActive ? "is-active" : ""}`}
                      onClick={() => setFilter(id)}
                      aria-pressed={isActive}
                      hapticFeedback={false}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="mercury-segment-pill"
                          className="mercury-segment-pill"
                          transition={motionOK ? spring.pop : { duration: 0 }}
                          aria-hidden
                        />
                      )}
                      <span className="mercury-segment-label">{label}</span>
                    </Pressable>
                  );
                })}
              </div>
            </div>

            {meetings.length > 0 ? (
              <>
                <p className="mercury-day-label">Yesterday</p>
                <ul className="mercury-meeting-list">
                  {meetings.map((meeting) => (
                    <li key={meeting.id}>
                      <MeetingRow meeting={meeting} />
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="mercury-meetings-empty" role="status">
                <span className="mercury-meetings-empty-icon" aria-hidden>
                  <PhoneMissed size={21} strokeWidth={1.9} />
                </span>
                <p className="mercury-meetings-empty-title">No missed meetings</p>
                <p className="mercury-meetings-empty-sub">You&rsquo;re all caught up.</p>
              </div>
            )}

            <Pressable className="mercury-history-link" hapticFeedback={false}>
              All call history
              <ChevronRight size={16} strokeWidth={2.2} aria-hidden />
            </Pressable>
          </motion.section>
        </motion.div>

        <BottomNav active={activeTab} onChange={handleTab} />
      </div>
    </div>
  );
}
