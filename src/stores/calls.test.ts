import { describe, expect, it } from "vitest";
import { CALLS_NOT_SET_UP, failureMessage } from "./calls";

const res = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("voice service failures", () => {
  it("503 or livekit_not_configured -> calls aren't set up", async () => {
    expect(await failureMessage(res(503))).toBe(CALLS_NOT_SET_UP);
    expect(await failureMessage(res(500, { error: "livekit_not_configured" }))).toBe(CALLS_NOT_SET_UP);
  });
  it("maps auth and membership errors", async () => {
    expect(await failureMessage(res(401))).toMatch(/sign in again/i);
    expect(await failureMessage(res(403))).toMatch(/not a member/);
    expect(await failureMessage(res(400, { message: "Bad kind" }))).toBe("Bad kind");
  });
});

describe("failure messages wording", () => {
  it("never uses em dashes and always says what to do next for 502", async () => {
    const r = (status: number) => new Response("{}", { status });
    for (const s of [401, 403, 502, 503]) expect(await failureMessage(r(s))).not.toMatch(/—/);
    expect(await failureMessage(r(502))).toMatch(/Try again/);
  });
});
