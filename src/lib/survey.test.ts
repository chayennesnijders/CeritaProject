import { describe, expect, it } from "vitest";
import {
  avgLabel,
  cleanAnswer,
  formal,
  surveyProblem,
  surveyStats,
  surveyPush,
  surveyStory,
  surveyWaiting,
} from "./survey";

describe("one-week survey", () => {
  it("needs stars and keeps the texts short", () => {
    expect(surveyProblem({ stars: undefined })).toMatch(/sterren/);
    expect(surveyProblem({ stars: 6 })).toMatch(/sterren/);
    expect(surveyProblem({ stars: 4 })).toBeNull();
    expect(cleanAnswer("  fijn  ")).toBe("fijn");
    expect(cleanAnswer("x".repeat(2000))).toHaveLength(1000);
  });
  it("waits a day after 'Later'", () => {
    const now = Date.now();
    expect(surveyWaiting(null, now)).toBe(false);
    expect(surveyWaiting(String(now - 60_000), now)).toBe(true);
    expect(surveyWaiting(String(now - 25 * 3_600_000), now)).toBe(false);
  });
  it("speaks formally to parents and teachers", () => {
    expect(formal("ouder")).toBe(true);
    expect(formal("jongere")).toBe(false);
    expect(surveyStory("leraar").lines.join(" ")).toMatch(/7 dagen.*\bu\b/);
    expect(surveyStory("jongere").lines.join(" ")).toMatch(/jij/);
  });
  it("counts the averages and the spread", () => {
    const row = (kind: string, stars: number) => ({
      kind,
      stars,
      liked: null,
      better: null,
      created_at: "2026-12-28",
    });
    const s = surveyStats([row("jongere", 5), row("jongere", 4), row("ouder", 3), row("x", 9)]);
    expect(s.count).toBe(3);
    expect(avgLabel(s.avg)).toBe("4,0");
    expect(s.dist.find((d) => d.stars === 5)!.count).toBe(1);
    expect(s.byKind.map((k) => k.kind)).toEqual(["jongere", "ouder"]);
    expect(avgLabel(surveyStats([]).avg)).toBe("–");
  });
  it("keeps the push short and without names", () => {
    expect(surveyPush("ouder").title).toMatch(/uw/);
    expect(surveyPush("jongere").title).toMatch(/jij/);
    for (const k of ["jongere", "ouder"] as const)
      expect(surveyPush(k).body.length).toBeLessThan(80);
  });
});
