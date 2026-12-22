import { describe, expect, it } from "vitest";
import { LAUNCH_BATCH, launchPhones, launchSubject, reminderSubject } from "./launch-mail";

describe("launch mail", () => {
  it("explains only the phone someone chose, both when they chose both", () => {
    expect(launchPhones("play")).toEqual({ android: true, iphone: false });
    expect(launchPhones("apple")).toEqual({ android: false, iphone: true });
    expect(launchPhones("beide")).toEqual({ android: true, iphone: true });
    expect(launchPhones(null)).toEqual({ android: true, iphone: true });
  });
  it("has its own subject for parents and stays within Resend's batch limit", () => {
    expect(launchSubject("ouder")).not.toContain("💗");
    expect(launchSubject("jongere")).toContain("De app is er");
    expect(LAUNCH_BATCH).toBeLessThanOrEqual(100);
  });

  it("gives the reminder its own subject, without emoji for parents", () => {
    expect(reminderSubject("jongere")).not.toBe(launchSubject("jongere"));
    expect(reminderSubject("ouder")).not.toContain("💗");
  });
});
