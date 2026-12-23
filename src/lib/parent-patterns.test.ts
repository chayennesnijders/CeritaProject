import { describe, expect, it } from "vitest";
import { parentPatterns, topTags, type Observation } from "./parent-patterns";

const o = (
  day: string,
  moment: Observation["moment"],
  feel: Observation["feel"],
  tags: string[] = [],
): Observation => ({
  day,
  moment,
  feel,
  tags,
});

describe("parent patterns", () => {
  const today = "2026-12-23";
  it("invites to look at evenings that were heavy three times this week", () => {
    const p = parentPatterns(
      [
        o("2026-12-23", "avond", "zwaar"),
        o("2026-12-21", "avond", "zwaar"),
        o("2026-12-19", "avond", "zwaar"),
      ],
      [],
      today,
    );
    expect(p.map((x) => x.key)).toEqual(["zwaar-avond"]);
    expect(p[0]!.text).toContain("3 keer");
  });
  it("counts each day once and ignores older weeks", () => {
    const p = parentPatterns(
      [
        o("2026-12-23", "avond", "zwaar"),
        o("2026-12-23", "avond", "zwaar"),
        o("2026-12-10", "avond", "zwaar"),
      ],
      [],
      today,
    );
    expect(p).toEqual([]);
  });
  it("notices when the parent felt low on three days", () => {
    const p = parentPatterns(
      [],
      [
        { day: "2026-12-22", mood: "gestrest" },
        { day: "2026-12-20", mood: "verdrietig" },
        { day: "2026-12-18", mood: "gestrest" },
      ],
      today,
    );
    expect(p.map((x) => x.key)).toEqual(["ouder-zwaar"]);
  });
  it("shows no summary from only a few notes", () => {
    const rows = [
      o("2026-12-23", "avond", "zwaar", ["Moe"]),
      o("2026-12-22", "middag", "gewoon", ["Moe"]),
    ];
    expect(topTags(rows, today)).toEqual([]);
  });
  it("shows a description that came up at least three times in five or more notes", () => {
    const rows = [
      o("2026-12-23", "avond", "zwaar", ["Moe", "Boos"]),
      o("2026-12-22", "middag", "gewoon", ["Moe"]),
      o("2026-12-21", "avond", "gewoon", ["Moe", "Boos"]),
      o("2026-12-20", "ochtend", "fijn", []),
      o("2026-12-19", "avond", "fijn", ["Vrolijk"]),
    ];
    expect(topTags(rows, today)).toEqual([{ tag: "Moe", n: 3 }]);
  });
});
