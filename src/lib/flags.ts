import { create } from "zustand";
import { DEFAULT_FLAGS, type FeatureFlags } from "@shared";
import { apiRaw } from "./api";
import { isMissingRoute } from "./missing";

/**
 * Server-evaluated flags for UX gating only. Authorization always happens server-side.
 * Defaults keep the MVP surface on and experimental modules off until /v1/config answers.
 * A server without /v1/config keeps the defaults; the miss is remembered for the tab so we ask once.
 */
const MISSING_KEY = "mercury.config-missing";
interface FlagsState {
  flags: FeatureFlags;
  loaded: boolean;
  load: () => Promise<void>;
}

export const useFlags = create<FlagsState>((set, get) => ({
  flags: DEFAULT_FLAGS,
  loaded: false,
  async load() {
    if (get().loaded) return;
    if (sessionStorage.getItem(MISSING_KEY) === "1") {
      set({ loaded: true });
      return;
    }
    try {
      const r = await apiRaw<{ features?: Partial<FeatureFlags> }>("GET /v1/config");
      set({ flags: { ...DEFAULT_FLAGS, ...(r?.features ?? {}) }, loaded: true });
    } catch (e) {
      if (isMissingRoute(e)) sessionStorage.setItem(MISSING_KEY, "1");
      set({ loaded: true });
    }
  },
}));
