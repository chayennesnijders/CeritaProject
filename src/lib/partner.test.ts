import { describe, expect, it } from "vitest";
import {
  intakeLinkFor,
  normalizeRefCode,
  pitchMessage,
  revenueTotal,
  amountLabel,
  applicationProblem,
  brandName,
  commissionLines,
  dealLabel,
  earnings,
  leadProblem,
  leadStatus,
  orgTypesFor,
  partnerMayOpen,
  waNumber,
  whatsappLinks,
  type LeadInput,
} from "./partner";

const lead: LeadInput = {
  brand: "project",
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
  it("shows commission per brand, 'volgt binnenkort' until it is set", () => {
    const empty = commissionLines(null);
    expect(empty.project.map((l) => l.value)).toEqual(Array(3).fill("volgt binnenkort"));
    expect(empty.studio.map((l) => l.value)).toEqual(Array(2).fill("volgt binnenkort"));
    const set = commissionLines({
      per_appointment: 20,
      project_monthly: "10% van de eerste 12 maanden",
      project_yearly: " ",
      studio_deal: "10% van de deal",
      studio_monthly: null,
    });
    expect(set.project[0]!.value).toMatch(/20,00/);
    expect(set.project[1]!.value).toBe("10% van de eerste 12 maanden");
    expect(set.project[2]!.value).toBe("volgt binnenkort");
    expect(set.studio[0]!.value).toBe("10% van de deal");
    expect(amountLabel(null)).toBe("volgt binnenkort");
  });
  it("adds up payout lines and counts leads", () => {
    const e = earnings(
      [
        { amount: 20, paid_at: "2026-12-01" },
        { amount: 12.5, paid_at: null },
        { amount: 12.5, paid_at: null },
      ],
      [{ status: "licentie" }, { status: "nieuw" }],
    );
    expect(e).toEqual({ earned: 45, paid: 20, open: 25, counts: { licentie: 1, nieuw: 1 } });
  });
  it("has its own kinds of customers per brand", () => {
    expect(orgTypesFor("project").map((t) => t.id)).toContain("vo");
    expect(orgTypesFor("studio").map((t) => t.id)).toContain("ondernemer");
    expect(orgTypesFor("studio").map((t) => t.id)).not.toContain("vo");
    expect(leadProblem(lead)).toBeNull();
    expect(leadProblem({ ...lead, brand: "studio", org_type: "mkb" })).toMatch(/lespakketten/);
    expect(leadProblem({ ...lead, brand: "iets" })).toMatch(/lespakketten/);
    expect(leadProblem({ ...lead, consent: false })).toMatch(/CeritaProject contact opneemt/);
    expect(leadProblem({ ...lead, contact_email: "", contact_phone: "" })).toMatch(
      /e-mailadres of telefoonnummer/,
    );
    expect(leadProblem({ ...lead, contact_email: "geen-mail" })).toMatch(/klopt niet/);
    expect(brandName("studio")).toBe("CeritaStudio");
    expect(dealLabel("jaar")).toBe("Licentie per jaar");
    expect(dealLabel(null)).toBeNull();
  });
  it("only accepts sign-ups from adults who chose a brand and read the privacy statement", () => {
    const a = {
      name: "Sanne",
      email: "sanne@x.nl",
      brands: ["project"],
      adult: true,
      privacy: true,
    };
    expect(applicationProblem(a)).toBeNull();
    expect(applicationProblem({ ...a, brands: [] })).toMatch(/verdienen/);
    expect(applicationProblem({ ...a, adult: false })).toMatch(/18 jaar/);
    expect(applicationProblem({ ...a, privacy: false })).toMatch(/privacy/);
    expect(applicationProblem({ ...a, email: "x" })).toMatch(/e-mailadres/);
  });
  it("makes WhatsApp links only from valid input", () => {
    expect(waNumber("06 12 34 56 78")).toBe("31612345678");
    expect(waNumber("+31 6 12345678")).toBe("31612345678");
    expect(
      whatsappLinks({
        whatsapp_group: "https://chat.whatsapp.com/AbC123",
        owner_whatsapp: "31612345678",
      }),
    ).toEqual({
      group: "https://chat.whatsapp.com/AbC123",
      owner: "https://wa.me/31612345678",
    });
    expect(
      whatsappLinks({ whatsapp_group: "https://evil.example/x", owner_whatsapp: "12" }),
    ).toEqual({ group: null, owner: null });
  });
  it("knows every status", () => {
    expect(leadStatus("licentie").label).toBe("Klant geworden");
    expect(leadStatus("onbekend").label).toBe("Doorgegeven");
  });
});

describe("lead generators for the lesson packages", () => {
  it("only pass on customers for the lesson packages", () => {
    const base = {
      brand: "studio",
      organisation: "Bakkerij",
      org_type: "mkb",
      city: "Delft",
      contact_name: "Ans",
      contact_role: "",
      contact_email: "ans@bakkerij.nl",
      contact_phone: "",
      appointment_at: "",
      notes: "",
      consent: true,
    };
    expect(leadProblem(base)).toMatch(/lespakketten/);
  });
  it("read a code however it is typed", () => {
    expect(normalizeRefCode("sara 7k2p")).toBe("SARA-7K2P");
    expect(normalizeRefCode("SARA-7K2P")).toBe("SARA-7K2P");
    expect(normalizeRefCode("SARA")).toBeNull();
    expect(normalizeRefCode(null)).toBeNull();
  });
  it("share a link with the code, or the old link without one", () => {
    expect(intakeLinkFor("SARA-7K2P", "u1")).toBe("https://ceritaproject.nl/intake?code=SARA-7K2P");
    expect(intakeLinkFor(null, "u1")).toBe("https://ceritaproject.nl/intake?via=u1");
  });
  it("count revenue only from customers with a licence", () => {
    expect(
      revenueTotal([
        { status: "licentie", revenue: 999 },
        { status: "licentie", revenue: 499.5 },
        { status: "gesprek_gehad", revenue: 300 },
        { status: "licentie", revenue: null },
      ]),
    ).toBe(1498.5);
  });
  it("write a pitch without prices, with the link", () => {
    const m = pitchMessage("Sara", "https://ceritaproject.nl/intake?code=SARA-7K2P");
    expect(m).toContain("intake?code=SARA-7K2P");
    expect(m).not.toMatch(/€|euro|prijs/i);
  });
});
