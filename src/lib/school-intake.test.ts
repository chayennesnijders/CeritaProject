import { describe, expect, it } from "vitest";
import {
  INTAKE_ORG_TYPES,
  INTAKE_QUESTIONS,
  intakeAdvice,
  intakeDone,
  intakeProblem,
  intakeReply,
  intakeSummary,
  type IntakeContact,
} from "./school-intake";

const contact: IntakeContact = {
  organisation: "Het Lyceum",
  org_type: "vo",
  city: "Utrecht",
  contact_name: "Anna de Vries",
  email: "a.devries@lyceum.nl",
  phone: "",
  preferred: "mail",
  privacy: true,
};

describe("school intake", () => {
  it("only offers organisation types for CeritaProject", () => {
    expect(INTAKE_ORG_TYPES.map((t) => t.id)).toContain("vo");
    expect(INTAKE_ORG_TYPES.map((t) => t.id)).not.toContain("mkb");
  });
  it("is done when every question has an answer (multi needs at least one)", () => {
    const a = { jongeren: "m", doel: ["stress"], inzet: "beide", wie: "team", start: "nu" };
    expect(intakeDone(a)).toBe(true);
    expect(intakeDone({ ...a, doel: [] })).toBe(false);
    expect(intakeSummary(a)[1]!.answer).toContain("Stress en druk");
    expect(intakeSummary(null).every((s) => s.answer === "–")).toBe(true);
    expect(INTAKE_QUESTIONS.length).toBe(5);
  });
  it("advises a package by size and who works with it, never a price", () => {
    expect(intakeAdvice({ jongeren: "s", wie: "een", inzet: "lessen" }).id).toBe("start");
    expect(intakeAdvice({ jongeren: "m", wie: "een", inzet: "lessen" }).id).toBe("school");
    expect(intakeAdvice({ jongeren: "s", wie: "alle", inzet: "beide" }).id).toBe("breed");
    expect(intakeAdvice({ jongeren: "xl", wie: "een", inzet: "app" }).id).toBe("breed");
    const lessonsOnly = intakeAdvice({ jongeren: "s", wie: "een", inzet: "lessen" });
    expect(lessonsOnly.includes.join(" ")).toContain("Lessen en groepsactiviteiten");
    expect(intakeAdvice({ jongeren: "m", wie: "solo", inzet: "beide" }).id).toBe("solo");
    expect(lessonsOnly.includes.join(" ")).not.toContain("app voor jongeren");
    for (const a of [lessonsOnly, intakeAdvice({ jongeren: "xl", wie: "alle", inzet: "beide" })])
      expect(`${a.title} ${a.text} ${a.includes.join(" ")}`).not.toMatch(/€|\d+ ?euro/i);
  });
  it("checks the contact details, with a phone number for WhatsApp or a call", () => {
    expect(intakeProblem(contact)).toBeNull();
    expect(intakeProblem({ ...contact, preferred: "whatsapp" })).toMatch(/telefoonnummer/);
    expect(intakeProblem({ ...contact, preferred: "bellen", phone: "06 12345678" })).toBeNull();
    expect(intakeProblem({ ...contact, org_type: "mkb" })).toMatch(/Kies/);
    expect(intakeProblem({ ...contact, privacy: false })).toMatch(/privacy/);
  });
  it("writes a friendly reply, with the school code when there is one", () => {
    const r = intakeReply(
      { contact_name: "Anna de Vries", organisation: "Het Lyceum" },
      "KX7P-2M9Q",
    );
    expect(r.startsWith("Beste Anna,")).toBe(true);
    expect(r).toContain("KX7P-2M9Q");
    expect(r).toContain("rol=leraar");
    expect(intakeReply({ contact_name: "Anna", organisation: "X" })).not.toContain("schoolcode");
  });
});
