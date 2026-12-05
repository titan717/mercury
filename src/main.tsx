import { BASENAME, HASH_ROUTING } from "./root";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { App } from "./App";
import { queryClient } from "./lib/query";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/jetbrains-mono";
import "./styles/legacy.css";

// Remove the boot splash once React has mounted.
requestAnimationFrame(() => {
  const boot = document.getElementById("boot");
  if (boot) {
    boot.style.opacity = "0";
    setTimeout(() => boot.remove(), 380);
  }
});

// Cross-document view transitions are for the landing to /hello hand-off only. Leaving the app
// for a full reload (entering or leaving the demo) skips them, and a skipped or aborted
// transition is expected, not an error.
type VTEvent = Event & { viewTransition?: { skipTransition(): void; ready: Promise<void>; finished: Promise<void> } | null };
const quiet = (e: VTEvent) => {
  e.viewTransition?.ready.catch(() => {});
  e.viewTransition?.finished.catch(() => {});
};
window.addEventListener("pageswap", (e) => {
  quiet(e as VTEvent);
  (e as VTEvent).viewTransition?.skipTransition();
});
window.addEventListener("pagereveal", (e) => quiet(e as VTEvent));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {HASH_ROUTING ? (
        <HashRouter>
          <App />
        </HashRouter>
      ) : (
        <BrowserRouter basename={BASENAME}>
          <App />
        </BrowserRouter>
      )}
    </QueryClientProvider>
  </StrictMode>,
);
