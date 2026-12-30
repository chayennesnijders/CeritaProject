import { describe, expect, it } from "vitest";
import { testPushSummary } from "./test-push";

describe("testPushSummary", () => {
  it("says when nothing is set up or no device is known", () => {
    expect(testPushSummary({ devices: [], quiet: false, setUp: false })).toMatch(/server/);
    expect(testPushSummary({ devices: [], quiet: false, setUp: true })).toMatch(/geen apparaat/);
  });
  it("points to the phone settings when every device took it", () => {
    const s = testPushSummary({
      devices: [{ kind: "iphone", ok: true, reason: "" }],
      quiet: true,
      setUp: true,
    });
    expect(s).toMatch(/Verstuurd naar je apparaat/);
    expect(s).toMatch(/stille uren/);
  });
  it("names the reason of a failed device", () => {
    const s = testPushSummary({
      devices: [
        { kind: "iphone", ok: false, reason: "BadDeviceToken" },
        { kind: "web", ok: true, reason: "" },
      ],
      quiet: false,
      setUp: true,
    });
    expect(s).toMatch(/1 van de 2/);
    expect(s).toMatch(/iPhone: BadDeviceToken/);
  });
});
