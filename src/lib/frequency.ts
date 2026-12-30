/**
 * How often members come (Beheer → Start, admin_visit_frequency, update-127): every account is put
 * in one group by how many days it opened the app in the last 28 days, scaled to a week for
 * accounts that exist shorter. Accounts measured on fewer than MIN_DAYS days are "nog te nieuw".
 */
export const WINDOW_DAYS = 28;
export const MIN_DAYS = 14;

export const FREQ_GROUPS = [
  { key: "vast", label: "Vaste leden", hint: "4 of meer dagen per week" },
  { key: "paar", label: "Een paar keer per week", hint: "2 tot 3 dagen per week" },
  { key: "week", label: "1 keer per week", hint: "ongeveer 1 dag per week" },
  { key: "twee", label: "2 keer per maand", hint: "2 tot 3 dagen in 4 weken" },
  { key: "maand", label: "1 keer per maand", hint: "1 dag in 4 weken" },
  { key: "weg", label: "Niet meer gezien", hint: "geen dag in 4 weken" },
  { key: "nieuw", label: "Nog te nieuw", hint: "korter dan 2 weken lid" },
] as const;
export type FreqKey = (typeof FREQ_GROUPS)[number]["key"];

/** One account's group from its active days and the days it was measured on. */
export function freqGroup(days: number, measured: number): FreqKey {
  if (measured < MIN_DAYS) return "nieuw";
  if (days <= 0) return "weg";
  const perWeek = (days * 7) / Math.min(measured, WINDOW_DAYS);
  if (perWeek >= 4) return "vast";
  if (perWeek >= 2) return "paar";
  if (perWeek >= 1) return "week";
  if (perWeek >= 0.5) return "twee";
  return "maand";
}

export type FreqRow = { soort: string; dagen: number; gemeten: number; mensen: number };

/** Totals per group, for one kind of account or all. */
export function freqTotals(rows: FreqRow[], soort?: string): Record<FreqKey, number> {
  const out = Object.fromEntries(FREQ_GROUPS.map((g) => [g.key, 0])) as Record<FreqKey, number>;
  for (const r of rows) {
    if (soort && r.soort !== soort) continue;
    out[freqGroup(r.dagen, r.gemeten)] += r.mensen;
  }
  return out;
}
