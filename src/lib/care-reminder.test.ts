import { describe, expect, it } from "vitest";
import { CARE_REMINDER, CARE_REMINDER_LINES, showCareReminder } from "./care-reminder";

describe("care reminder", () => {
  it("says plainly that CeritaProject is no crisis service", () => {
    expect(CARE_REMINDER.points.join(" ")).toMatch(/geen crisisdienst/);
    expect(CARE_REMINDER.points.join(" ")).toMatch(/zelfbeschadiging/);
  });
  it("always shows 113, the Kindertelefoon and 112", () => {
    expect(CARE_REMINDER_LINES.map((l) => l.phone)).toEqual(["0800-0113", "0800-0432", "112"]);
  });
  it("shows once, only on Home", () => {
    expect(showCareReminder(null, "/home")).toBe(true);
    expect(showCareReminder("1", "/home")).toBe(false);
    expect(showCareReminder(null, "/berichten/abc")).toBe(false);
  });
});
