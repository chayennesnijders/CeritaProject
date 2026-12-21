import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  basisProgress,
  LEVELS,
  passed,
  PASS_PERCENT,
  QUIZ_SIZE,
  quizFor,
  scorePercent,
  shuffled,
  trainingStage,
  type LevelId,
} from "./training";
import {
  PRACTICE_CONVERSATION,
  PRACTICE_IDS,
  practiceCommission,
  practiceLeadProblem,
} from "./practice";

const sql = readFileSync("supabase/update-92-verkoopschool.sql", "utf8");
const keyFor = (level: LevelId) => {
  const m = sql.match(new RegExp(`WHEN '${level}' THEN '(\\{[^']*\\})'::jsonb`));
  return JSON.parse(m![1]!) as Record<string, string>;
};

describe("verkoopschool", () => {
  for (const level of ["basis", "groot"] as const) {
    it(`${level}: every question has an answer in the database and the answer exists`, () => {
      const key = keyFor(level);
      const bank = LEVELS[level].bank;
      expect(Object.keys(key).sort()).toEqual(bank.map((x) => x.id).sort());
      for (const x of bank) expect(x.options.map((o) => o.id)).toContain(key[x.id]);
      expect(bank.length).toBeGreaterThan(QUIZ_SIZE);
      expect(new Set(bank.map((x) => x.id)).size).toBe(bank.length);
    });
    it(`${level}: lesson ids match the database`, () => {
      const ids = LEVELS[level].lessons.map((l) => `'${l.id}'`).join(", ");
      expect(sql).toContain(`WHEN '${level}' THEN ARRAY[${ids}]`);
    });
  }

  it("shuffles options per test but keeps them all", () => {
    const ids = LEVELS.basis.bank.slice(0, QUIZ_SIZE).map((x) => x.id);
    const a = quizFor("basis", ids, "one");
    const b = quizFor("basis", ids, "two");
    expect(a.map((x) => x.id)).toEqual(ids);
    for (const x of a)
      expect(x.options.map((o) => o.id).sort()).toEqual(
        LEVELS.basis.bank
          .find((y) => y.id === x.id)!
          .options.map((o) => o.id)
          .sort(),
      );
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
    expect(shuffled([1, 2, 3, 4], "x")).toEqual(shuffled([1, 2, 3, 4], "x"));
  });

  it("passes from 80%", () => {
    expect(PASS_PERCENT).toBe(80);
    expect(passed(scorePercent(8))).toBe(true);
    expect(passed(scorePercent(7))).toBe(false);
  });

  it("knows the stage per level", () => {
    const row = (o: object) => ({
      level: "x",
      lessons_done: [],
      quiz_best: null,
      quiz_attempts: 0,
      passed_at: null,
      approved_at: null,
      ...o,
    });
    expect(trainingStage("basis", null).id).toBe("niet_begonnen");
    expect(trainingStage("basis", row({ lessons_done: ["kennen"] })).id).toBe("bezig");
    expect(
      trainingStage("basis", row({ lessons_done: LEVELS.basis.lessons.map((l) => l.id) })).id,
    ).toBe("afgerond");
    expect(trainingStage("basis", row({ passed_at: "2026-12-20" })).id).toBe("geslaagd");
    expect(
      trainingStage("groot", row({ lessons_done: ["gesprek"], passed_at: "2026-12-20" })).id,
    ).toBe("wacht");
    expect(
      trainingStage("groot", row({ lessons_done: ["gesprek"], passed_at: "x", approved_at: "x" }))
        .id,
    ).toBe("gecertificeerd");
  });

  it("counts the progress bar over lessons, practice and the test", () => {
    const row = {
      level: "basis",
      lessons_done: ["kennen", "systeem"],
      practice_done: ["klant"],
      quiz_best: null,
      quiz_attempts: 0,
      passed_at: null,
      approved_at: null,
    };
    expect(basisProgress(row, PRACTICE_IDS)).toEqual({ done: 3, total: 9, percent: 33 });
    expect(basisProgress({ ...row, passed_at: "x" }, PRACTICE_IDS).percent).toBe(100);
    expect(basisProgress(null, PRACTICE_IDS).done).toBe(0);
  });
});

describe("oefenportaal", () => {
  it("splits commission 10 + 10 or 20 for one person", () => {
    expect(practiceCommission(1000)).toEqual({ together: { lead: 100, sales: 100 }, alone: 200 });
  });
  it("checks the practice customer like the real form", () => {
    expect(
      practiceLeadProblem({
        organisation: "Oefenschool",
        city: "Oefenstad",
        contact: "Mila",
        consent: false,
      }),
    ).toMatch(/Vink/);
    expect(
      practiceLeadProblem({
        organisation: "Oefenschool",
        city: "Oefenstad",
        contact: "Mila",
        consent: true,
      }),
    ).toBeNull();
  });
  it("has exactly one good answer per conversation step", () => {
    for (const s of PRACTICE_CONVERSATION) expect(s.options.filter((o) => o.good)).toHaveLength(1);
  });
  it("uses the same practice tasks as the database", () => {
    expect(sql).toContain(`_task NOT IN (${PRACTICE_IDS.map((t) => `'${t}'`).join(", ")})`);
  });
});
