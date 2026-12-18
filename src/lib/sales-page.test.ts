import { describe, expect, it } from "vitest";
import { marketOf, orgTypesForMarket } from "./partner";
import { AUDIENCES, audienceById, audienceFaq, audiencePackages, intakeHref, salesLinkFor } from "./sales-page";

describe("the central sales page", () => {
  it("has one entrance per audience", () => {
    expect(AUDIENCES.map((a) => a.id)).toEqual(["scholen", "jongerenwerk", "professionals"]);
    expect(audienceById("professionals")?.market).toBe("welzijn");
    expect(audienceById("iets")).toBeNull();
  });
  it("shows the small package to professionals and not to big organisations", () => {
    const ids = (id: string) => audiencePackages(audienceById(id)!).map((p) => p.id);
    expect(ids("professionals")).toEqual(["solo", "start"]);
    expect(ids("jongerenwerk")).not.toContain("solo");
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
