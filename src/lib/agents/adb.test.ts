import { describe, expect, it } from "vitest";
import { friendly } from "./adb";

describe("adb error copy", () => {
  it("explains a busy device in plain words", () => {
    class AdbDaemonWebUsbDeviceBusyError extends Error {}
    expect(friendly(new AdbDaemonWebUsbDeviceBusyError("x"))).toMatch(/adb kill-server/);
    expect(friendly(new Error("Unable to claim interface."))).toMatch(/adb kill-server/);
  });
  it("treats a closed picker calmly", () => {
    const e = new Error("No device selected.");
    e.name = "NotFoundError";
    expect(friendly(e)).toMatch(/Try again/);
  });
});
