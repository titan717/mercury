import { beforeEach, describe, expect, it } from "vitest";
import type { AuthResult, User } from "@shared";
import { mockRequest } from "../api/mock/router";
import { DEMO_PASSWORD, resetMockDB } from "../api/mock/db";
import { onboardingOf, resumeStep, setupLeft, EMPTY_ONBOARDING } from "./onboarding";

describe("onboarding", () => {
  beforeEach(() => resetMockDB());

  it("resumes at the saved step, else the first open one", () => {
    expect(resumeStep(EMPTY_ONBOARDING)).toBe("name");
    expect(resumeStep({ ...EMPTY_ONBOARDING, step: "dock" })).toBe("dock");
    expect(resumeStep({ ...EMPTY_ONBOARDING, done: ["name"], skipped: ["find"] })).toBe("dock");
    expect(resumeStep({ ...EMPTY_ONBOARDING, step: "done", done: ["name"] })).toBe("find");
    expect(setupLeft({ ...EMPTY_ONBOARDING, done: ["name"], skipped: ["keys"] })).toBe(2);
    expect(onboardingOf(null)).toEqual(EMPTY_ONBOARDING);
  });

  it("the mock merges PATCH /v1/me onboarding like the server: scalars replace, arrays replace", async () => {
    const auth = (await mockRequest("POST", "/v1/auth/login", {
      body: { identifier: "ava", password: DEMO_PASSWORD },
    })) as AuthResult;
    expect(auth.user.username).toBe("ava");
    let u = (await mockRequest("PATCH", "/v1/me", { body: { onboarding: { step: "find", done: ["name"] } } })) as User;
    expect(u.onboarding).toMatchObject({ step: "find", done: ["name"], skipped: [], completed_at: null });
    u = (await mockRequest("PATCH", "/v1/me", { body: { onboarding: { hints_seen: ["chats.keys"] } } })) as User;
    expect(u.onboarding).toMatchObject({ step: "find", done: ["name"], hints_seen: ["chats.keys"] });
    u = (await mockRequest("PATCH", "/v1/me", { body: { onboarding: { done: [] } } })) as User;
    expect(u.onboarding?.done).toEqual([]);
  });
});
