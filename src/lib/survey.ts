/**
 * The one-week survey (update-121): a pop-up in the app with a short story and three questions for
 * every CeritaProject account (young people, coaches, parents and teachers; never admins,
 * klantenzoekers or studio accounts), shown once an admin switches it on in Beheer → Enquête.
 * Admins only see the answers without names (admin_survey_stats).
 */

export const SURVEY_KINDS = ["jongere", "coach", "ouder", "leraar"] as const;
export type SurveyKind = (typeof SURVEY_KINDS)[number];
export const SURVEY_KIND_LABEL: Record<SurveyKind, string> = {
  jongere: "Jongeren",
  coach: "Coaches",
  ouder: "Ouders",
  leraar: "Leraren",
};
export const isSurveyKind = (k: unknown): k is SurveyKind =>
  (SURVEY_KINDS as readonly unknown[]).includes(k);

/** Parents and teachers are addressed with "u", everyone else with "je". */
export const formal = (kind: SurveyKind) => kind === "ouder" || kind === "leraar";

export const SURVEY_QUESTIONS = {
  stars: "Hoeveel sterren geef je CeritaProject?",
  liked: "Wat vind je er tot nu toe van?",
  better: "Wat kan er beter?",
} as const;

export const SURVEY_TEXT_MAX = 1000;
/** "Later": the pop-up waits a day before it asks again (localStorage, per device). */
export const SURVEY_LATER_KEY = "survey-later";
export const SURVEY_LATER_MS = 24 * 60 * 60 * 1000;

export function surveyWaiting(laterAt: string | null, now: number): boolean {
  const t = laterAt ? Number(laterAt) : NaN;
  return Number.isFinite(t) && now - t < SURVEY_LATER_MS;
}

/** The little story above the questions: 7 days open, in "je" or "u". */
export function surveyStory(kind: SurveyKind): { title: string; lines: string[] } {
  if (formal(kind))
    return {
      title: "Een week CeritaProject",
      lines: [
        "Precies 7 dagen geleden ging CeritaProject open. Na maanden bouwen, testen en twijfelen was het eindelijk zover.",
        "Sindsdien zijn er verhalen gelezen, groepen gevuld en eerste gesprekken gevoerd. En u was er vanaf het begin bij. Daar zijn we u echt dankbaar voor.",
        "Hoe was uw eerste week? Drie korte vragen, het kost u ongeveer één minuut.",
      ],
    };
  return {
    title: "Een week geleden… 💗",
    lines: [
      "Precies 7 dagen geleden gingen de deuren van CeritaProject open. Na heel lang bouwen (en stiekem best wat zenuwen) was het eindelijk zover.",
      "Sindsdien zijn er verhalen gelezen, groepen gevuld, diertjes geknuffeld en complimentjes gegeven. En jij was er vanaf het begin bij. Daar worden we echt blij van.",
      "Hoe vond jij je eerste week? Drie korte vragen, het kost je één minuutje.",
    ],
  };
}

/** The one push about the survey (update-122): no names, opens the app where the pop-up waits. */
export function surveyPush(kind: SurveyKind): { title: string; body: string } {
  return formal(kind)
    ? { title: "Hoe was uw eerste week?", body: "We zijn benieuwd. Drie korte vragen, één minuut." }
    : {
        title: "Hoe vond jij je eerste week? 💗",
        body: "We zijn benieuwd! Drie korte vragen, één minuutje.",
      };
}

export const isStars = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5;

export function cleanAnswer(v: string | null | undefined): string {
  return (v ?? "").trim().slice(0, SURVEY_TEXT_MAX);
}

export function surveyProblem(a: { stars: unknown }): string | null {
  return isStars(a.stars) ? null : "Kies eerst hoeveel sterren je geeft.";
}

export type SurveyRow = {
  kind: string;
  stars: number;
  liked: string | null;
  better: string | null;
  created_at: string;
};

/** Totals for the dashboard: how many answered, the average, the 1–5 spread and the average per kind. */
export function surveyStats(rows: SurveyRow[]) {
  const valid = rows.filter((r) => isStars(r.stars));
  const count = valid.length;
  const avg = count ? valid.reduce((a, r) => a + r.stars, 0) / count : null;
  const dist = [5, 4, 3, 2, 1].map((s) => ({
    stars: s,
    count: valid.filter((r) => r.stars === s).length,
  }));
  const byKind = SURVEY_KINDS.map((k) => {
    const of = valid.filter((r) => r.kind === k);
    return {
      kind: k,
      label: SURVEY_KIND_LABEL[k],
      count: of.length,
      avg: of.length ? of.reduce((a, r) => a + r.stars, 0) / of.length : null,
    };
  }).filter((k) => k.count > 0);
  return { count, avg, dist, byKind };
}

/** "4,3" with a Dutch comma, or "–" when nobody answered yet. */
export const avgLabel = (avg: number | null) =>
  avg === null ? "–" : avg.toFixed(1).replace(".", ",");
