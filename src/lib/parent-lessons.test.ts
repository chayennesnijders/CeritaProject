import { describe, expect, it } from "vitest";
import { GUIDES } from "./guides";
import { ALL_LESSONS, GUIDE_TRACK, lessonAgeTips, nextLesson, TRACKS } from "./parent-lessons";

describe("parent library", () => {
  it("has four themes whose lessons always have every part", () => {
    expect(TRACKS.map((t) => t.id)).toEqual(["emoties", "verbinding", "grenzen", "jij"]);
    for (const l of ALL_LESSONS) {
      expect(l.speelt.length, l.id).toBeGreaterThan(40);
      expect(l.achter.length, l.id).toBeGreaterThanOrEqual(2);
      expect(l.situatie.length, l.id).toBeGreaterThan(20);
      expect(l.proberen.length, l.id).toBeGreaterThanOrEqual(3);
      expect(l.reflectie.endsWith("?"), l.id).toBe(true);
      expect(l.opdracht.length, l.id).toBeGreaterThan(10);
      expect(Object.keys(l.perLeeftijd).sort(), l.id).toEqual(["groot", "klein", "tiener"]);
    }
  });
  it("keeps lesson ids unique and short enough for guide_progress", () => {
    const ids = ALL_LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(`les:${id}`.length).toBeLessThanOrEqual(60);
  });
  it("puts every practical guide under a theme", () => {
    for (const g of GUIDES) expect(TRACKS.map((t) => t.id), g.slug).toContain(GUIDE_TRACK[g.slug]);
  });
  it("shows the age tips for the chosen children only", () => {
    const l = ALL_LESSONS[0]!;
    expect(lessonAgeTips(l, ["13-15"]).map((t) => t.age)).toEqual(["tiener"]);
    expect(lessonAgeTips(l, ["0-3", "19+"]).map((t) => t.age)).toEqual(["klein", "groot"]);
    expect(lessonAgeTips(l, [])).toHaveLength(3);
  });
  it("continues in a started theme", () => {
    expect(nextLesson(new Set())?.lesson.id).toBe(TRACKS[0]!.lessons[0]!.id);
    const firstOfGrenzen = TRACKS[2]!.lessons[0]!.id;
    expect(nextLesson(new Set([firstOfGrenzen]))?.track.id).toBe("grenzen");
  });
});
