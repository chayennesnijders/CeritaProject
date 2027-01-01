import { describe, expect, it } from "vitest";
import {
  HEARD_FROM,
  cleanHeardOther,
  heardNewsOutlets,
  heardCounts,
  heardProblem,
  isHeardFrom,
} from "./heard-from";

describe("heard from", () => {
  it("offers the seven choices", () => {
    expect(HEARD_FROM.map((h) => h.id)).toEqual([
      "tiktok",
      "instagram",
      "youtube",
      "snapchat",
      "facebook",
      "nieuws",
      "anders",
    ]);
    expect(isHeardFrom("facebook")).toBe(true);
    expect(isHeardFrom("twitter")).toBe(false);
  });
  it("counts per choice, biggest first and Anders last", () => {
    const r = heardCounts({ instagram: 2, tiktok: 5, anders: 9, onzin: 4 });
    expect(r.total).toBe(16);
    expect(r.rows[0]).toMatchObject({ id: "tiktok", count: 5 });
    expect(r.rows[1]).toMatchObject({ id: "instagram", count: 2 });
    expect(r.rows.at(-1)).toMatchObject({ id: "anders", count: 9 });
    expect(r.rows).toHaveLength(7);
  });
  it("asks where exactly when someone picks anders", () => {
    expect(heardProblem(null)).toMatch(/Kies/);
    expect(heardProblem("tiktok")).toBeNull();
    expect(heardProblem("anders", " ")).toMatch(/Vertel/);
    expect(heardProblem("anders", "Via school")).toBeNull();
    expect(heardProblem("nieuws", "")).toMatch(/krant/);
    expect(heardProblem("nieuws", "Feelgood Radio")).toBeNull();
    expect(cleanHeardOther("  via   mijn  mentor ")).toBe("via mijn mentor");
    expect(cleanHeardOther("x".repeat(100))).toHaveLength(60);
  });
  it("offers every outlet that wrote about us once", () => {
    expect(heardNewsOutlets([{ outlet: "A" }, { outlet: "B" }, { outlet: "A" }])).toEqual([
      "A",
      "B",
    ]);
    expect(heardNewsOutlets()).toContain("Feelgood Radio");
  });
});
