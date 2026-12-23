/**
 * CeritaProject Plus for parents: only a test of interest for now (parent_premium, owner-only;
 * admins see totals). Nothing is paid and nothing is locked. Safety, help numbers and basic
 * information always stay free, whatever is decided later.
 */
export const PLUS_FREE = [
  "Dagelijkse kleine stap, tip en vraag voor je kind",
  "Je stemming, observaties en dagboek",
  "Lessen en handleidingen in de bibliotheek",
  "Rust, dankbaar potje en brieven aan jezelf",
  "Cerita Thuis met een daglimiet",
  "Hulp en hulplijnen, altijd",
] as const;

/** What a Plus could offer; parents tick what they would value (stable ids). */
export const PLUS_WISHES = [
  { id: "thuis", label: "Meer gesprekken met Cerita Thuis" },
  { id: "audio", label: "Audiolessen om te luisteren" },
  { id: "trajecten", label: "Persoonlijke leertrajecten" },
  { id: "inzichten", label: "Uitgebreidere inzichten in stemming en observaties" },
  { id: "masterclass", label: "Masterclasses van deskundigen" },
  { id: "kinderen", label: "Per kind apart bijhouden" },
] as const;
export type PlusWish = (typeof PLUS_WISHES)[number]["id"];

export const PLUS_ANSWERS = [
  { id: "ja", label: "Ja, interessant" },
  { id: "misschien", label: "Misschien" },
  { id: "nee", label: "Nee, gratis is genoeg" },
] as const;
export type PlusAnswer = (typeof PLUS_ANSWERS)[number]["id"];

/** What it would be worth per month: a question, never a price we promise. */
export const PLUS_PRICES = [
  { id: "0", label: "Niets" },
  { id: "5", label: "Rond € 5" },
  { id: "10", label: "Rond € 10" },
  { id: "meer", label: "Meer" },
] as const;
export type PlusPrice = (typeof PLUS_PRICES)[number]["id"];

export const PLUS_HIDE_KEY = "cerita-plus-later";
export const PLUS_HIDE_DAYS = 14;
/** 'Niet nu' hides the question for two weeks. */
export const plusHidden = (stored: string | null, now: number) =>
  !!stored && now - Number(stored) < PLUS_HIDE_DAYS * 86_400_000;
