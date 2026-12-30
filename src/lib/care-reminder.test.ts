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

import { CARE_REMINDER_PUSH, careReminderTargets } from "./care-reminder";
describe("care reminder push", () => {
  const p = (id: string, x: Partial<Parameters<typeof careReminderTargets>[0][number]> = {}) => ({
    id,
    birthdate: "2010-01-01",
    is_parent: false,
    is_teacher: false,
    is_partner: false,
    studio_role: null,
    ...x,
  });
  it("goes to young people and coaches only", () => {
    const people = [
      p("jong"),
      p("ouder", { birthdate: null, is_parent: true }),
      p("leraar", { birthdate: null, is_teacher: true }),
      p("studio", { studio_role: "org" }),
      p("coach", { birthdate: null }),
    ];
    expect(careReminderTargets(people, new Set(["coach"]))).toEqual(["jong", "coach"]);
  });
  it("puts nothing heavy on the lock screen", () => {
    const text = CARE_REMINDER_PUSH.title + CARE_REMINDER_PUSH.body;
    expect(text).not.toMatch(/zelfbeschadiging|wapen|crisis|zelfmoord/i);
  });
});
