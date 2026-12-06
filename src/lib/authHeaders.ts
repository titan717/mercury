import { API_URL, USE_MOCKS } from "../config";

/**
 * How this build authenticates to api.secrets.
 *
 * - "cookie": the API sits behind the app's own origin (`/api/*`, see vercel.json), so the session
 *   is an HttpOnly cookie the server sets. Scripts never see it. Mutations carry `x-mx-csrf`.
 * - "bearer": the API is on another origin (local dev against :8080, self-hosted setups). The
 *   token lives in memory for this tab only and is never written to storage.
 */
export const COOKIE_TOKEN = "cookie";

export function isSameOriginApi(url: string = API_URL, here = typeof location === "undefined" ? "" : location.origin): boolean {
  if (!url) return true;
  if (url.startsWith("/")) return true;
  try {
    return new URL(url).origin === here;
  } catch {
    return false;
  }
}

export const SESSION_MODE: "cookie" | "bearer" = !USE_MOCKS && isSameOriginApi() ? "cookie" : "bearer";

/** Headers for an authenticated request with the given in-memory token (or the cookie marker). */
export function authHeadersFor(token: string | null | undefined): Record<string, string> {
  if (!token) return SESSION_MODE === "cookie" ? { "x-mx-session": "cookie", "x-mx-csrf": "1" } : {};
  if (token === COOKIE_TOKEN) return { "x-mx-session": "cookie", "x-mx-csrf": "1" };
  return { Authorization: `Bearer ${token}` };
}
