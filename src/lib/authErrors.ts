import { HttpError } from "./httpError";
import { isMissingRoute } from "./missing";

/** Backend error codes -> one calm line each: what happened and what to do next. */
export const AUTH_MESSAGES: Record<string, string> = {
  username_taken: "That username is taken. Try another.",
  username_reserved: "That username is reserved. Try another.",
  invalid_username: "Usernames are 3 to 24 characters: a to z, 0 to 9, dots and _.",
  weak_password: "Use at least 8 characters for your password.",
  invalid_password: "That password is too long. Use 200 characters or fewer.",
  invalid_email: "That email doesn't look right. Check it and try again.",
  invalid_credentials: "Wrong username, email or password.",
  unauthorized: "Wrong username, email or password.",
  wrong_password: "Your current password isn't right. Try again.",
  same_password: "That's your current password. Choose a different one.",
  session_revoked: "This session was signed out. Sign in again.",
  invalid_request: "Check the fields above and try again.",
  origin_not_allowed: "This app isn't allowed to talk to that server. Check the server URL in Settings.",
  invalid_token: "That link is invalid or was already used. Request a new one.",
  token_expired: "That link has expired. Request a new one.",
  validation_error: "Check the fields above and try again.",
  network: "Can't reach the server. Check your connection and try again.",
};

/** Shown when a server does not implement an endpoint (404/405/501). */
export const NOT_ON_SERVER = "This server doesn't support that yet. Ask whoever runs it to update.";

function wait(seconds?: number): string {
  if (!seconds) return "Wait a minute and try again.";
  if (seconds < 60) return `Try again in ${Math.ceil(seconds)} seconds.`;
  return `Try again in ${Math.ceil(seconds / 60)} minutes.`;
}

/** Friendly one-line message for an auth (or any API) failure. */
export function authError(e: unknown, context?: "login" | "change-password"): string {
  if (isMissingRoute(e)) return NOT_ON_SERVER;
  if (e instanceof HttpError) {
    if (e.status === 429 || e.code === "rate_limited") return `Too many tries. ${wait(e.retryAfter)}`;
    if (context === "change-password" && (e.code === "unauthorized" || e.code === "invalid_credentials"))
      return AUTH_MESSAGES.wrong_password;
    if (context === "login" && e.status === 401) return AUTH_MESSAGES.invalid_credentials;
    const m = AUTH_MESSAGES[e.code];
    if (m) return m;
    if (e.status === 0) return AUTH_MESSAGES.network;
    if (e.status >= 500) return "Something went wrong on the server. Try again in a moment.";
    return e.message;
  }
  if (e instanceof Error) return e.message;
  return "Something went wrong. Try again.";
}
