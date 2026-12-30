import { describe, expect, it } from "vitest";
import { freqGroup, freqTotals } from "./frequency";

describe("freqGroup", () => {
  it("puts a 28-day member in the right group", () => {
    expect(freqGroup(20, 28)).toBe("vast");
    expect(freqGroup(16, 28)).toBe("vast");
    expect(freqGroup(10, 28)).toBe("paar");
    expect(freqGroup(8, 28)).toBe("paar");
    expect(freqGroup(4, 28)).toBe("week");
    expect(freqGroup(2, 28)).toBe("twee");
    expect(freqGroup(3, 28)).toBe("twee");
    expect(freqGroup(1, 28)).toBe("maand");
    expect(freqGroup(0, 28)).toBe("weg");
  });
  it("scales shorter memberships to a week", () => {
    expect(freqGroup(9, 14)).toBe("vast");
    expect(freqGroup(2, 14)).toBe("week");
  });
  it("calls accounts under a week too new", () => {
    expect(freqGroup(4, 6)).toBe("nieuw");
    expect(freqGroup(5, 9)).toBe("paar");
    expect(freqGroup(8, 9)).toBe("vast");
  });
});

describe("freqTotals", () => {
  it("adds people per group and filters on kind", () => {
    const rows = [
      { soort: "jongere", dagen: 20, gemeten: 28, mensen: 3 },
      { soort: "jongere", dagen: 1, gemeten: 28, mensen: 2 },
      { soort: "coach", dagen: 20, gemeten: 28, mensen: 1 },
    ];
    expect(freqTotals(rows).vast).toBe(4);
    expect(freqTotals(rows, "jongere").vast).toBe(3);
    expect(freqTotals(rows, "jongere").maand).toBe(2);
  });
});
