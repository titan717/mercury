import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Asterisk,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Images,
  MapPin,
  QrCode,
  UserRoundPlus,
} from "lucide-react";
import { ease, useMotionOK } from "../lib/motion";
import { mercuryProfile } from "./mockData";
import { Pressable } from "./components/Pressable";
import { VerifiedBadge } from "./components/VerifiedBadge";
import "./tokens.css";
import "./mercury.css";
import "./profile.css";

export const PROFILE_PATH = `/mercury/profile/${mercuryProfile.handle}`;

/** A glow-and-stars banner, drawn in CSS so Mercury ships without photos. */
export function ProfileBanner() {
  return (
    <div className="mercury-profile-banner" aria-hidden>
      <span className="mercury-profile-banner-glow" />
      <span className="mercury-profile-banner-figure" />
      <span className="mercury-profile-banner-streak" />
    </div>
  );
}

export function ProfileAvatar({ size = "lg" }: { size?: "lg" | "md" }) {
  return (
    <span className={`mercury-profile-avatar ${size === "md" ? "is-md" : ""}`} aria-hidden>
      <span className="mercury-profile-avatar-face">{mercuryProfile.initials}</span>
    </span>
  );
}

function ProfileMark() {
  return (
    <span className="mercury-profile-mark" role="img" aria-label="Mercury member">
      <Asterisk size={10} strokeWidth={2.2} aria-hidden />
    </span>
  );
}

function ProfileHandle() {
  return (
    <p className="mercury-profile-handle">
      <span>@{mercuryProfile.handle}</span>
      <ProfileMark />
    </p>
  );
}

export function MercuryProfile() {
  const navigate = useNavigate();
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    const previous = document.title;
    document.title = `${mercuryProfile.name} · Mercury`;
    return () => {
      document.title = previous;
    };
  }, []);

  function goBack() {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate("/mercury/docks/test-ui");
  }

  return (
    <div className="mercury">
      <div className="mercury-column mercury-profile-column">
        <div className="mercury-profile-scroll">
          <div className="mercury-profile-hero">
            <ProfileBanner />

            <div className="mercury-profile-actions">
              <Pressable
                className="mercury-profile-fab"
                aria-label="Back"
                onClick={goBack}
                hapticFeedback={false}
              >
                <ChevronLeft size={32} strokeWidth={2.2} aria-hidden />
              </Pressable>

              <Pressable
                className="mercury-profile-fab"
                aria-label="Share profile"
                hapticFeedback={false}
              >
                <QrCode size={27} strokeWidth={2} aria-hidden />
              </Pressable>
            </div>

            <div className="mercury-profile-sheet">
              <ProfileAvatar />

              <div className="mercury-profile-body">
                <h1 className="mercury-profile-name">
                  <span>{mercuryProfile.name}</span>
                  {mercuryProfile.verified && <VerifiedBadge />}
                </h1>

                <ProfileHandle />

                <p className="mercury-profile-bio">{mercuryProfile.bio}</p>

                <p className="mercury-profile-meta">
                  <span>
                    <MapPin size={18} strokeWidth={1.9} aria-hidden />
                    {mercuryProfile.location}
                  </span>
                  <span className="mercury-profile-dot" aria-hidden>
                    ·
                  </span>
                  <span>
                    <CalendarDays size={18} strokeWidth={1.9} aria-hidden />
                    Joined {mercuryProfile.joined}
                  </span>
                </p>

                <Pressable
                  className="mercury-profile-primary"
                  aria-pressed={requested}
                  onClick={() => setRequested((value) => !value)}
                  hapticFeedback={false}
                >
                  {requested ? (
                    <>
                      <Check size={22} strokeWidth={2.4} aria-hidden />
                      Request sent
                    </>
                  ) : (
                    <>
                      <UserRoundPlus size={22} strokeWidth={2.2} aria-hidden />
                      Add Friend
                    </>
                  )}
                </Pressable>

                <div className="mercury-profile-rule" />

                <Pressable className="mercury-profile-row" hapticFeedback={false}>
                  <Images size={26} strokeWidth={1.9} aria-hidden />
                  <span>Media, files and links</span>
                  <ChevronRight size={24} strokeWidth={2} aria-hidden />
                </Pressable>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Compact profile card shown over a dock, with a route into the full page. */
export function MercuryProfileSheet({ onClose }: { onClose: () => void }) {
  const motionOK = useMotionOK();
  const navigate = useNavigate();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      className="mercury-profile-backdrop"
      role="presentation"
      onClick={onClose}
      initial={motionOK ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      exit={motionOK ? { opacity: 0 } : undefined}
      transition={{ duration: 0.22, ease: ease.out }}
    >
      <motion.section
        className="mercury-profile-preview"
        role="dialog"
        aria-modal="true"
        aria-label={`${mercuryProfile.name}'s profile`}
        onClick={(event) => event.stopPropagation()}
        initial={motionOK ? { y: 72, opacity: 0 } : false}
        animate={{ y: 0, opacity: 1 }}
        exit={motionOK ? { y: 64, opacity: 0 } : { opacity: 0 }}
        transition={{ duration: 0.3, ease: ease.out }}
      >
        <span className="mercury-profile-grabber" aria-hidden />

        <div className="mercury-profile-preview-hero">
          <ProfileBanner />
          <ProfileAvatar size="md" />
        </div>

        <div className="mercury-profile-preview-body">
          <h2 className="mercury-profile-preview-name">
            <span>{mercuryProfile.name}</span>
            {mercuryProfile.verified && <VerifiedBadge />}
          </h2>

          <ProfileHandle />

          <p className="mercury-profile-preview-bio">{mercuryProfile.bio}</p>

          <Pressable
            className="mercury-profile-primary is-preview"
            onClick={() => navigate(PROFILE_PATH)}
            hapticFeedback={false}
          >
            View Full Profile
          </Pressable>
        </div>
      </motion.section>
    </motion.div>
  );
}
