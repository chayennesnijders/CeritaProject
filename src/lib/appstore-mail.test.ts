import { describe, expect, it } from "vitest";
import { appStoreSubject, forIphone } from "./appstore-mail";

describe("App Store mail", () => {
  it("goes to iPhone and 'weet ik niet', never Android", () => {
    expect(forIphone("apple")).toBe(true);
    expect(forIphone("beide")).toBe(true);
    expect(forIphone(null)).toBe(true);
    expect(forIphone("play")).toBe(false);
  });
  it("has a short subject per group without commas before en or of", () => {
    for (const k of ["jongere", "ouder"] as const) {
      expect(appStoreSubject(k)).toContain("App Store");
      expect(appStoreSubject(k)).not.toMatch(/, (en|of) /);
    }
  });
});
