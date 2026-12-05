/**
 * The demo sandbox. "Try the demo" seeds the in-memory API, signs in as the demo user and
 * reloads into it. Leaving wipes the sandbox and returns to the real server.
 */
import { DEMO_KEY, ENV_USE_MOCKS } from "../config";
import { resetMockDB, saveDB } from "../api/mock/db";
import { appUrl } from "../root";

/** Seed a fresh sandbox, sign in as the demo user and reload into /chats. */
export function enterDemo(go: (url: string) => void = (u) => window.location.assign(u)) {
  const db = resetMockDB();
  db.session = true;
  db.me = "u_ava";
  saveDB();
  try {
    localStorage.setItem(DEMO_KEY, "1");
  } catch {
    /* storage blocked: the demo still runs for this page load via ENV_USE_MOCKS only */
  }
  go(appUrl("/chats"));
}

/** Drop the sandbox and go to a real route (default: create an account). */
export function leaveDemo(to = "/signup", go: (url: string) => void = (u) => window.location.assign(u)) {
  try {
    localStorage.removeItem(DEMO_KEY);
  } catch {
    /* ignore */
  }
  const db = resetMockDB();
  db.session = false;
  saveDB();
  go(appUrl(to));
}

/** True when this build is pinned to the mock (tests, offline dev), so there is no "real" to leave to. */
export const DEMO_PINNED = ENV_USE_MOCKS;
