import { describe, expect, it } from "vitest";
import {
  parseAmount,
  commissionFor,
  payoutState,
  salePercent,
  intakeLinkFor,
  normalizeRefCode,
  pitchMessage,
  revenueTotal,
  amountLabel,
  applicationProblem,
  brandName,
  commissionLines,
  paymentSplit,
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
  it("shows commission per role, 10% + 10% and 20% for both until changed", () => {
    const empty = commissionLines(null);
    expect(empty.project.map((l) => l.value.split(" ")[0])).toEqual(["10%", "10%", "20%", "volgt"]);
    const set = commissionLines({
      per_appointment: 20,
      lead_percent: 12.5,
      sales_percent: 15,
      project_monthly: null,
      project_yearly: null,
      studio_deal: null,
      studio_monthly: null,
    });
    expect(set.project[0]!.value).toBe("12,5% van wat de school betaalt");
    expect(set.project[1]!.value).toBe("15% van wat de school betaalt");
    expect(set.project[2]!.value).toBe("27,5% van wat de school betaalt");
    expect(set.project[3]!.value).toMatch(/20,00/);
    expect(amountLabel(null)).toBe("volgt binnenkort");
  });
  it("splits one payment over leadpartner and salespartner", () => {
    const a = "a", b = "b";
    expect(paymentSplit({ partner_id: a, sales_partner_id: b, lead_share: true })).toEqual([
      { role: "lead", partner: a, percent: 10 },
      { role: "sales", partner: b, percent: 10 },
    ]);
    expect(paymentSplit({ partner_id: a, sales_partner_id: a, lead_share: true })).toEqual([{ role: "beide", partner: a, percent: 20 }]);
    expect(paymentSplit({ partner_id: b, sales_partner_id: b, lead_share: false })).toEqual([{ role: "sales", partner: b, percent: 10 }]);
    expect(paymentSplit({ partner_id: a, sales_partner_id: null, lead_share: true })).toEqual([{ role: "lead", partner: a, percent: 10 }]);
  });
  it("works out the commission on what the school paid", () => {
    expect(salePercent("lead")).toBe(10);
    expect(salePercent("zelf")).toBe(20);
    expect(salePercent("lead", { lead_percent: 15, self_percent: null })).toBe(15);
    expect(commissionFor(1499, 10)).toBe(149.9);
    expect(commissionFor(1499, 20)).toBe(299.8);
    expect(commissionFor(99.95, 10)).toBe(10);
  });
  it("only counts a commission once the school paid, and never when it lapsed", () => {
    const e = earnings(
      [
        { amount: 20, paid_at: "2026-12-01", school_paid_at: "2026-11-20", cancelled_at: null },
        { amount: 12.5, paid_at: null, school_paid_at: "2026-12-02", cancelled_at: null },
        { amount: 30, paid_at: null, school_paid_at: null, cancelled_at: null },
        { amount: 50, paid_at: null, school_paid_at: "2026-12-02", cancelled_at: "2026-12-10" },
      ],
      [{ status: "licentie" }, { status: "nieuw" }],
    );
    expect(e).toEqual({
      earned: 32.5,
      paid: 20,
      open: 12.5,
      pending: 30,
      counts: { licentie: 1, nieuw: 1 },
    });
  });
  it("settles a commission that was paid out and then refunded", () => {
    const e = earnings([{ amount: 40, paid_at: "2026-12-01", school_paid_at: "2026-11-01", cancelled_at: "2026-12-05" }]);
    expect(e.open).toBe(-40);
  });
  it("reads amounts however they are typed", () => {
    expect(parseAmount("1.499,50")).toBe(1499.5);
    expect(parseAmount("1499,50")).toBe(1499.5);
    expect(parseAmount("1499.50")).toBe(1499.5);
    expect(parseAmount("€ 1.499")).toBe(1499);
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });
  it("tells where a commission line stands", () => {
    expect(payoutState({ amount: 1, paid_at: null, school_paid_at: null })).toBe("wacht");
    expect(payoutState({ amount: 1, paid_at: null, school_paid_at: "x" })).toBe("definitief");
    expect(payoutState({ amount: 1, paid_at: "y", school_paid_at: "x" })).toBe("uitbetaald");
    expect(payoutState({ amount: 1, paid_at: "y", school_paid_at: "x", cancelled_at: "z" })).toBe("vervallen");
  });
  it("has its own kinds of customers per brand", () => {
    expect(orgTypesFor("project").map((t) => t.id)).toContain("vo");
    expect(orgTypesFor("studio").map((t) => t.id)).toContain("ondernemer");
    expect(orgTypesFor("studio").map((t) => t.id)).not.toContain("vo");
    expect(leadProblem(lead)).toBeNull();
    expect(leadProblem({ ...lead, brand: "studio", org_type: "mkb" })).toMatch(/lespakketten/);
    expect(leadProblem({ ...lead, brand: "iets" })).toMatch(/lespakketten/);
    expect(leadProblem({ ...lead, consent: false })).toMatch(/CeritaStudio contact opneemt/);
    expect(leadProblem({ ...lead, contact_email: "", contact_phone: "" })).toMatch(
      /e-mailadres of telefoonnummer/,
    );
    expect(leadProblem({ ...lead, contact_email: "geen-mail" })).toMatch(/klopt niet/);
    expect(brandName("project")).toBe("CeritaStudio Lessen");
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
