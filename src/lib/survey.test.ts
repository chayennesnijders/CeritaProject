import { describe, expect, it } from "vitest";
import {
  avgLabel,
  cleanAnswer,
  formal,
  surveyProblem,
  surveyStats,
  surveySubject,
  surveyUrl,
} from "./survey";

describe("one-week survey", () => {
  it("needs stars and keeps the texts short", () => {
    expect(surveyProblem({ stars: undefined })).toMatch(/sterren/);
    expect(surveyProblem({ stars: 6 })).toMatch(/sterren/);
    expect(surveyProblem({ stars: 4 })).toBeNull();
    expect(cleanAnswer("  fijn  ")).toBe("fijn");
    expect(cleanAnswer("x".repeat(2000))).toHaveLength(1000);
  });
  it("builds the answer link with only the code and the tapped stars", () => {
    expect(surveyUrl("https://app.x.nl/", "abc", 5)).toBe("https://app.x.nl/enquete?t=abc&s=5");
    expect(surveyUrl("https://app.x.nl", "abc")).toBe("https://app.x.nl/enquete?t=abc");
  });
  it("speaks formally to parents and teachers", () => {
    expect(formal("ouder")).toBe(true);
    expect(formal("jongere")).toBe(false);
    expect(surveySubject("leraar")).toMatch(/u\?/);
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
});
