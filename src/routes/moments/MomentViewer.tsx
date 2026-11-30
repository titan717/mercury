import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useMotionValue, useTransform } from "framer-motion";
import { ChevronLeft, ChevronRight, Eye, Pause, Play, Trash2, X } from "lucide-react";
import type { MomentGroup, User } from "@shared";
import { AuthImage, Avatar, IconButton, Modal, RingLoader } from "../../ui";
import { bgFor, timeAgo, useMoments } from "../../lib/features/moments";
import { momentsApi } from "../../lib/features/api";
import { useConfirm } from "../../lib/features/Confirm";
import { errorMessage } from "../../lib/api";
import { toast } from "../../stores/toast";
import { myId } from "../../stores/session";
import { dur, ease, spring, useMotionOK } from "../../lib/motion";
import { haptic } from "../../lib/haptics";
import { barFill, dragFeel, ringLayoutId, shouldDismiss, step } from "./viewerLogic";

const DURATION_TEXT = 5000;
const DURATION_IMAGE = 6500;

/** Full-screen story viewer: progress bars, tap/arrow navigation, hold to pause. */
export function MomentViewer({ userId, onClose }: { userId: string; onClose: () => void }) {
  const groups = useMoments((s) => s.groups);
  const markViewed = useMoments((s) => s.markViewed);
  const removeLocal = useMoments((s) => s.removeLocal);
  // Snapshot the order on open so groups don't jump while viewing.
  const [order] = useState(() => groups.map((g) => g.user.id));
  const [gi, setGi] = useState(() => Math.max(0, order.indexOf(userId)));
  const group: MomentGroup | undefined = groups.find((g) => g.user.id === order[gi]);
  const [mi, setMi] = useState(() => {
    const g = groups.find((x) => x.user.id === userId);
    const first = g?.moments.findIndex((m) => !m.viewed) ?? -1;
    return first >= 0 && g?.user.id !== myId() ? first : 0;
  });
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showViewers, setShowViewers] = useState(false);
  const { confirm, dialog, open: confirmOpen } = useConfirm();
  const moment = group?.moments[Math.min(mi, (group?.moments.length ?? 1) - 1)];
  const mine = group?.user.id === myId();
  const holdRef = useRef(false);
  const ok = useMotionOK();
  const [dragging, setDragging] = useState(false);
  const y = useMotionValue(0);
  const scale = useTransform(y, (v) => dragFeel(v).scale);
  const backdrop = useTransform(y, (v) => dragFeel(v).backdrop);
  // Shared element only for the group the viewer opened on; after moving on, close is a fade.
  const shared = ok && order[gi] === userId;
  const [cardRadius] = useState(() => (typeof window !== "undefined" && window.matchMedia?.("(max-width: 640px)").matches ? 0 : 24));

  const lengths = useCallback(() => order.map((id) => groups.find((g) => g.user.id === id)?.moments.length ?? 0), [order, groups]);
  const go = useCallback(
    (dir: 1 | -1) => {
      if (!group) return onClose();
      const r = step({ gi, mi }, lengths(), dir);
      if (r === "close") return onClose();
      if (r.gi === gi && r.mi === mi) return setProgress(0);
      setGi(r.gi);
      setMi(r.mi);
    },
    [group, gi, mi, lengths, onClose],
  );
  const next = useCallback(() => go(1), [go]);
  const prev = useCallback(() => go(-1), [go]);

  // Close if the group disappears (e.g. all moments deleted/expired).
  useEffect(() => {
    if (!group || !moment) {
      if (gi < order.length - 1) {
        setGi(gi + 1);
        setMi(0);
      } else onClose();
    }
  }, [group, moment, gi, order.length, onClose]);

  useEffect(() => {
    setProgress(0);
    if (moment) markViewed(moment);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment?.id]);

  const stopped = paused || dragging || showViewers || !!confirmOpen;
  useEffect(() => {
    if (!moment || stopped) return;
    const total = moment.kind === "image" ? DURATION_IMAGE : DURATION_TEXT;
    let last = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const dt = t - last;
      last = t;
      setProgress((p) => {
        const np = p + dt / total;
        if (np >= 1) {
          queueMicrotask(next);
          return 1;
        }
        return np;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [moment, stopped, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showViewers || confirmOpen) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [next, prev, onClose, showViewers, confirmOpen]);

  if (!group || !moment) return null;

  const del = async () => {
    if (!(await confirm("Delete this moment?", { body: "It will disappear for everyone who can see it." }))) return;
    try {
      await momentsApi.remove(moment.id);
      removeLocal(moment.id);
      toast.success("Moment deleted");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return createPortal(
    <motion.div className="mv" role="dialog" aria-modal="true" aria-label={`${group.user.display_name}'s moments`}>
      <motion.div className="mv-backdrop-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: dur.base, ease: ease.out }}>
        <motion.div className="mv-backdrop" style={{ opacity: backdrop }} onClick={onClose} />
      </motion.div>
      <motion.div className="mv-side mv-side-l" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <IconButton label="Previous" variant="soft" onClick={prev} disabled={gi === 0 && mi === 0}>
          <ChevronLeft size={20} strokeWidth={1.75} />
        </IconButton>
      </motion.div>
      <motion.div
        className="mv-stage"
        drag="y"
        dragDirectionLock
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.06, bottom: 0.65 }}
        dragSnapToOrigin
        style={{ y, scale: ok ? scale : 1 }}
        onDragStart={() => setDragging(true)}
        onDragEnd={(_, info) => {
          setDragging(false);
          if (shouldDismiss(info.offset.y, info.velocity.y)) {
            haptic();
            onClose();
          }
        }}
      >
        <motion.div
          className="mv-card"
          layoutId={shared ? ringLayoutId(userId) : undefined}
          style={{ borderRadius: cardRadius, ...(moment.kind === "text" ? { background: bgFor(moment.background) } : {}) }}
          initial={shared ? undefined : ok ? { opacity: 0, scale: 0.94 } : { opacity: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={shared ? undefined : { opacity: 0, scale: ok ? 0.94 : 1 }}
          transition={shared ? { layout: { ...spring.soft, duration: 0.3 } } : { duration: dur.base, ease: ease.out }}
        >
          {moment.kind === "image" && moment.attachment ? (
            <>
              <AuthImage path={moment.attachment.url} className="mv-blur" alt="" aria-hidden />
              <AuthImage path={moment.attachment.url} className="mv-img" alt={moment.text || "Moment"} />
            </>
          ) : null}
          {moment.kind === "text" && <p className={`mv-text ${moment.text.length > 140 ? "is-long" : ""}`}>{moment.text}</p>}
          {moment.kind === "image" && moment.text && <p className="mv-caption">{moment.text}</p>}

          <motion.div className="mv-top" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: dur.micro } }} transition={{ duration: dur.fast, delay: shared ? 0.18 : 0 }}>
            <div className="mv-bars" role="progressbar" aria-label="Moment progress" aria-valuemin={1} aria-valuemax={group.moments.length} aria-valuenow={mi + 1}>
              {group.moments.map((m, i) => (
                <span key={m.id} className={`mv-bar ${i === mi ? "is-on" : ""}`}>
                  <span style={{ transform: `scaleX(${barFill(i, mi, progress)})` }} />
                </span>
              ))}
            </div>
            <div className="mv-head">
              <Avatar name={group.user.display_name} src={group.user.avatar_url} seed={group.user.id} size={34} />
              <div className="grow">
                <div className="mv-name truncate">{mine ? "Your moment" : group.user.display_name}</div>
                <div className="mv-time">{timeAgo(moment.created_at)}</div>
              </div>
              <IconButton label={paused ? "Play" : "Pause"} className="mv-ico" onClick={() => setPaused((p) => !p)}>
                {paused ? <Play size={18} strokeWidth={1.75} /> : <Pause size={18} strokeWidth={1.75} />}
              </IconButton>
              {mine && (
                <IconButton label="Delete moment" className="mv-ico" onClick={del}>
                  <Trash2 size={18} strokeWidth={1.75} />
                </IconButton>
              )}
              <IconButton label="Close" className="mv-ico" onClick={onClose}>
                <X size={20} strokeWidth={1.75} />
              </IconButton>
            </div>
          </motion.div>

          <button
            className="mv-tap mv-tap-l"
            aria-label="Previous moment"
            onClick={() => !holdRef.current && !dragging && prev()}
            onPointerDown={() => startHold(holdRef, setPaused)}
            onPointerUp={() => endHold(holdRef, setPaused)}
            onPointerLeave={() => endHold(holdRef, setPaused)}
          />
          <button
            className="mv-tap mv-tap-r"
            aria-label="Next moment"
            onClick={() => !holdRef.current && !dragging && next()}
            onPointerDown={() => startHold(holdRef, setPaused)}
            onPointerUp={() => endHold(holdRef, setPaused)}
            onPointerLeave={() => endHold(holdRef, setPaused)}
          />

          {mine && (
            <button className="mv-views" onClick={() => setShowViewers(true)}>
              <Eye size={16} strokeWidth={1.75} /> {moment.view_count ?? 0} {moment.view_count === 1 ? "view" : "views"}
            </button>
          )}
        </motion.div>
      </motion.div>
      <motion.div className="mv-side mv-side-r" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <IconButton label="Next" variant="soft" onClick={next}>
          <ChevronRight size={20} strokeWidth={1.75} />
        </IconButton>
      </motion.div>
      {showViewers && <ViewersSheet momentId={moment.id} onClose={() => setShowViewers(false)} />}
      {dialog}
    </motion.div>,
    document.body,
  );
}

let holdTimer: ReturnType<typeof setTimeout> | null = null;
function startHold(ref: { current: boolean }, setPaused: (v: boolean) => void) {
  ref.current = false;
  holdTimer = setTimeout(() => {
    ref.current = true;
    setPaused(true);
  }, 220);
}
function endHold(ref: { current: boolean }, setPaused: (v: boolean) => void) {
  if (holdTimer) clearTimeout(holdTimer);
  if (ref.current) {
    setPaused(false);
    setTimeout(() => (ref.current = false), 0);
  }
}

function ViewersSheet({ momentId, onClose }: { momentId: string; onClose: () => void }) {
  const [list, setList] = useState<{ user: User; viewed_at: string }[] | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => momentsApi.viewers(momentId).then((v) => live && setList(v)).catch(() => live && setList([]));
    void load();
    const onView = (e: Event) => (e as CustomEvent).detail?.moment_id === momentId && void load();
    window.addEventListener("secrets:moment-view", onView);
    return () => {
      live = false;
      window.removeEventListener("secrets:moment-view", onView);
    };
  }, [momentId]);
  return (
    <Modal open onClose={onClose} title={list ? `Viewed by ${list.length}` : "Viewers"} size="sm">
      {!list ? (
        <div className="page-loading">
          <RingLoader />
        </div>
      ) : list.length === 0 ? (
        <p className="muted">No views yet. Moments disappear after 24 hours.</p>
      ) : (
        <ul className="mv-viewers">
          {list.map((v) => (
            <li key={v.user.id} className="row">
              <Avatar name={v.user.display_name} src={v.user.avatar_url} seed={v.user.id} size={36} />
              <div className="grow">
                <div className="truncate">{v.user.display_name}</div>
                <div className="faint truncate">@{v.user.username}</div>
              </div>
              <span className="faint">{timeAgo(v.viewed_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
