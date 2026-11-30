import { describe, expect, it } from "vitest";
import { THEME_ABOUT, THEME_DAYS, themeHeading } from "./theme-days";

describe("themeHeading", () => {
  const orange = THEME_DAYS.find((t) => t.title === "Orange the World")!;
  it("says until when a period runs, and 'Vandaag' on its last day", () => {
    expect(themeHeading(orange, "2026-11-30")).toBe("Orange the World · t/m 10 december");
    expect(themeHeading(orange, "2026-12-10")).toBe("Vandaag: Orange the World");
  });
  it("says 'Vandaag' on a single day", () => {
    const sint = THEME_DAYS.find((t) => t.title === "Sinterklaas")!;
    expect(themeHeading(sint, "2026-12-05")).toBe("Vandaag: Sinterklaas");
  });
});

describe("THEME_ABOUT", () => {
  it("explains every theme day, and nothing else", () => {
    for (const t of THEME_DAYS) expect(THEME_ABOUT[t.title], t.title).toBeTruthy();
    expect(Object.keys(THEME_ABOUT).sort()).toEqual(
      [...new Set(THEME_DAYS.map((t) => t.title))].sort(),
    );
  });
});
