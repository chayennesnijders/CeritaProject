import { describe, expect, it } from "vitest";
import { fitsAssignment, needsPhone, preferredFromWays, prefsProblem, type Prefs } from "./assignments";

const prefs: Prefs = { ways: ["telefoon", "bezoek"], reach: "regio", province: "Zuid-Holland", capacity: 2, brands: ["project"] };
const job = { brand: "project", contact_ways: ["telefoon"], province: "Zuid-Holland" };

describe("opdrachten", () => {
  it("checks the preferences", () => {
    expect(prefsProblem(prefs)).toBeNull();
    expect(prefsProblem({ ...prefs, ways: [] })).toMatch(/manier/);
    expect(prefsProblem({ ...prefs, province: null })).toMatch(/provincie/);
    expect(prefsProblem({ ...prefs, reach: "afstand", ways: ["bezoek"] })).toMatch(/afstand/);
    expect(prefsProblem({ ...prefs, reach: "nl", province: null })).toBeNull();
  });
  it("matches like the database: brand, contact way, region and room", () => {
    expect(fitsAssignment(job, prefs, 0)).toBe(true);
    expect(fitsAssignment(job, prefs, 2)).toBe(false);
    expect(fitsAssignment({ ...job, province: "Utrecht" }, prefs, 0)).toBe(false);
    expect(fitsAssignment({ ...job, province: "Utrecht" }, { ...prefs, reach: "nl" }, 0)).toBe(true);
    expect(fitsAssignment({ ...job, brand: "ander" }, prefs, 0)).toBe(false);
    expect(fitsAssignment({ ...job, contact_ways: ["bezoek"] }, { ...prefs, reach: "afstand" }, 0)).toBe(false);
    expect(fitsAssignment({ ...job, contact_ways: ["chat"] }, prefs, 0)).toBe(false);
  });
  it("knows when a phone number is needed and what the old single choice was", () => {
    expect(needsPhone(["email"])).toBe(false);
    expect(needsPhone(["email", "video"])).toBe(true);
    expect(preferredFromWays(["email"])).toBe("mail");
    expect(preferredFromWays(["chat"])).toBe("whatsapp");
    expect(preferredFromWays(["chat", "bezoek"])).toBe("bellen");
    expect(preferredFromWays([])).toBe("mail");
  });
});
