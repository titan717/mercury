import { beforeEach, describe, expect, it } from "vitest";
import { accentFor, loadProgress, nextSteps, paceSettings, saveProgress, toneFromAccent } from "./onboarding";

describe("onboarding", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips the avatar tone through user.accent", () => {
    expect(toneFromAccent(accentFor("mint"))).toBe("mint");
    expect(toneFromAccent("#ff0000")).toBeNull();
    expect(toneFromAccent(null)).toBeNull();
  });

  it("maps paces to notification settings", () => {
    expect(paceSettings("people").notif.docks).toBe(false);
    expect(paceSettings("quiet").quietHours).toEqual({ enabled: true, from: "22:00", to: "08:00" });
    expect(paceSettings("everything").quietHours.enabled).toBe(false);
  });

  it("resumes saved progress and drops junk", () => {
    saveProgress("u1", { step: "pace", goals: ["team", "code"], pace: "quiet", done: false });
    expect(loadProgress("u1")).toEqual({ step: "pace", goals: ["team", "code"], pace: "quiet", done: false });
    localStorage.setItem("mercury.onboarding.u2", JSON.stringify({ step: "nope", goals: ["x", "friends"], pace: "loud" }));
    expect(loadProgress("u2")).toEqual({ step: "hello", goals: ["friends"], pace: null, done: false });
    localStorage.setItem("mercury.onboarding.u3", "{not json");
    expect(loadProgress("u3").step).toBe("hello");
  });

  it("orders suggestions by goal", () => {
    expect(nextSteps(["code"]).map((s) => s.id)).toEqual(["plugins"]);
    expect(nextSteps(["team"]).map((s) => s.id)).toEqual(["create", "join"]);
    expect(nextSteps([]).map((s) => s.id)).toEqual(["compose", "join"]);
    expect(nextSteps(["friends", "team", "community", "code"])).toHaveLength(4);
  });
});
