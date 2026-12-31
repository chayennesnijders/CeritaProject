import { describe, expect, it } from "vitest";
import {
  FIRST_STEPS,
  PACES,
  STORY_SUPPORT,
  WELCOME_SLIDES,
  showFirstSteps,
  stepsFor,
  storyTalkStarter,
  type StepId,
} from "./first-steps";

const now = Date.parse("2027-01-10T12:00:00Z");
const set = (...ids: StepId[]) => new Set<StepId>(ids);

describe("showFirstSteps", () => {
  it("shows new members their steps until all are done or they hide it", () => {
    const createdAt = "2027-01-05T10:00:00Z";
    expect(showFirstSteps({ createdAt, done: set(), hidden: false, now })).toBe(true);
    expect(showFirstSteps({ createdAt, done: set("stemming"), hidden: false, now })).toBe(true);
    expect(
      showFirstSteps({
        createdAt,
        done: set("stemming", "lezen", "steun", "groep"),
        hidden: false,
        now,
      }),
    ).toBe(false);
    expect(showFirstSteps({ createdAt, done: set(), hidden: true, now })).toBe(false);
  });

  it("keeps showing it to older members only when they have done nothing yet", () => {
    const createdAt = "2026-12-01T10:00:00Z";
    expect(showFirstSteps({ createdAt, done: set(), hidden: false, now })).toBe(true);
    expect(showFirstSteps({ createdAt, done: set("lezen"), hidden: false, now })).toBe(false);
  });
});

describe("stepsFor", () => {
  it("puts the chosen way first and never leaves a step out", () => {
    for (const p of [null, ...PACES.map((x) => x.id)]) {
      const ids = stepsFor(p).map((s) => s.id);
      expect([...ids].sort()).toEqual(FIRST_STEPS.map((s) => s.id).sort());
    }
    expect(stepsFor("praten")[0]!.id).toBe("groep");
    expect(stepsFor("lezen")[0]!.id).toBe("lezen");
  });
});

describe("texts", () => {
  it("says plainly that nobody has to chat and where help is", () => {
    const all = WELCOME_SLIDES.map((s) => s.text).join(" ");
    expect(all).toContain("niks moet");
    expect(all).toContain("113");
    expect(all).toContain("0800-0432");
  });

  it("only has kind support messages with unique kinds", () => {
    expect(new Set(STORY_SUPPORT.map((s) => s.kind)).size).toBe(STORY_SUPPORT.length);
    expect(STORY_SUPPORT.length).toBe(6);
  });

  it("starts a group message about a story without its text", () => {
    expect(storyTalkStarter("  Mijn moeilijke jaar ")).toBe(
      'Ik las net het verhaal "Mijn moeilijke jaar" 💛 ',
    );
    expect(storyTalkStarter("x".repeat(200)).length).toBeLessThan(110);
  });
});
