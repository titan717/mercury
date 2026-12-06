import { BASENAME, HASH_ROUTING } from "./root";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { App } from "./App";
import { queryClient } from "./lib/query";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/jetbrains-mono";
import "./styles/legacy.css";
import { stashPairingHash } from "./m/device/Connect";
import { reportWebVitals } from "./lib/vitals";

stashPairingHash();
reportWebVitals();

// Remove the boot splash once React has mounted.
requestAnimationFrame(() => {
  const boot = document.getElementById("boot");
  if (boot) {
    boot.style.opacity = "0";
    setTimeout(() => boot.remove(), 380);
  }
});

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
