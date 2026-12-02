import { useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { ease, spring, useMotionOK } from "../../../lib/motion";
import { haptic } from "../../../lib/haptics";
import { Pressable } from "../../components/Pressable";
import type { Question, QuestionSet } from "../types";

/**
 * Clarifying questions as a bottom sheet (PDF p13–15): pager, numbered options, a free-text
 * answer, Skip / Submit. Picking an option on any page but the last moves on by itself.
 */
export function QuestionSheet({ items, onDone }: { items: Question[]; onDone: (answers: (string | null)[] | null) => void }) {
  const ok = useMotionOK();
  const [page, setPage] = useState(0);
  const [dir, setDir] = useState(1);
  const [picked, setPicked] = useState<(string | null)[]>(() => items.map(() => null));
  const [custom, setCustom] = useState<string[]>(() => items.map(() => ""));
  const last = page === items.length - 1;
  const q = items[page];
  const current = picked[page] ?? (custom[page].trim() || null);

  function go(n: number) {
    if (n < 0 || n >= items.length) return;
    setDir(n > page ? 1 : -1);
    setPage(n);
  }

  function choose(opt: string) {
    haptic();
    setPicked((p) => p.map((v, i) => (i === page ? (v === opt ? null : opt) : v)));
    setCustom((c) => c.map((v, i) => (i === page ? "" : v)));
    if (!last && picked[page] !== opt) setTimeout(() => go(page + 1), 280);
  }

  function finish() {
    haptic(12);
    onDone(items.map((_, i) => picked[i] ?? (custom[i].trim() || null)));
  }

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.y > 110 || info.velocity.y > 600) onDone(null);
  }

  return (
    <>
      <motion.div className="leo-sheet-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
      <motion.section
        className="leo-sheet leo-qsheet"
        role="dialog"
        aria-modal="true"
        aria-label="Questions from leo"
        initial={ok ? { y: "100%" } : { opacity: 0 }}
        animate={ok ? { y: 0 } : { opacity: 1 }}
        exit={ok ? { y: "100%" } : { opacity: 0 }}
        transition={{ type: "spring", stiffness: 340, damping: 34 }}
        drag={ok ? "y" : false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.05, bottom: 0.6 }}
        onDragEnd={onDragEnd}
      >
        <span className="leo-sheet-grip" aria-hidden />
        <header className="leo-q-head">
          <div className="leo-pager">
            <Pressable className="leo-pager-btn" aria-label="Previous question" disabled={page === 0} onClick={() => go(page - 1)}>
              <ChevronLeft size={18} aria-hidden />
            </Pressable>
            <span className="leo-pager-count" aria-live="polite">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={page} initial={{ y: dir * 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -dir * 10, opacity: 0 }} transition={{ duration: 0.18 }}>
                  {page + 1}
                </motion.span>
              </AnimatePresence>
              <span>{`of ${items.length}`}</span>
            </span>
            <Pressable className="leo-pager-btn" aria-label="Next question" disabled={last} onClick={() => go(page + 1)}>
              <ChevronRight size={18} aria-hidden />
            </Pressable>
          </div>
          <Pressable className="leo-icon-btn" aria-label="Close questions" onClick={() => onDone(null)}>
            <X size={24} strokeWidth={1.6} aria-hidden />
          </Pressable>
        </header>

        <div className="leo-q-stage">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div
              key={page}
              className="leo-q-page"
              custom={dir}
              initial={ok ? { x: dir * 60, opacity: 0 } : { opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={ok ? { x: -dir * 60, opacity: 0 } : { opacity: 0 }}
              transition={{ duration: 0.3, ease: ease.out }}
            >
              <h2 className="leo-q-title">{q.q}</h2>
              <ol className="leo-q-options">
                {q.options.map((opt, i) => {
                  const on = picked[page] === opt;
                  return (
                    <li key={opt}>
                      <motion.button
                        type="button"
                        className={`leo-q-option ${on ? "is-on" : ""}`}
                        aria-pressed={on}
                        onClick={() => choose(opt)}
                        whileTap={ok ? { scale: 0.98 } : undefined}
                        initial={ok ? { opacity: 0, y: 10 } : false}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.03 + i * 0.04, duration: 0.24, ease: ease.out }}
                      >
                        <span className="leo-q-num">{i + 1}.</span>
                        <span className="leo-q-text">{opt}</span>
                        {on && <motion.span layoutId="leo-q-glow" className="leo-q-glow" transition={spring.pop} aria-hidden />}
                      </motion.button>
                    </li>
                  );
                })}
                <li>
                  <label className={`leo-q-option leo-q-custom ${custom[page].trim() ? "is-on" : ""}`}>
                    <span className="leo-q-num">{q.options.length + 1}.</span>
                    <input
                      value={custom[page]}
                      placeholder="Type your own answer"
                      aria-label="Type your own answer"
                      onChange={(e) => {
                        const v = e.target.value;
                        setCustom((c) => c.map((x, i) => (i === page ? v : x)));
                        if (v) setPicked((p) => p.map((x, i) => (i === page ? null : x)));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && custom[page].trim()) (last ? finish() : go(page + 1));
                      }}
                    />
                  </label>
                </li>
              </ol>
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="leo-q-foot">
          {last ? (
            <Pressable className={`leo-q-submit ${picked.some(Boolean) || custom.some((c) => c.trim()) ? "is-ready" : ""}`} onClick={finish}>
              Submit
            </Pressable>
          ) : (
            <Pressable className={`leo-q-submit ${current ? "is-ready" : ""}`} onClick={() => go(page + 1)}>
              {current ? "Next" : "Skip"}
            </Pressable>
          )}
        </footer>
      </motion.section>
    </>
  );
}

/** What the user chose, kept in the thread (PDF p16). */
export function AnsweredCard({ set }: { set: QuestionSet }) {
  const ok = useMotionOK();
  return (
    <motion.div className="leo-answered" initial={ok ? { opacity: 0, y: 16, scale: 0.97 } : false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring.soft}>
      {set.items.map((it, i) => (
        <div key={it.q} className="leo-answered-row">
          <p className="leo-answered-q">{it.q}</p>
          <motion.span className={`leo-answered-a ${set.answers?.[i] ? "" : "is-skipped"}`} initial={ok ? { opacity: 0, x: -6 } : false} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 + i * 0.08 }}>
            {set.answers?.[i] ?? "Skipped"}
          </motion.span>
        </div>
      ))}
    </motion.div>
  );
}
