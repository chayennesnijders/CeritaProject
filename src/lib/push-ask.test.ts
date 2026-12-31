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
    expect(pushSnoozed(String(now - 6 * 86_400_000), now)).toBe(true);
    expect(pushSnoozed(String(now - 8 * 86_400_000), now)).toBe(false);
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

describe("asking again", () => {
  it("never asks after 'Nee', at most twice and not within a week of 'Later'", async () => {
    const { mayAskPush } = await import("./push-ask");
    const now = Date.parse("2027-01-10T12:00:00Z");
    expect(mayAskPush({ no: null, asked: null, laterAt: null, now })).toBe(true);
    expect(mayAskPush({ no: "1", asked: null, laterAt: null, now })).toBe(false);
    expect(mayAskPush({ no: null, asked: "1", laterAt: null, now })).toBe(true);
    expect(mayAskPush({ no: null, asked: "2", laterAt: null, now })).toBe(false);
    expect(mayAskPush({ no: null, asked: "1", laterAt: String(now - 3 * 86_400_000), now })).toBe(
      false,
    );
    expect(mayAskPush({ no: null, asked: "1", laterAt: String(now - 8 * 86_400_000), now })).toBe(
      true,
    );
  });

  it("explains what notifications bring and that groups stay quiet", async () => {
    const { PUSH_ASK_TEXT, PUSH_YOU_DONT_GET } = await import("./push-ask");
    expect(Object.keys(PUSH_ASK_TEXT).sort()).toEqual(["chat", "groep", "lid"]);
    expect(PUSH_YOU_DONT_GET.join(" ")).toContain("stille uren");
  });
});
