import { describe, expect, it } from "vitest";
import { performance, timeLeft, fitsAssignment, needsPhone, preferredFromWays, prefsProblem, type Prefs } from "./assignments";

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

describe("opdrachten: deadlines and numbers", () => {
  it("tells how much time is left", () => {
    const now = new Date("2026-12-18T12:00:00Z");
    expect(timeLeft("2026-12-18T17:30:00Z", now)).toBe("nog 5 uur");
    expect(timeLeft("2026-12-21T12:00:00Z", now)).toBe("nog 3 dagen");
    expect(timeLeft("2026-12-18T12:20:00Z", now)).toBe("nog een paar minuten");
    expect(timeLeft("2026-12-18T11:00:00Z", now)).toBe("verlopen");
  });
  it("counts what each klantenzoeker did with their invitations", () => {
    const invites = [
      { assignment_id: "a1", partner_id: "p1", status: "geaccepteerd" },
      { assignment_id: "a2", partner_id: "p1", status: "geaccepteerd" },
      { assignment_id: "a3", partner_id: "p1", status: "vervallen" },
      { assignment_id: "a4", partner_id: "p1", status: "teruggegeven" },
      { assignment_id: "a1", partner_id: "p2", status: "vervallen" },
    ];
    const assignments = [
      { id: "a1", partner_id: "p1", lead_id: "l1" },
      { id: "a2", partner_id: "p1", lead_id: "l2" },
    ];
    const leads = [
      { id: "l1", status: "licentie" },
      { id: "l2", status: "afspraak" },
    ];
    expect(performance("p1", invites, assignments, leads)).toEqual({
      invited: 4, accepted: 2, declined: 0, lapsed: 1, returned: 1, conversations: 2, customers: 1,
    });
    expect(performance("p2", invites, assignments, leads).lapsed).toBe(1);
  });
});
