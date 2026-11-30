import { api } from "../api";
import { isMissingRoute } from "../missing";
import { useSession } from "../../stores/session";

/**
 * Short-lived token for ai.secrets (sent as x-secrets-token) from POST /v1/auth/service-token.
 * Cached until shortly before it expires. If the API doesn't have the route (404) or the call
 * fails, Grace runs without it: the header is simply left out (Secrets tools then can't act).
 */
let cache: { token: string; until: number; owner: string } | null = null;
let missing = false;

export async function getServiceToken(now = Date.now()): Promise<string | null> {
  const owner = useSession.getState().user?.id ?? "";
  if (!useSession.getState().token || missing) return null;
  if (cache && cache.owner === owner && cache.until > now) return cache.token;
  try {
    const r = await api("POST /v1/auth/service-token");
    // Refresh 30s early; tolerate servers that omit expires_in.
    const ttl = Math.max(30, (r.expires_in || 300) - 30) * 1000;
    cache = { token: r.token, until: now + ttl, owner };
    return r.token;
  } catch (e) {
    if (isMissingRoute(e)) missing = true;
    return null;
  }
}

/** For tests and sign-out. */
export function resetServiceToken() {
  cache = null;
  missing = false;
}
