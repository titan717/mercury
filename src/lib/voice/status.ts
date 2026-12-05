/** Is the voice service up, and does it have LiveKit configured? Read from GET {VOICE_URL}/health. */
import { useCallback, useEffect, useState } from "react";
import { USE_MOCKS, VOICE_URL } from "../../config";

export type VoiceState = "demo" | "checking" | "ready" | "not_configured" | "unreachable" | "misconfigured";

export interface VoiceStatus {
  state: VoiceState;
  version?: string;
  missing?: string[];
}

/** Interpret a /health response. Exported for tests. */
export async function readVoiceHealth(res: Response): Promise<VoiceStatus> {
  let body: { ok?: boolean; version?: string; livekit_configured?: boolean; missing?: string[]; error?: string } = {};
  try {
    body = await res.json();
  } catch {
    return { state: "unreachable" };
  }
  if (!res.ok) return { state: body.error === "misconfigured" ? "misconfigured" : "unreachable" };
  if (body.livekit_configured === false) return { state: "not_configured", version: body.version, missing: body.missing };
  return { state: "ready", version: body.version };
}

export function voiceCopy(s: VoiceStatus): { title: string; next: string; tone: "ok" | "warn" | "bad" | "idle" } {
  switch (s.state) {
    case "demo":
      return { title: "Calls aren't available in demo mode.", next: "Sign in to a Mercury server with the voice service to make calls.", tone: "idle" };
    case "checking":
      return { title: "Checking the call service.", next: "This takes a moment.", tone: "idle" };
    case "ready":
      return { title: "Calls are ready.", next: "Start a voice or video call from any conversation header.", tone: "ok" };
    case "not_configured":
      return {
        title: "Calls aren't set up on this server",
        next: `The voice service is running but has no LiveKit server.${s.missing?.length ? ` Whoever runs it needs to set ${s.missing.join(", ")}.` : ""}`,
        tone: "warn",
      };
    case "misconfigured":
      return { title: "The call service is misconfigured.", next: "It refused to start with its current settings. Whoever runs it should check its logs.", tone: "bad" };
    case "unreachable":
      return { title: "Can't reach the call service.", next: `Nothing answered at ${VOICE_URL.replace(/^https?:\/\//, "")}. Try again in a bit.`, tone: "bad" };
  }
}

export function useVoiceStatus() {
  const [status, setStatus] = useState<VoiceStatus>({ state: USE_MOCKS ? "demo" : "checking" });
  const check = useCallback(async () => {
    if (USE_MOCKS) return setStatus({ state: "demo" });
    setStatus((s) => ({ ...s, state: "checking" }));
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), 6000);
    try {
      setStatus(await readVoiceHealth(await fetch(`${VOICE_URL}/health`, { signal: ctrl.signal })));
    } catch {
      setStatus({ state: "unreachable" });
    } finally {
      window.clearTimeout(t);
    }
  }, []);
  useEffect(() => {
    void check();
  }, [check]);
  return { status, check };
}
