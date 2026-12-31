/**
 * Beheer → Start: who was active and what gets used (usage_stats, update-96). Pure helpers so the
 * dashboard and its test agree on what counts as "little used".
 */
export type UsageFeature = {
  key: string;
  label: string;
  emoji: string;
  users: number;
  actions: number;
  private: boolean;
};

export type UsagePerson = {
  id: string;
  name: string | null;
  age_group: string | null;
  soort: string;
  dagen: number;
  laatst: string | null;
  what: Record<string, number>;
  total: number;
};

export type UsageStats = {
  days: number;
  since: string;
  members: number;
  active: number;
  per_soort: Record<string, number>;
  per_dag: { day: string; n: number }[];
  features: UsageFeature[];
  people: UsagePerson[];
};

export const SOORT_LABEL: Record<string, string> = {
  jongere: "jongeren",
  ouder: "ouders",
  leraar: "leraren",
  klantenzoeker: "klantenzoekers",
  studio: "CeritaStudio",
};

export const AGE_LABEL: Record<string, string> = {
  junior: "13–15",
  senior: "16–25",
  adult: "26–27",
};

/**
 * Parts the app no longer lets members use, so their numbers say nothing: voting on stories (the
 * board was removed on 29 October) and post_comments (group replies are ordinary messages now).
 */
export const RETIRED_FEATURES = new Set(["stemmen", "reacties"]);

/** Most used first: by number of members, then by how often. Retired parts are left out. */
export function rankFeatures(features: UsageFeature[]) {
  return features
    .filter((f) => !RETIRED_FEATURES.has(f.key))
    .sort((a, b) => b.users - a.users || b.actions - a.actions);
}

/**
 * A feature is "little used" when at most 10% of the active members used it (and fewer than 3).
 * With no active members nothing is judged yet.
 */
export function isLittleUsed(f: UsageFeature, active: number) {
  if (active <= 0) return false;
  return f.users === 0 || (f.users < 3 && f.users / active <= 0.1);
}

/** The features a person used most, as "📖 3" chips, at most `max`. */
export function topUses(
  person: UsagePerson,
  features: UsageFeature[],
  max = 4,
): { emoji: string; label: string; n: number }[] {
  const byKey = new Map(features.map((f) => [f.key, f]));
  return Object.entries(person.what)
    .filter(([k, n]) => n > 0 && byKey.has(k))
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([k, n]) => ({ emoji: byKey.get(k)!.emoji, label: byKey.get(k)!.label, n }));
}

/** Beheer → Start counts accounts made and logins from this day on (Dutch date, launch of the app). */
export const TRACK_FROM = "2026-12-21";

export type AccountsSince = {
  from: string;
  gemaakt: number;
  ingelogd: number;
  gemaakt_vandaag: number;
  ingelogd_vandaag: number;
};
