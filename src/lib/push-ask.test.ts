import { describe, expect, it } from "vitest";
import { coverageTotals, percent, pushAskMode, pushSnoozed } from "./push-ask";

describe("push ask", () => {
  it("shows the home-screen steps only on an iPhone in the browser", () => {
    expect(pushAskMode("iphone-browser")).toBe("homescreen");
    for (const k of ["iphone-app", "iphone-beginscherm", "android-browser", "computer"] as const)
      expect(pushAskMode(k)).toBe("button");
  });
  it("waits 3 days after Later", () => {
    const now = Date.now();
    expect(pushSnoozed(null, now)).toBe(false);
    expect(pushSnoozed(String(now - 2 * 86_400_000), now)).toBe(true);
    expect(pushSnoozed(String(now - 4 * 86_400_000), now)).toBe(false);
  });
  it("counts coverage", () => {
    const t = coverageTotals([
      { platform: "iphone-browser", people: 10, with_push: 0 },
      { platform: "android-app", people: 10, with_push: 5 },
    ]);
    expect(t).toEqual({ people: 20, withPush: 5, rate: 25 });
    expect(percent(1, 0)).toBe(0);
  });
});
