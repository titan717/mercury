import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/bricolage-grotesque/standard.css";
import "./site.css";
import { App } from "./App";
import { IN_APP } from "./lib/site";

// Served by the app at /welcome/: this visit counts, so "/" opens the app next time.
if (IN_APP) {
  try {
    localStorage.setItem("mercury.welcomed", "1");
  } catch {
    /* storage blocked */
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
