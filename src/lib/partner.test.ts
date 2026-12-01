import { describe, expect, it } from "vitest";
import {
  amountLabel,
  applicationProblem,
  commissionLines,
  earnings,
  leadProblem,
  leadStatus,
  partnerMayOpen,
  type LeadInput,
} from "./partner";

const lead: LeadInput = {
  organisation: "Het Lyceum",
  org_type: "vo",
  city: "Utrecht",
  contact_name: "Mevrouw Jansen",
  contact_role: "Zorgcoördinator",
  contact_email: "jansen@lyceum.nl",
  contact_phone: "",
  appointment_at: "",
  notes: "",
  consent: true,
};

describe("klantenzoekers", () => {
  it("only opens their own pages, never the young people's", () => {
    expect(partnerMayOpen("/klantenzoeken")).toBe(true);
    expect(partnerMayOpen("/profiel")).toBe(true);
    expect(partnerMayOpen("/community")).toBe(false);
    expect(partnerMayOpen("/berichten/1")).toBe(false);
    expect(partnerMayOpen("/buddy")).toBe(false);
  });
  it("says 'volgt binnenkort' until an amount is set", () => {
    expect(amountLabel(null)).toBe("volgt binnenkort");
    expect(amountLabel(25)).toMatch(/25,00/);
    expect(
      commissionLines({ per_appointment: null, per_licence: null, licence_percent: null }).map(
        (l) => l.value,
      ),
    ).toEqual(["volgt binnenkort", "volgt binnenkort"]);
    expect(
      commissionLines({ per_appointment: 20, per_licence: null, licence_percent: 10 })[1]!.value,
    ).toBe("10% van het eerste licentiejaar");
  });
  it("adds up earned, paid and open money", () => {
    const e = earnings([
      { earned: 20, paid_at: "2026-12-01", status: "gesprek_gehad" },
      { earned: 30.5, paid_at: null, status: "licentie" },
      { earned: null, paid_at: null, status: "nieuw" },
    ]);
    expect(e).toEqual({
      earned: 50.5,
      paid: 20,
      open: 30.5,
      counts: { gesprek_gehad: 1, licentie: 1, nieuw: 1 },
    });
  });
  it("checks a lead before it is passed on", () => {
    expect(leadProblem(lead)).toBeNull();
    expect(leadProblem({ ...lead, consent: false })).toMatch(/weet dat/);
    expect(leadProblem({ ...lead, contact_email: "", contact_phone: "" })).toMatch(
      /e-mailadres of telefoonnummer/,
    );
    expect(leadProblem({ ...lead, contact_email: "geen-mail" })).toMatch(/klopt niet/);
    expect(leadProblem({ ...lead, org_type: "particulier" })).toMatch(/Kies/);
  });
  it("only accepts sign-ups from adults who read the privacy statement", () => {
    const a = {
      name: "Sanne",
      email: "sanne@x.nl",
      motivation: "Ik wil graag vanuit huis helpen",
      adult: true,
      privacy: true,
    };
    expect(applicationProblem(a)).toBeNull();
    expect(applicationProblem({ ...a, adult: false })).toMatch(/18 jaar/);
    expect(applicationProblem({ ...a, privacy: false })).toMatch(/privacy/);
    expect(applicationProblem({ ...a, email: "x" })).toMatch(/e-mailadres/);
  });
  it("knows every status", () => {
    expect(leadStatus("licentie").label).toBe("Licentie afgesloten");
    expect(leadStatus("onbekend").label).toBe("Doorgegeven");
  });
});
