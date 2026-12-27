import { describe, expect, it } from "vitest";
import {
  comparison,
  daysSince,
  figureList,
  houseCount,
  perFigure,
  total,
  villageFigures,
} from "./village";

describe("Ceritadorp", () => {
  it("draws one figure per resident and marks today's new ones", () => {
    const list = figureList({ jongere: 3, ouder: 1 }, { jongere: 1 });
    expect(list).toHaveLength(4);
    expect(list.filter((f) => f.isNew)).toEqual([{ kind: "jongere", isNew: true }]);
    expect(total({ jongere: 3, ouder: 1 })).toBe(4);
  });
  it("lets one figure stand for several people in a very big village", () => {
    expect(perFigure(250)).toBe(1);
    expect(perFigure(251)).toBe(2);
    expect(figureList({ jongere: 5000 }, {}).length).toBeLessThanOrEqual(250);
  });
  it("moves live residents from home to the square", () => {
    const f = villageFigures({ jongere: 4, coach: 1 }, { jongere: 1 }, { jongere: 2, coach: 1 });
    expect(f).toHaveLength(5);
    expect(f.filter((x) => x.live).map((x) => x.kind)).toEqual(["jongere", "jongere", "coach"]);
    expect(f.filter((x) => !x.live && x.isNew)).toHaveLength(1);
  });
  it("grows houses with the village", () => {
    expect(houseCount(0)).toBe(3);
    expect(houseCount(40)).toBe(10);
    expect(houseCount(10000)).toBe(40);
  });
  it("compares the number with real life", () => {
    expect(comparison(30)).toEqual({
      reached: "een volle schoolklas",
      next: { text: "een schoolbus vol", n: 50 },
    });
    expect(comparison(3).reached).toBeNull();
    expect(comparison(100000).next).toBeNull();
  });
  it("counts days since the first resident", () => {
    expect(daysSince("2026-12-01", new Date("2026-12-27T12:00:00Z"))).toBe(27);
    expect(daysSince(null, new Date())).toBe(0);
  });
});
