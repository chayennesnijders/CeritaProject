import { describe, expect, it } from "vitest";
import { THEME_DAYS, themeHeading } from "./theme-days";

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
