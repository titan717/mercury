import { HttpError } from "./httpError";
import { isMissingRoute } from "./missing";

/** Backend error codes -> one calm line each. Unknown codes fall back to the server's message. */
export const AUTH_MESSAGES: Record<string, string> = {
  username_taken: "That username is taken. Try another.",
  invalid_username: "Usernames are 3-24 lowercase letters, numbers, dots or underscores.",
  weak_password: "Use at least 8 characters for your password.",
  invalid_password: "That password is too long.",
  email_taken: "That email already has an account. Try signing in.",
  invalid_email: "That email doesn't look right.",
  unauthorized: "That username, email or password isn't right.",
  invalid_credentials: "That username, email or password isn't right.",
  wrong_password: "Your current password isn't right.",
  invalid_token: "That link is invalid or has expired.",
  token_expired: "That link has expired. Request a new one.",
  already_verified: "Your email is already verified.",
  rate_limited: "Too many tries. Wait a minute and try again.",
  network: "Can't reach the server. Check your connection.",
  too_young: "You need to be at least 13 to use Mercury.",
  same_password: "Pick a password you haven't used here before.",
  already_friends: "You're already friends.",
};

export const COMING_SOON = "This isn't available on this server yet.";

/** Friendly one-line message for an auth (or any API) failure. */
export function authError(e: unknown, context?: "login" | "change-password"): string {
  if (isMissingRoute(e)) return COMING_SOON;
  if (e instanceof HttpError) {
    if (e.code === "unauthorized" && context === "change-password") return AUTH_MESSAGES.wrong_password;
    if (e.code === "locked") return e.message || "Too many wrong passwords. Try again in a few minutes, or reset your password.";
    const m = AUTH_MESSAGES[e.code];
    if (m) return m;
    if (e.status === 0) return AUTH_MESSAGES.network;
    if (e.status >= 500) return "Something went wrong on the server. Try again in a moment.";
    return e.message;
  }
  if (e instanceof Error) return e.message;
  return "Something went wrong.";
}
