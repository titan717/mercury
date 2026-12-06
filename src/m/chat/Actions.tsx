import { useEffect, useLayoutEffect, useRef, type PointerEvent as RPE } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Px, type PxName } from "../px";
import { swipeOffset } from "../../routes/chats/msgActions";

export const QUICK = ["👍", "❤️", "😂", "🎉", "👀", "🙏"];
const MORE = ["🔥", "😮", "😢", "💯", "✅", "🤝", "😭", "🫡", "💀", "✨", "🙌", "🤔"];

export interface SheetAction {
  icon: PxName;
  label: string;
  run: () => void;
  tone?: "bad";
  hint?: string;
}

/**
 * Hold (touch) or right-click (mouse) menu: a reaction bar on top and actions below,
 * anchored to where it opened. On phones it rises as a bottom sheet.
 */
export function MessageSheet({
  at,
  preview,
  mine,
  reacted,
  onReact,
  actions,
  onClose,
}: {
  at: { x: number; y: number; touch: boolean };
  preview: string;
  mine: boolean;
  reacted: string[];
  onReact: (e: string) => void;
  actions: SheetAction[];
  onClose: () => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), onClose());
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [onClose]);
  const sheet = at.touch || window.innerWidth < 640;
  const W = 260;
  const left = Math.max(8, Math.min(at.x, window.innerWidth - W - 8));
  const top = Math.max(8, Math.min(at.y, window.innerHeight - (actions.length * 38 + 200)));
  const box = useRef<HTMLDivElement>(null);
  // Measure once it's laid out: open upward from the pointer when there's no room below.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || sheet) return;
    const h = el.offsetHeight;
    const room = window.innerHeight - 8;
    const y = at.y + h > room ? Math.max(8, Math.min(at.y - h, room - h)) : at.y;
    el.style.top = `${y}px`;
    el.style.transformOrigin = y < at.y ? "bottom left" : "top left";
  }, [at.y, sheet]);
  return createPortal(
    <div className="msheet-scrim" data-sheet={sheet} onPointerDown={(e) => e.target === e.currentTarget && onClose()} onContextMenu={(e) => (e.preventDefault(), onClose())}>
      <motion.div
        ref={box}
        className="msheet"
        data-sheet={sheet}
        role="menu"
        aria-label="Message actions"
        style={sheet ? undefined : { left, top, width: W }}
        initial={sheet ? { y: 40, opacity: 0 } : { opacity: 0, scale: 0.94, y: -4 }}
        animate={sheet ? { y: 0, opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ type: "spring", stiffness: 560, damping: 36 }}
        drag={sheet ? "y" : false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(_, i) => i.offset.y > 80 && onClose()}
      >
        {sheet && <span className="msheet-grab" aria-hidden />}
        {sheet && preview && (
          <div className="msheet-preview" data-mine={mine}>
            {preview}
          </div>
        )}
        <div className="msheet-reacts" role="group" aria-label="React">
          {[...QUICK, ...(sheet ? [] : [])].map((e, i) => (
            <motion.button
              key={e}
              ref={i === 0 ? first : undefined}
              type="button"
              aria-pressed={reacted.includes(e)}
              aria-label={`React ${e}`}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.02 * i, type: "spring", stiffness: 600, damping: 22 }}
              whileHover={{ scale: 1.25, y: -3 }}
              whileTap={{ scale: 0.85 }}
              onClick={() => (onReact(e), onClose())}
            >
              {e}
            </motion.button>
          ))}
        </div>
        <div className="msheet-more" role="group" aria-label="More reactions">
          {MORE.map((e) => (
            <button key={e} type="button" aria-pressed={reacted.includes(e)} aria-label={`React ${e}`} onClick={() => (onReact(e), onClose())}>
              {e}
            </button>
          ))}
        </div>
        <div className="msheet-list">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              role="menuitem"
              className="msheet-row"
              data-tone={a.tone}
              onClick={() => {
                onClose();
                a.run();
              }}
            >
              <Px name={a.icon} size={14} />
              <span>{a.label}</span>
              {a.hint && <small className="m-mono">{a.hint}</small>}
            </button>
          ))}
        </div>
      </motion.div>
    </div>,
    document.querySelector(".mx") ?? document.body,
  );
}

/**
 * Touch gestures on a message row: swipe right to reply, hold to open the menu,
 * double-tap to heart. Mouse users get right-click and double-click.
 */
export function useMessageGestures(opts: {
  onReply: () => void;
  onHold: (p: { x: number; y: number; touch: boolean }) => void;
  onDouble: () => void;
  disabled?: boolean;
}) {
  const st = useRef<{ x: number; y: number; id: number; t: number; dx: number; held: boolean; locked: "x" | "y" | null; timer: number; el: HTMLElement | null } | null>(null);
  const lastTap = useRef(0);
  const o = useRef(opts);
  o.current = opts;

  const reset = (el: HTMLElement | null) => {
    if (!el) return;
    el.style.transition = "transform .32s var(--spring, cubic-bezier(.2,.9,.3,1.2))";
    el.style.transform = "";
    el.style.setProperty("--swipe", "0");
    el.removeAttribute("data-swiping");
  };

  return {
    onPointerDown: (e: RPE<HTMLElement>) => {
      if (o.current.disabled || e.pointerType === "mouse" || (e.target as HTMLElement).closest("button,a,input,textarea,[role=button]")) return;
      const el = e.currentTarget.querySelector<HTMLElement>(".msg-body") ?? e.currentTarget;
      const s = { x: e.clientX, y: e.clientY, id: e.pointerId, t: Date.now(), dx: 0, held: false, locked: null as "x" | "y" | null, timer: 0, el };
      s.timer = window.setTimeout(() => {
        if (!st.current || st.current.locked) return;
        st.current.held = true;
        navigator.vibrate?.(12);
        o.current.onHold({ x: s.x, y: s.y, touch: true });
      }, 420);
      st.current = s;
    },
    onPointerMove: (e: RPE<HTMLElement>) => {
      const s = st.current;
      if (!s || s.id !== e.pointerId || s.held) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (!s.locked && Math.hypot(dx, dy) > 8) {
        s.locked = Math.abs(dx) > Math.abs(dy) * 1.3 && dx > 0 ? "x" : "y";
        clearTimeout(s.timer);
      }
      if (s.locked !== "x" || !s.el) return;
      const off = swipeOffset(dx);
      const was = s.dx >= 56;
      s.dx = off;
      if (!was && off >= 56) navigator.vibrate?.(8);
      s.el.style.transition = "none";
      s.el.style.transform = `translateX(${off}px)`;
      s.el.style.setProperty("--swipe", String(Math.min(1, off / 56)));
      s.el.setAttribute("data-swiping", off >= 56 ? "armed" : "on");
    },
    onPointerUp: (e: RPE<HTMLElement>) => {
      const s = st.current;
      st.current = null;
      if (!s) return;
      clearTimeout(s.timer);
      reset(s.el);
      if (s.held) return;
      if (s.locked === "x" && s.dx >= 56) return o.current.onReply();
      if (!s.locked && Date.now() - s.t < 300) {
        const now = Date.now();
        if (now - lastTap.current < 300) {
          lastTap.current = 0;
          navigator.vibrate?.(10);
          o.current.onDouble();
        } else lastTap.current = now;
      }
      void e;
    },
    onPointerCancel: () => {
      const s = st.current;
      st.current = null;
      if (!s) return;
      clearTimeout(s.timer);
      reset(s.el);
    },
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => {
      if (o.current.disabled) return;
      if ((e.target as HTMLElement).closest("a,input,textarea")) return;
      e.preventDefault();
      if (st.current?.held) return;
      o.current.onHold({ x: e.clientX, y: e.clientY, touch: false });
    },
    onDoubleClick: (e: React.MouseEvent<HTMLElement>) => {
      if (o.current.disabled || (e.target as HTMLElement).closest("button,a,input,textarea,[role=button]")) return;
      window.getSelection()?.removeAllRanges();
      o.current.onDouble();
    },
  };
}
