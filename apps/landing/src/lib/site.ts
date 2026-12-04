export const REPO_URL = "https://github.com/titan717/mercury";

/** True when the app serves this page at /welcome/ to first-time visitors. */
export const IN_APP = typeof location !== "undefined" && /\/welcome\/?/.test(location.pathname);

const HASH = typeof location !== "undefined" && /(^|\.)pplx\.app$/.test(location.hostname);

/** App root that serves this page at /welcome/, or the hosted app when previewed alone. */
function root() {
  if (IN_APP) return location.pathname.replace(/welcome\/?.*$/, "");
  return "https://getmercury.pplx.app/";
}

/** Leave the welcome page for the app (optionally at a route) and never show it again here. */
export function enterApp(route = "") {
  try {
    localStorage.setItem("mercury.welcomed", "1");
  } catch {
    /* storage blocked: the app gate fails open anyway */
  }
  const r = root();
  const hash = HASH || !IN_APP;
  location.href = route ? (hash ? `${r}#/${route}` : `${r}${route}`) : r;
}
