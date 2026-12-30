import { HELP_LINES } from "@/lib/legal";

/**
 * What young people may expect from a coach, and where to go when it cannot wait. Testers worried
 * that a coach would only answer the next day when something urgent happened.
 */
export const COACH_EXPECTATION =
  "Coaches antwoorden zo snel als ze kunnen, meestal binnen een dag. Ze zijn er niet altijd meteen, zeker niet 's nachts.";

/** What a coach is, and is not: CeritaProject is no crisis service. */
export const COACH_ROLE =
  "CeritaProject is geen crisisdienst. Coaches bieden een luisterend oor en geven advies dat bij je past. Behandeling of crisishulp kunnen ze niet geven.";

export const COACH_URGENT_INTRO =
  "Kan het niet wachten? Deze hulp is er altijd, gratis en anoniem:";

const pick = (name: string) => HELP_LINES.find((h) => h.name === name)!;

/** The urgent lines next to a coach: 113 (day and night), the Kindertelefoon and 112. */
export const COACH_URGENT_LINES = [
  pick("113 Zelfmoordpreventie"),
  pick("De Kindertelefoon"),
  pick("112"),
];
