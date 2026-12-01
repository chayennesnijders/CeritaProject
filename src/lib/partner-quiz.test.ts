import { describe, expect, it } from "vitest";
import { QUIZ, QUIZ_TYPES, quizDone, quizResult, quizSummary, quizType } from "./partner-quiz";

describe("klantenzoeker test", () => {
  it("has four answers per question with unique ids", () => {
    expect(new Set(QUIZ.map((q) => q.id)).size).toBe(QUIZ.length);
    for (const q of QUIZ) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.id)).size).toBe(4);
    }
  });
  it("every type can win", () => {
    const pickFirstWith = (trait: string) =>
      Object.fromEntries(
        QUIZ.map((q) => [
          q.id,
          (q.options.find((o) => (o.points as Record<string, number>)[trait]) ?? q.options[3]!).id,
        ]),
      );
    for (const t of Object.keys(QUIZ_TYPES)) expect(quizResult(pickFirstWith(t)).type).toBe(t);
  });
  it("adds the points and keeps the hours", () => {
    const all = Object.fromEntries(QUIZ.map((q) => [q.id, "a"]));
    const r = quizResult(all);
    expect(r.scores).toEqual({ praten: 7, netwerk: 7, doorzetten: 3, plannen: 0 });
    // A tie goes to the first in the fixed order.
    expect(r.type).toBe("praten");
    expect(r.hours).toBe("Een paar uur");
    expect(quizDone(all)).toBe(true);
    expect(quizDone({ feestje: "a" })).toBe(false);
  });
  it("summarises the answers for Beheer and reads stored types safely", () => {
    expect(quizSummary({ feestje: "b" })[0]!.answer).toContain("één leuk persoon");
    expect(quizSummary(null)[0]!.answer).toBe("–");
    expect(quizType("plannen")?.name).toBe("De Planner");
    expect(quizType("hacker")).toBeNull();
  });
});
