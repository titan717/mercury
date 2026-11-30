import { useSettings } from "../stores/settings";

/** Short vibration for key interactions; respects the Haptics setting. */
export function haptic(ms = 8) {
  if (useSettings.getState().haptics && typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      /* unsupported */
    }
  }
}
