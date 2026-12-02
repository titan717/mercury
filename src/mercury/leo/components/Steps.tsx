import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, ChevronDown, ChevronRight, CodeXml, Globe, Lightbulb, Wrench } from "lucide-react";
import { ease, useMotionOK } from "../../../lib/motion";
import type { Step, StepKind } from "../types";
import { Bloom, DotLoader, Shimmer } from "./marks";

const ICON: Record<StepKind, typeof Wrench> = { plan: Wrench, code: CodeXml, search: Globe, read: BookOpen, think: Lightbulb };
const VERB: Record<StepKind, string> = { plan: "Updated plan", code: "Ran code", search: "Searched", read: "Read sources", think: "Thought" };

/** "Ran code · Updated plan" — kinds in order of first use (PDF p4). */
export function summaryOf(steps: Step[]) {
  const kinds: StepKind[] = [];
  for (const s of steps) if (!kinds.includes(s.kind)) kinds.push(s.kind);
  const order = kinds.includes("code") ? ["code", ...kinds.filter((k) => k !== "code")] : kinds;
  return order
    .slice(0, 2)
    .map((k) => VERB[k as StepKind])
    .join(" · ");
}

function StepRow({ step, i }: { step: Step; i: number }) {
  const ok = useMotionOK();
  const [open, setOpen] = useState(false);
  const Icon = ICON[step.kind];
  return (
    <motion.li
      className={`leo-step ${step.done ? "is-done" : "is-live"}`}
      initial={ok ? { opacity: 0, x: -6 } : false}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.28, ease: ease.out, delay: Math.min(i, 3) * 0.02 }}
    >
      <button type="button" className="leo-step-btn" onClick={() => step.detail && setOpen((o) => !o)} aria-expanded={step.detail ? open : undefined}>
        <Icon size={17} strokeWidth={1.7} className="leo-step-icon" aria-hidden />
        <span className="leo-step-label">
          <Shimmer on={!step.done}>{step.label}</Shimmer>
        </span>
        {step.detail && (
          <motion.span className="leo-step-chev" animate={{ rotate: open ? 90 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronRight size={16} strokeWidth={1.8} aria-hidden />
          </motion.span>
        )}
      </button>
      <AnimatePresence initial={false}>
        {open && step.detail && (
          <motion.pre
            className="leo-step-detail"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: ease.out }}
          >
            {step.detail}
          </motion.pre>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

/**
 * Collapsible step timeline (PDF p16–19). While a run is live the header carries the loader and
 * the current step label; once finished it settles into a grey summary that can be reopened.
 */
export function StepGroup({ steps, live, loader = "bloom", collapsedWhenDone = true }: { steps: Step[]; live: boolean; loader?: "bloom" | "dots"; collapsedWhenDone?: boolean }) {
  const ok = useMotionOK();
  const [open, setOpen] = useState(live || !collapsedWhenDone);
  useEffect(() => {
    if (live) setOpen(true);
    else if (collapsedWhenDone) setOpen(false);
  }, [live, collapsedWhenDone]);

  const current = [...steps].reverse().find((s) => !s.done) ?? steps[steps.length - 1];
  const label = live ? current?.label ?? "Thinking" : summaryOf(steps);
  const single = steps.length <= 1;

  return (
    <div className={`leo-steps ${live ? "is-live" : "is-done"}`}>
      <button type="button" className="leo-steps-head" onClick={() => !single && setOpen((o) => !o)} aria-expanded={single ? undefined : open}>
        <AnimatePresence initial={false} mode="popLayout">
          {live && (
            <motion.span key="ld" className="leo-steps-loader" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }}>
              {loader === "dots" ? <DotLoader /> : <Bloom />}
            </motion.span>
          )}
        </AnimatePresence>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={label}
            className="leo-steps-title"
            initial={ok ? { opacity: 0, y: 8, filter: "blur(3px)" } : { opacity: 0 }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={ok ? { opacity: 0, y: -8, filter: "blur(3px)" } : { opacity: 0 }}
            transition={{ duration: 0.22, ease: ease.out }}
          >
            <Shimmer on={live}>{label}</Shimmer>
          </motion.span>
        </AnimatePresence>
        {!single || !live ? (
          <motion.span className="leo-steps-chev" animate={{ rotate: open && !single ? 0 : -90 }} transition={{ duration: 0.22 }}>
            <ChevronDown size={18} strokeWidth={1.8} aria-hidden />
          </motion.span>
        ) : null}
      </button>

      <AnimatePresence initial={false}>
        {open && !single && (
          <motion.div
            className="leo-steps-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: ease.out }}
          >
            <motion.span className="leo-steps-rail" aria-hidden initial={ok ? { scaleY: 0 } : false} animate={{ scaleY: 1 }} transition={{ duration: 0.45, ease: ease.out }} />
            <ol className="leo-step-list">
              {steps.map((s, i) => (
                <StepRow key={s.id} step={s} i={i} />
              ))}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
