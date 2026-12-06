import { create } from "zustand";
import { uuid } from "../lib/id";

/** Status dot colour: info = accent, success, warning, error = danger. */
export type ToastKind = "info" | "success" | "warning" | "error";
export interface ToastAction { label: string; onClick: () => void }
export interface Toast { id: string; kind: ToastKind; text: string; action?: ToastAction }

/** Every toast stays 3s, then leaves on its own (or earlier with a swipe). */
export const TOAST_MS = 3000;
const MAX = 3;

interface ToastState {
  toasts: Toast[];
  push: (text: string, kind?: ToastKind, action?: ToastAction) => string;
  dismiss: (id: string) => void;
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (text, kind = "info", action) => {
    const line = text.replace(/\s+/g, " ").trim();
    // Same line already showing: restart its timer instead of stacking a duplicate.
    const dup = get().toasts.find((t) => t.text === line && t.kind === kind);
    const id = dup?.id ?? uuid();
    if (!dup) set({ toasts: [...get().toasts.slice(-(MAX - 1)), { id, kind, text: line, action }] });
    clearTimeout(timers.get(id));
    // Toasts with an action stay longer so there's time to reach the button.
    timers.set(id, setTimeout(() => get().dismiss(id), action ? TOAST_MS * 2 : TOAST_MS));
    return id;
  },
  dismiss: (id) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
}));

export const toast = {
  info: (t: string) => useToasts.getState().push(t, "info"),
  success: (t: string, o?: { action?: ToastAction }) => useToasts.getState().push(t, "success", o?.action),
  warn: (t: string) => useToasts.getState().push(t, "warning"),
  error: (t: string) => useToasts.getState().push(t, "error"),
};
