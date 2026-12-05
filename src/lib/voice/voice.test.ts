import { describe, expect, it } from "vitest";
import { browserFamily, friendlyMediaError, mediaErrorState, reEnableSteps } from "./devices";
import { readVoiceHealth, voiceCopy } from "./status";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("voice health", () => {
  it("reads livekit_configured false as not configured, with the missing vars", async () => {
    const s = await readVoiceHealth(json(200, { ok: true, version: "0.2.0", livekit_configured: false, missing: ["LIVEKIT_URL"] }));
    expect(s).toEqual({ state: "not_configured", version: "0.2.0", missing: ["LIVEKIT_URL"] });
    expect(voiceCopy(s).title).toBe("Calls aren't set up on this server");
    expect(voiceCopy(s).next).toMatch(/LIVEKIT_URL/);
  });
  it("reads a configured service as ready", async () => {
    expect((await readVoiceHealth(json(200, { ok: true, version: "0.2.0", livekit_configured: true }))).state).toBe("ready");
  });
  it("reads a production refusal as misconfigured and junk as unreachable", async () => {
    expect((await readVoiceHealth(json(500, { error: "misconfigured" }))).state).toBe("misconfigured");
    expect((await readVoiceHealth(new Response("<html>", { status: 200 }))).state).toBe("unreachable");
  });
});

describe("media permissions", () => {
  it("maps getUserMedia errors to states", () => {
    expect(mediaErrorState({ name: "NotAllowedError" })).toBe("denied");
    expect(mediaErrorState({ name: "NotFoundError" })).toBe("none");
    expect(mediaErrorState({ name: "NotReadableError" })).toBe("in_use");
    expect(friendlyMediaError({ name: "NotAllowedError" })).toMatch(/site settings/);
  });
  it("detects the browser family for re-enable steps", () => {
    expect(browserFamily("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36")).toBe("chromium");
    expect(browserFamily("Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Safari/537.36 Edg/131.0")).toBe("chromium");
    expect(browserFamily("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0")).toBe("firefox");
    expect(browserFamily("Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15")).toBe("safari");
    for (const f of ["chromium", "firefox", "safari", "other"] as const) {
      const steps = reEnableSteps(f, "mic");
      expect(steps.length).toBeGreaterThanOrEqual(3);
      expect(steps.join(" ")).toMatch(/[Mm]icrophone/);
    }
  });
});
