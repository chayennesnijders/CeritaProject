/**
 * Mijn observaties (what a parent notices about their child) and gentle patterns for parents.
 * Pure rules, unit-tested. A pattern is never a diagnosis, and a parent's mood is never presented
 * as the cause of a child's behaviour.
 */
import type { MoodId } from "./home";

export const OBS_MOMENTS = [
  { id: "ochtend", label: "Ochtend", emoji: "🌅" },
  { id: "middag", label: "Middag", emoji: "☀️" },
  { id: "avond", label: "Avond", emoji: "🌆" },
  { id: "nacht", label: "Nacht", emoji: "🌙" },
] as const;
export type ObsMoment = (typeof OBS_MOMENTS)[number]["id"];

export const OBS_FEELS = [
  { id: "fijn", label: "Fijn", emoji: "🙂" },
  { id: "gewoon", label: "Gewoon", emoji: "😐" },
  { id: "zwaar", label: "Zwaar", emoji: "😣" },
] as const;
export type ObsFeel = (typeof OBS_FEELS)[number]["id"];

/** What a parent may tick; descriptions of what they saw, never labels or diagnoses. */
export const OBS_TAGS = [
  "Vrolijk",
  "Rustig",
  "Spraakzaam",
  "Stil",
  "Prikkelbaar",
  "Boos",
  "Verdrietig",
  "Moe",
  "Gespannen",
  "Teruggetrokken",
  "Ruzie",
  "Fijn samen",
] as const;
export type ObsTag = (typeof OBS_TAGS)[number];

export type Observation = { day: string; moment: ObsMoment; feel: ObsFeel; tags: string[] };

export const PATTERN_DAYS = 7;
export const PATTERN_MIN = 3;

const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const recent = <T extends { day: string }>(rows: readonly T[], today: string) =>
  rows.filter((r) => {
    const d = daysBetween(r.day, today);
    return d >= 0 && d < PATTERN_DAYS;
  });

export type Pattern = { key: string; text: string; ask: string };

/**
 * Gentle patterns in the last 7 days: at least 3 heavy moments in the same part of the day, or at
 * least 3 days the parent felt low. Phrased as an invitation to look, never as a conclusion.
 */
export function parentPatterns(
  observations: readonly Observation[],
  moods: readonly { day: string; mood: string }[],
  today: string,
): Pattern[] {
  const out: Pattern[] = [];
  const obs = recent(observations, today);
  for (const m of OBS_MOMENTS) {
    const heavy = new Set(
      obs.filter((o) => o.moment === m.id && o.feel === "zwaar").map((o) => o.day),
    ).size;
    if (heavy >= PATTERN_MIN)
      out.push({
        key: `zwaar-${m.id}`,
        text: `Je noteerde deze week ${heavy} keer dat de ${m.label.toLowerCase()} zwaar was.`,
        ask: `Wil je eens onderzoeken wat er op die momenten gebeurde?`,
      });
  }
  const low: MoodId[] = ["verdrietig", "gestrest"];
  const lowDays = recent(moods, today).filter((m) => (low as string[]).includes(m.mood)).length;
  if (lowDays >= PATTERN_MIN)
    out.push({
      key: "ouder-zwaar",
      text: `Je gaf deze week ${lowDays} keer aan dat het met jou niet zo lekker ging.`,
      ask: "Hoe zorg jij op dit moment voor jezelf?",
    });
  return out;
}

/** Below this many notes in a week, the app shows no summary of what came up most. */
export const TOP_TAGS_MIN_NOTES = 5;
/** How often a description must come up before it is shown. */
export const TOP_TAGS_MIN_COUNT = 3;
/**
 * The ticked descriptions that came up most in the last 7 days, only when there are enough notes
 * (at least 5 that week, each description at least 3 times), so a few notes never look like a trend.
 */
export function topTags(
  observations: readonly Observation[],
  today: string,
  max = 3,
): { tag: string; n: number }[] {
  const week = recent(observations, today);
  if (week.length < TOP_TAGS_MIN_NOTES) return [];
  const counts = new Map<string, number>();
  for (const o of week) for (const t of o.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()]
    .filter(([, n]) => n >= TOP_TAGS_MIN_COUNT)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([tag, n]) => ({ tag, n }));
}
