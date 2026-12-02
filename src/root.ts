/**
 * Where the app is mounted. The bundle lives in `<root>/assets/`, so the
 * parent of this module's URL is the app root, whether that is `/` or a
 * preview sub-path. Router basename and public asset URLs derive from it.
 */
const here = new URL(/* @vite-ignore */ "../", import.meta.url).pathname;
export const ROOT = here.endsWith("/") ? here : `${here}/`;
export const BASENAME = ROOT.replace(/\/$/, "");
(globalThis as { __ROOT__?: string }).__ROOT__ = ROOT;
