import { describe, expect, it } from "vitest";
import { trialCounts, trialMailto, trialStatus } from "./trials";

describe("trial lessons in Beheer", () => {
  it("counts sign-ups, downloads, open ones and customers", () => {
    expect(
      trialCounts([
        { status: "nieuw", downloads: 2 },
        { status: "nieuw", downloads: 0 },
        { status: "klant", downloads: 3 },
      ]),
    ).toEqual({ total: 3, downloaded: 2, open: 2, customers: 1 });
  });
  it("knows every status, and falls back to new", () => {
    expect(trialStatus("benaderd").label).toBe("Benaderd");
    expect(trialStatus("iets").label).toBe("Nieuw");
  });
  it("writes a friendly mail with the first name and no price", () => {
    const m = decodeURIComponent(trialMailto({ email: "anna@school.nl", name: "Anna de Vries" }));
    expect(m.startsWith("mailto:anna@school.nl?")).toBe(true);
    expect(m).toContain("Hoi Anna,");
    expect(m).not.toMatch(/€|euro/i);
    expect(decodeURIComponent(trialMailto({ email: "a@b.nl", name: null }))).toContain("Hallo,");
  });
});
