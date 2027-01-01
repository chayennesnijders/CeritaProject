import { describe, expect, it } from "vitest";
import { reportActionSchema } from "./report-actions";
const reportId = "11111111-1111-4111-8111-111111111111";
describe("meldingen afhandelen", () => {
  it("een antwoord vereist tekst", () => {
    expect(reportActionSchema.safeParse({ reportId, action: "answer", response: "  " }).success).toBe(false);
    expect(reportActionSchema.parse({ reportId, action: "answer", response: " We kijken ernaar. " }).response).toBe("We kijken ernaar.");
  });
  it("afkeuren kan zonder persoonlijk antwoord", () => {
    expect(reportActionSchema.safeParse({ reportId, action: "reject", response: "" }).success).toBe(true);
  });
});import { describe as describeSender, expect as expectSender, it as itSender } from "vitest";
import { senderTemplate } from "./report-actions";

describeSender("senderTemplate", () => {
  itSender("explains contact outside the app clearly", () => {
    expectSender(senderTemplate("Vraagt om mijn nummer, foto's of afspreken")).toContain("contact buiten de app");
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
    expect(reportGroupName("Lid gemeld in groep Faalangst: Remco · Reden: te oud")).toBe("Faalangst");
    expect(reportGroupName("Pesten — dit is pesten")).toBeNull();
    expect(reportGroupName(null)).toBeNull();
  });
});
