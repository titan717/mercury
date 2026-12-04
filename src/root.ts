/**
 * Where the app is mounted. The bundle lives in `<root>/assets/`, so the
 * parent of this module's URL is the app root, whether that is `/` or a
 * preview sub-path. Router basename and public asset URLs derive from it.
 */
const here = new URL(/* @vite-ignore */ "../", import.meta.url).pathname;
export const ROOT = here.endsWith("/") ? here : `${here}/`;
export const BASENAME = ROOT.replace(/\/$/, "");
(globalThis as { __ROOT__?: string }).__ROOT__ = ROOT;

/**
 * Static hosts without an SPA fallback (pplx.app) 404 on a reload of
 * `/chats/:id`, so there the router keeps the route in the hash instead.
 * Vercel and the dev server rewrite to index.html and keep clean URLs.
 */
export const HASH_ROUTING =
  import.meta.env.VITE_ROUTER === "hash" ||
  (import.meta.env.VITE_ROUTER !== "browser" &&
    typeof location !== "undefined" &&
    /(^|\.)pplx\.app$/.test(location.hostname));

/** Absolute URL of an app route, for full-page navigations. */
export function appUrl(route: string): string {
  const r = route.startsWith("/") ? route : `/${route}`;
  return HASH_ROUTING ? `${ROOT}#${r}` : `${BASENAME}${r}`;
}
