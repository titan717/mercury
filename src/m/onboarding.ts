import { useCallback } from "react";
import type { Onboarding } from "@shared";
import { api } from "../lib/api";
import { useSession } from "../stores/session";

/**
 * First run (/start) and one-time hints. Progress lives on the server in user.onboarding
 * (PATCH /v1/me merges it), so it follows the person across reloads and devices.
 */
export const STEPS = ["name", "find", "dock", "keys"] as const;
export type StepId = (typeof STEPS)[number];

export const EMPTY_ONBOARDING: Onboarding = {
  step: "",
  done: [],
  skipped: [],
  completed_at: null,
  hints_seen: [],
};

export function onboardingOf(u: { onboarding?: Onboarding } | null | undefined): Onboarding {
  return { ...EMPTY_ONBOARDING, ...(u?.onboarding ?? {}) };
}

/** Where /start should open: the saved step, else the first one not done or skipped. */
export function resumeStep(ob: Onboarding): StepId {
  if ((STEPS as readonly string[]).includes(ob.step)) return ob.step as StepId;
  return STEPS.find((s) => !ob.done.includes(s) && !ob.skipped.includes(s)) ?? STEPS[0];
}

export function setupLeft(ob: Onboarding) {
  return STEPS.filter((s) => !ob.done.includes(s) && !ob.skipped.includes(s)).length;
}

/**
 * Apply locally first (the UI never waits on it), then save. Returns false if the server
 * didn't take it; the local copy stays so the person isn't sent backwards.
 */
export async function saveOnboarding(patch: Partial<Onboarding>): Promise<boolean> {
  const s = useSession.getState();
  if (!s.user) return false;
  const next = { ...onboardingOf(s.user), ...patch };
  s.setUser({ ...s.user, onboarding: next });
  try {
    const u = await api("PATCH /v1/me", { body: { onboarding: patch } });
    // Keep the newer local value if the person moved on while this was in flight.
    const now = useSession.getState().user;
    if (now) useSession.getState().setUser({ ...now, ...u, onboarding: now.onboarding ?? u.onboarding });
    return true;
  } catch {
    return false;
  }
}

/** A hint shows once per account. Dismissing it records the id; Settings can bring them back. */
export function useHint(id: string) {
  const seen = useSession((s) => (s.user ? onboardingOf(s.user).hints_seen : null));
  const show = seen !== null && !seen.includes(id);
  const dismiss = useCallback(() => {
    const u = useSession.getState().user;
    if (!u) return;
    const list = onboardingOf(u).hints_seen;
    if (list.includes(id)) return;
    void saveOnboarding({ hints_seen: [...list, id].slice(-64) });
  }, [id]);
  return { show, dismiss };
}

export function resetHints() {
  return saveOnboarding({ hints_seen: [] });
}
