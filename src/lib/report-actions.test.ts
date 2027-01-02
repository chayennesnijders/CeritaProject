import { describe, expect, it } from "vitest";
import { reportActionSchema, SEXUAL_REASON, urgentReport } from "./report-actions";
const reportId = "11111111-1111-4111-8111-111111111111";
describe("meldingen afhandelen", () => {
  it("een antwoord vereist tekst", () => {
    expect(
      reportActionSchema.safeParse({ reportId, action: "answer", response: "  " }).success,
    ).toBe(false);
    expect(
      reportActionSchema.parse({ reportId, action: "answer", response: " We kijken ernaar. " })
        .response,
    ).toBe("We kijken ernaar.");
  });
  it("afkeuren kan zonder persoonlijk antwoord", () => {
    expect(reportActionSchema.safeParse({ reportId, action: "reject", response: "" }).success).toBe(
      true,
    );
  });
});
import { describe as describeSender, expect as expectSender, it as itSender } from "vitest";
import { senderTemplate } from "./report-actions";

describeSender("senderTemplate", () => {
  itSender("explains contact outside the app clearly", () => {
    expectSender(senderTemplate("Vraagt om mijn nummer, foto's of afspreken")).toContain(
      "contact buiten de app",
    );
  });
  itSender("never names the reporter and always signs as the team", () => {
    const t = senderTemplate("iets anders");
    expectSender(t).toContain("het CeritaProject-team");
    expectSender(t).not.toMatch(/Cailyne|melder/);
  });
});

describe("report group name", () => {
  it("finds the group of a report about a person in a group", async () => {
    const { reportGroupName } = await import("./report-actions");
    expect(reportGroupName("Lid gemeld in groep Faalangst: Remco · Reden: te oud")).toBe(
      "Faalangst",
    );
    expect(reportGroupName("Pesten — dit is pesten")).toBeNull();
    expect(reportGroupName(null)).toBeNull();
  });
});

describe("moderation summary", () => {
  it("counts per person and flags repeated trouble", async () => {
    const { moderationSummary } = await import("./report-actions");
    expect(moderationSummary({ reports: 1, warnings: 0, timeouts: 0 })).toEqual({
      text: "1 melding",
      serious: false,
    });
    expect(moderationSummary({ reports: 3, warnings: 1, timeouts: 1 })).toEqual({
      text: "3 meldingen · 1 waarschuwing · 1 time-out",
      serious: true,
    });
    expect(moderationSummary({ reports: 0, warnings: 0, timeouts: 0 })?.text).toBe(
      "Nog niet eerder gemeld",
    );
    expect(moderationSummary(null)).toBeNull();
  });
});

describe("urgentReport", () => {
  it("puts sexual messages, possible adults and contact requests first", () => {
    expect(urgentReport(`${SEXUAL_REASON} — stuurde foto's via snap`)?.label).toContain("Seksueel");
    expect(urgentReport("Ik denk dat dit geen leeftijdsgenoot is")?.label).toContain(
      "leeftijdsgenoot",
    );
    expect(urgentReport("Vraagt om mijn nummer, foto's of afspreken")).not.toBeNull();
  });
  it("leaves other reports in order", () => {
    expect(urgentReport("Gemeen of kwetsend — doet raar")).toBeNull();
    expect(urgentReport(null)).toBeNull();
  });
});
