import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation, useOutlet } from "react-router-dom";
import { ease, useMotionOK } from "../../lib/motion";
import { Drawer, DrawerBody, useLeoUI, useWide } from "./components/Chrome";
import "../tokens.css";
import "./leo.css";

/** Section key: transitions run between sections, not on every param change inside one. */
function sectionOf(path: string) {
  const m = path.match(/^\/leo\/(c|agents|connectors|skills|scheduled|knowledge|apis)(?:\/([^/]+))?/);
  if (!m) return "home";
  if (m[1] === "c") return `c-${m[2]}`;
  if (m[1] === "agents" && m[2]) return `agent-${m[2]}`;
  return m[1];
}

/** leo shell: drawer (sidebar on desktop) + an animated route stage. */
export function LeoLayout() {
  const ok = useMotionOK();
  const outlet = useOutlet();
  const { pathname } = useLocation();
  const wide = useWide();
  const drawer = useLeoUI((s) => s.drawer);

  useEffect(() => {
    const prev = document.title;
    document.title = "leo · Mercury";
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <div className={`mercury leo ${wide ? "is-wide" : ""}`}>
      {wide && (
        <aside className="leo-sidebar" aria-label="leo menu">
          <DrawerBody showBack={false} onNavigate={() => {}} />
        </aside>
      )}
      <motion.main
        className="leo-stage"
        animate={ok && !wide ? { x: drawer ? 60 : 0, scale: drawer ? 0.94 : 1, opacity: drawer ? 0.5 : 1, borderRadius: drawer ? 28 : 0 } : undefined}
        transition={{ type: "spring", stiffness: 380, damping: 38 }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={sectionOf(pathname)}
            className="leo-page"
            initial={ok ? { opacity: 0, y: 10, filter: "blur(4px)" } : { opacity: 0 }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={ok ? { opacity: 0, y: -6, filter: "blur(3px)" } : { opacity: 0 }}
            transition={{ duration: 0.22, ease: ease.out }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </motion.main>
      {!wide && <Drawer />}
    </div>
  );
}
