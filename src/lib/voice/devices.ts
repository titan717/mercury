/**
 * Microphone and camera readiness for calls: permission state, the devices this browser can see,
 * and the person's chosen devices (kept in this browser).
 */
import { useCallback, useEffect, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type MediaKind = "mic" | "camera";
/** prompt: not asked yet. denied: blocked in the browser. none: no device plugged in. in_use: another app holds it. */
export type MediaPermission = "unknown" | "prompt" | "granted" | "denied" | "none" | "in_use" | "unsupported";

export interface DeviceOption {
  id: string;
  label: string;
}

interface DevicePrefs {
  mic: string;
  camera: string;
  speaker: string;
  set: (p: Partial<Pick<DevicePrefs, "mic" | "camera" | "speaker">>) => void;
}

export const useDevicePrefs = create<DevicePrefs>()(
  persist((set) => ({ mic: "", camera: "", speaker: "", set: (p) => set(p) }), {
    name: "mercury.calls.devices.v1",
    version: 1,
    partialize: (s) => ({ mic: s.mic, camera: s.camera, speaker: s.speaker }) as Partial<DevicePrefs>,
  }),
);

export type BrowserFamily = "chromium" | "firefox" | "safari" | "other";

export function browserFamily(ua: string): BrowserFamily {
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Edg\/|Chrome\/|Chromium\//.test(ua)) return "chromium";
  if (/Safari\//.test(ua)) return "safari";
  return "other";
}

/** How to un-block the mic or camera, per browser. */
export function reEnableSteps(family: BrowserFamily, kind: MediaKind): string[] {
  const what = kind === "mic" ? "Microphone" : "Camera";
  switch (family) {
    case "chromium":
      return [
        "Select the site controls icon to the left of the address bar.",
        `Set ${what} to Allow.`,
        "Reload this page.",
      ];
    case "firefox":
      return [
        "Select the permissions icon to the left of the address bar.",
        `Clear the Blocked setting next to ${what === "Microphone" ? "Use the microphone" : "Use the camera"}.`,
        "Reload this page and choose Allow when asked.",
      ];
    case "safari":
      return [
        "Open Safari, then Settings for This Website (or Safari > Settings > Websites).",
        `Set ${what} to Allow.`,
        "Reload this page.",
      ];
    default:
      return [`Open this site's permissions in your browser settings.`, `Allow ${what.toLowerCase()} access.`, "Reload this page."];
  }
}

/** Map a getUserMedia failure to a permission state. Exported for tests. */
export function mediaErrorState(e: unknown): MediaPermission {
  const name = (e as { name?: string })?.name ?? "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "none";
  if (name === "NotReadableError" || name === "AbortError") return "in_use";
  return "unknown";
}

export function friendlyMediaError(e: unknown): string {
  switch (mediaErrorState(e)) {
    case "denied":
      return "The browser blocked your microphone or camera. Allow it in site settings, then try again.";
    case "none":
      return "No microphone or camera found. Plug one in, then pick it in Calls.";
    case "in_use":
      return "Another app is using your microphone or camera. Close it, then try again.";
    default:
      return (e as Error)?.message || "Couldn't start your microphone or camera.";
  }
}

const PERM_NAME: Record<MediaKind, string> = { mic: "microphone", camera: "camera" };

async function queryPermission(kind: MediaKind): Promise<MediaPermission> {
  try {
    const st = await navigator.permissions.query({ name: PERM_NAME[kind] as PermissionName });
    return st.state as MediaPermission;
  } catch {
    // Some browsers (older Firefox) don't expose camera/microphone here: we learn on first use.
    return "unknown";
  }
}

/**
 * Live view of mic and camera: permission, devices, and a way to ask for access.
 * Device labels are only visible after access is granted, so unnamed devices get numbered.
 */
export function useMediaDevices() {
  const supported = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
  const [perm, setPerm] = useState<Record<MediaKind, MediaPermission>>({ mic: supported ? "unknown" : "unsupported", camera: supported ? "unknown" : "unsupported" });
  const [devices, setDevices] = useState<{ mic: DeviceOption[]; camera: DeviceOption[]; speaker: DeviceOption[] }>({ mic: [], camera: [], speaker: [] });
  const [asking, setAsking] = useState<MediaKind | null>(null);

  const refresh = useCallback(async () => {
    if (!supported) return;
    const list = await navigator.mediaDevices.enumerateDevices().catch(() => [] as MediaDeviceInfo[]);
    const pick = (k: MediaDeviceKind, noun: string) =>
      list
        .filter((d) => d.kind === k && d.deviceId)
        .map((d, i) => ({ id: d.deviceId, label: d.label || `${noun} ${i + 1}` }));
    const next = { mic: pick("audioinput", "Microphone"), camera: pick("videoinput", "Camera"), speaker: pick("audiooutput", "Speaker") };
    setDevices(next);
    const [m, c] = await Promise.all([queryPermission("mic"), queryPermission("camera")]);
    // enumerateDevices returns placeholder entries (empty deviceId) before access; an empty kind
    // after access, or a kind with no entries at all, means nothing is plugged in.
    const anyOf = (k: MediaDeviceKind) => list.some((d) => d.kind === k);
    setPerm((p) => ({
      mic: !anyOf("audioinput") ? "none" : m === "unknown" ? (p.mic === "none" ? "unknown" : p.mic) : m,
      camera: !anyOf("videoinput") ? "none" : c === "unknown" ? (p.camera === "none" ? "unknown" : p.camera) : c,
    }));
  }, [supported]);

  useEffect(() => {
    if (!supported) return;
    void refresh();
    const md = navigator.mediaDevices;
    md.addEventListener?.("devicechange", refresh);
    const statuses: PermissionStatus[] = [];
    for (const k of ["mic", "camera"] as MediaKind[]) {
      navigator.permissions
        ?.query({ name: PERM_NAME[k] as PermissionName })
        .then((st) => {
          st.onchange = () => void refresh();
          statuses.push(st);
        })
        .catch(() => {});
    }
    return () => {
      md.removeEventListener?.("devicechange", refresh);
      statuses.forEach((s) => (s.onchange = null));
    };
  }, [supported, refresh]);

  const request = useCallback(
    async (kind: MediaKind) => {
      if (!supported) return;
      setAsking(kind);
      try {
        const stream = await navigator.mediaDevices.getUserMedia(kind === "mic" ? { audio: true } : { video: true });
        stream.getTracks().forEach((t) => t.stop());
        setPerm((p) => ({ ...p, [kind]: "granted" }));
      } catch (e) {
        setPerm((p) => ({ ...p, [kind]: mediaErrorState(e) }));
      } finally {
        setAsking(null);
        await refresh();
      }
    },
    [supported, refresh],
  );

  return { supported, perm, devices, asking, request, refresh };
}
