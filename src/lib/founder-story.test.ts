import { describe, expect, it } from "vitest";
import {
  FOUNDER_STORY_COUNT,
  founderStory,
  guessOptions,
  milestoneProgress,
  nextMilestone,
  storyAt,
  type FounderStats,
} from "./founder-story";

const stats: FounderStats = {
  accounts: 180,
  loggedIn: 163,
  youth: 150,
  parents: 12,
  coaches: 3,
  today: 41,
  week: 97,
  newWeek: 14,
  posts: 230,
  comments: 410,
  messages: 1200,
  compliments: 88,
  games: 35,
  pets: 140,
  stories: 157,
  groups: 9,
};

const all = Array.from({ length: FOUNDER_STORY_COUNT }, (_, i) => storyAt(stats, i));

describe("founderStory", () => {
  it("changes every day and repeats after the whole list", () => {
    const a = founderStory(stats, "2026-11-02");
    const b = founderStory(stats, "2026-11-03");
    expect(a.title).not.toBe(b.title);
    const later = new Date(Date.UTC(2026, 10, 2 + FOUNDER_STORY_COUNT)).toISOString().slice(0, 10);
    expect(founderStory(stats, later).title).toBe(a.title);
  });

  it("always shows the logged-in accounts first and never the waiting list", () => {
    for (const s of all) {
      expect(s.tiles[0]).toBe("loggedIn");
      expect(s.tiles.length).toBeLessThanOrEqual(3);
      expect(new Set(s.tiles).size).toBe(s.tiles.length);
      expect(`${s.title} ${s.now} ${s.dream} ${s.step}`.toLowerCase()).not.toContain("wachtlijst");
    }
  });

  it("uses the live numbers and never shows undefined", () => {
    const text = all.map((s) => s.now + s.dream + s.step).join(" ");
    expect(text).toContain("163");
    expect(text).not.toContain("undefined");
    expect(text).not.toContain("NaN");
  });

  it("has many stories and money goals in between", () => {
    expect(FOUNDER_STORY_COUNT).toBeGreaterThanOrEqual(30);
    expect(all.filter((s) => s.dream.includes("€")).length).toBeGreaterThanOrEqual(10);
  });
});

describe("guess and goals", () => {
  it("offers the real number among three different answers", () => {
    for (const v of [0, 1, 3, 41, 163, 1200]) {
      for (const seed of [0, 1, 2, 7]) {
        const o = guessOptions(v, seed);
        expect(o).toHaveLength(3);
        expect(new Set(o).size).toBe(3);
        expect(o).toContain(v);
      }
    }
  });

  it("names the next round number and the progress towards it", () => {
    expect(nextMilestone(84)).toBe(100);
    expect(nextMilestone(100)).toBe(250);
    expect(nextMilestone(120000)).toBe(200000);
    expect(milestoneProgress(175)).toEqual({ next: 250, percent: 50 });
    expect(milestoneProgress(0).percent).toBe(0);
  });
});
