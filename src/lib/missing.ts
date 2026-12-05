import { create } from "zustand";
import { HttpError } from "./httpError";

/**
 * Endpoints the connected backend doesn't have yet. When a route answers 404 "Route not found"
 * we remember it for this session so screens can hide the entry or say it is unavailable instead
 * of failing again.
 */
interface MissingState {
  missing: Record<string, true>;
  mark: (route: string) => void;
}

export const useMissing = create<MissingState>((set, get) => ({
  missing: {},
  mark: (route) => {
    if (!get().missing[route]) set({ missing: { ...get().missing, [route]: true } });
  },
}));

/** True when the error means "this backend has no such route" (not "this record doesn't exist"). */
export function isMissingRoute(e: unknown): boolean {
  if (!(e instanceof HttpError) || e.status !== 404) return false;
  return /route\b.*not found/i.test(e.message) || e.code === "http_error" || e.message === "Not Found";
}

export const isMissing = (route: string) => !!useMissing.getState().missing[route];
export const useIsMissing = (route: string) => useMissing((s) => !!s.missing[route]);
