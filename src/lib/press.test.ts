import { describe, expect, it } from "vitest";
import { PRESS, pressDate, pressNewestFirst } from "./press";

describe("press", () => {
  it("sorts newest first", () => {
    const a = { outlet: "A", title: "a", date: "2026-01-01", url: "https://a.nl", summary: "" };
    const b = { ...a, title: "b", date: "2026-12-30" };
    expect(pressNewestFirst([a, b]).map((x) => x.title)).toEqual(["b", "a"]);
  });
  it("writes the date in Dutch", () => {
    expect(pressDate("2026-12-30")).toBe("30 december 2026");
  });
  it("only links to real https pages with a valid date", () => {
    for (const m of PRESS) {
      expect(m.url).toMatch(/^https:\/\//);
      expect(m.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(m.summary.length).toBeGreaterThan(20);
    }
  });
});
