import { describe, expect, it } from "vitest";
import { marketOf, orgTypesForMarket } from "./partner";
import { AUDIENCES, FREE_TRIAL_COUNT, PLAYBOOK, SALES_BRAND, audienceById, campaignNumbers, salesMessage, audienceFaq, audiencePackages, intakeHref, salesLinkFor } from "./sales-page";

describe("the central sales page", () => {
  it("has one entrance per audience", () => {
    expect(AUDIENCES.map((a) => a.id)).toEqual(["scholen", "jongerenwerk", "professionals", "jeugdzorg"]);
    expect(AUDIENCES.map((a) => a.focus)).toEqual([
      "Mentorlessen en burgerschap",
      "Workshops en groepsactiviteiten",
      "Coaches en psychologen",
      "Begeleiding en ontwikkeling",
    ]);
    expect(audienceById("professionals")?.market).toBe("welzijn");
    expect(audienceById("iets")).toBeNull();
  });
  it("shows the small package to professionals and not to big organisations", () => {
    const ids = (id: string) => audiencePackages(audienceById(id)!).map((p) => p.id);
    expect(ids("professionals")).toEqual(["solo", "start"]);
    expect(ids("jongerenwerk")).not.toContain("solo");
    expect(ids("jeugdzorg")).not.toContain("solo");
    expect(ids("scholen")).not.toContain("solo");
  });
  it("tells primary schools they only get the lessons", () => {
    expect(audienceById("scholen")?.note).toMatch(/13 jaar/);
  });
  it("carries the klantenzoeker's code to the intake, never an account id", () => {
    expect(intakeHref("sara 7k2p")).toBe("/intake?code=SARA-7K2P");
    expect(intakeHref(null)).toBe("/intake");
    expect(salesLinkFor("SARA-7K2P", "scholen")).toBe(
      "https://ceritaproject.nl/voor-organisaties?voor=scholen&code=SARA-7K2P",
    );
    expect(salesLinkFor(null)).toBe("https://ceritaproject.nl/voor-organisaties");
  });
  it("sells the lesson material on its own, with the app as an extra", () => {
    for (const a of AUDIENCES) expect(a.gets.at(-1)?.title).toMatch(/Optioneel/);
    expect(SALES_BRAND.name).toBe("CeritaStudio Lessen");
    expect(AUDIENCES[0]!.steps[0]![1]).toContain(`${FREE_TRIAL_COUNT} gratis proeflessen`);
  });
  it("never shows a price", () => {
    for (const a of AUDIENCES) {
      const all = [a.title, a.text, ...a.gets.map((g) => g.text), ...audienceFaq(a).map((f) => f.a)].join(" ");
      expect(all).not.toMatch(/€|\d+ ?euro/i);
    }
  });
  it("puts every lesson-package customer in one of the two markets", () => {
    expect(marketOf("praktijk")).toBe("welzijn");
    expect(marketOf("pro")).toBe("onderwijs");
    expect(marketOf("mkb")).toBeNull();
    expect(orgTypesForMarket("onderwijs").map((t) => t.id)).toEqual(["po", "vo", "mbo", "pro", "so", "hbo"]);
  });
});

describe("the sales campaign", () => {
  it("has a ready message for every audience, with the link and no price", () => {
    for (const a of AUDIENCES) {
      const m = salesMessage(a.id, "Sara", "https://x.nl/?code=SARA-7K2P");
      expect(m.startsWith("Goedemiddag,")).toBe(true);
      expect(m).toContain("Meer informatie: https://x.nl/?code=SARA-7K2P");
      expect(m).toContain("CeritaStudio");
      expect(m.endsWith("Sara")).toBe(true);
      expect(m).not.toMatch(/€|euro/i);
    }
  });
  it("has seven playbook steps", () => {
    expect(PLAYBOOK).toHaveLength(7);
  });
  it("counts the campaign numbers from partners, assignments and leads", () => {
    const n = campaignNumbers({
      partners: [{ active: true }, { active: false }],
      leads: [
        { status: "nieuw", brand: "project" },
        { status: "afspraak", brand: "project" },
        { status: "licentie", brand: "project" },
        { status: "licentie", brand: "studio" },
      ],
      assignments: [{ status: "open" }, { status: "toegewezen" }, { status: "gesloten" }],
      accepted: 2,
    });
    expect(n).toEqual({ partners: 1, opdrachten: 3, aangenomen: 2, demo: 2, klanten: 1 });
  });
});
