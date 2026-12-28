/**
 * The one-week survey (update-120): three short questions mailed to every CeritaProject account
 * (young people, coaches, parents and teachers; never admins, klantenzoekers or studio accounts).
 * The mail link carries only a random code; the answer is saved only when the person taps
 * "Verstuur" on /enquete, so mail scanners never answer. Admins only see the answers without
 * names (admin_survey_stats).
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
export const EXAMPLE_TOKEN = "voorbeeld";

export function surveySubject(kind: SurveyKind) {
  return formal(kind) ? "Een week CeritaProject: hoe bevalt het u?" : "Een week CeritaProject 💗";
}

/** The answer page, optionally with the stars someone already tapped in the mail. */
export function surveyUrl(base: string, token: string, stars?: number) {
  const u = `${base.replace(/\/$/, "")}/enquete?t=${encodeURIComponent(token)}`;
  return stars ? `${u}&s=${stars}` : u;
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
