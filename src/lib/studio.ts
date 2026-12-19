/**
 * CeritaStudio: waar jongeren en kansen samenkomen (update-93). A checked marketplace (model C): both
 * organisations and young people (18–27) post something, and CeritaStudio checks every organisation,
 * profile and opdracht first.
 *
 * The golden rule: no clear link with young people, no place on the platform. Every organisation and
 * every opdracht chooses what it wants to achieve with young people (YOUTH_GOALS) and explains it in its
 * own words (at least YOUTH_LINK_MIN characters); CeritaStudio judges whether the link is real.
 *
 * Studio accounts are their own account type (profiles.studio_role 'org' or 'talent', no birthdate in
 * profiles), so they never reach the young people's app: no groups, chats, profiles or CeritaBuddy.
 * Organisations and young people never chat directly; contact details are only shared after CeritaStudio
 * confirmed a match. Cerita Match explains why someone fits from real data (categories, skills, place,
 * availability); it never hides or rejects anyone, the organisation decides.
 *
 * Keep ids in step with the CHECK constraints in supabase/update-93-ceritastudio.sql (the test checks it).
 */

/** Studio accounts only see their own portal and profile, never the young people's app. */
export const STUDIO_PAGES = ["/home", "/studio", "/profiel"] as const;
export const studioMayOpen = (path: string) => STUDIO_PAGES.some((p) => path === p || path.startsWith(`${p}/`));

export const STUDIO_TAGLINE = "Waar jongeren en kansen samenkomen.";
export const STUDIO_INTRO =
  "Een platform dat jongeren verbindt met mensen, bedrijven en organisaties die hun kansen willen bieden, hun stem willen horen en samen met hen willen bouwen.";

/** Young people on CeritaStudio: 18 to 27 in the first version (minors later, with extra rules). */
export const TALENT_MIN_AGE = 18;
export const TALENT_MAX_AGE = 27;
export const YOUTH_LINK_MIN = 40;

export const CATEGORIES = [
  { id: "creators", emoji: "🎬", label: "Creators", hint: "Video's, UGC, fotografie en reviews" },
  { id: "panel", emoji: "🗣️", label: "Jongerenpanel", hint: "Enquêtes, interviews en onderzoek" },
  { id: "werk", emoji: "🧰", label: "Werk & ondersteuning", hint: "Assistentie, administratie en evenementen" },
  { id: "hulp", emoji: "🐕", label: "Hulp & ondersteuning", hint: "Hond uitlaten, boodschappen, kleine klusjes, digitale hulp" },
  { id: "ambassadeurs", emoji: "📣", label: "Ambassadeurs", hint: "Promotie, vertegenwoordiging en leads" },
  { id: "gastlessen", emoji: "🎤", label: "Gastlessen & workshops", hint: "Kennis delen en presentaties geven" },
  { id: "aanbod", emoji: "✨", label: "Eigen aanbod", hint: "Jongeren bieden hun talent of diensten aan" },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const categoryOf = (id: string) => CATEGORIES.find((c) => c.id === id);
export const categoryLabel = (id: string) => {
  const c = categoryOf(id);
  return c ? `${c.emoji} ${c.label}` : id;
};

/** The jongerenfilter: what an organisation or opdracht wants to achieve with young people. */
export const YOUTH_GOALS = [
  { id: "kansen", emoji: "🚀", label: "Jongeren kansen bieden of werkervaring geven" },
  { id: "ontwikkelen", emoji: "🌱", label: "Jongeren ontwikkelen, opleiden of begeleiden" },
  { id: "stem", emoji: "🗣️", label: "Jongeren een stem geven en hun mening verzamelen" },
  { id: "zichtbaar", emoji: "📸", label: "Jongeren zichtbaar maken of betrekken bij campagnes" },
  { id: "leefwereld", emoji: "🏘️", label: "Bijdragen aan de leefwereld of gemeenschap van jongeren" },
  { id: "anders", emoji: "💬", label: "Anders, namelijk…" },
] as const;
export const goalLabel = (id: string) => YOUTH_GOALS.find((g) => g.id === id)?.label ?? id;

export const ORG_KINDS = [
  { id: "bedrijf", label: "Bedrijf of ondernemer" },
  { id: "bureau", label: "Marketing- of onderzoeksbureau" },
  { id: "school", label: "School of opleiding" },
  { id: "gemeente", label: "Gemeente of overheid" },
  { id: "maatschappelijk", label: "Maatschappelijke organisatie" },
  { id: "sport", label: "Sport of cultuur" },
  { id: "creator", label: "Creator, fotograaf of zzp'er" },
  { id: "particulier", label: "Particulier (je zoekt zelf hulp)" },
  { id: "anders", label: "Anders" },
] as const;
export const orgKindLabel = (id: string) => ORG_KINDS.find((k) => k.id === id)?.label ?? id;

export const WHERE = [
  { id: "online", label: "💻 Online of vanuit huis" },
  { id: "locatie", label: "📍 Op locatie" },
  { id: "beide", label: "🔀 Allebei kan" },
] as const;
export const whereLabel = (id: string) => WHERE.find((w) => w.id === id)?.label ?? id;

export const TRAVEL = [
  { id: "online", label: "Alleen online of vanuit huis" },
  { id: "regio", label: "Ook op locatie in mijn provincie" },
  { id: "nl", label: "Ook op locatie in heel Nederland" },
] as const;

/** Four ways to agree on pay (update-94); CeritaStudio sets no fixed rates, but never below the minimum. */
export const PAY_TYPES = [
  { id: "geld", label: "💶 Vast bedrag" },
  { id: "uur", label: "⏱️ Per uur" },
  { id: "overleg", label: "🤝 In overleg" },
  { id: "product", label: "🎁 Product of beloning" },
  { id: "combinatie", label: "💶🎁 Geld en product" },
] as const;
export const PAY_WHEN = [
  { id: "na_afloop", label: "Na afloop" },
  { id: "per_week", label: "Elke week" },
  { id: "per_maand", label: "Elke maand" },
  { id: "vooraf", label: "Vooraf" },
] as const;
export const payWhenLabel = (id: string | null | undefined) => PAY_WHEN.find((p) => p.id === id)?.label ?? "";
/** How a young person reacts to the pay. */
export const PAY_RESPONSES = [
  { id: "akkoord", label: "👍 Ik accepteer de vergoeding" },
  { id: "voorstel", label: "💬 Ik stel een ander bedrag voor" },
  { id: "vraag", label: "❓ Ik wil eerst meer informatie" },
] as const;

/**
 * The gross minimum hourly wage per age from 1 January 2027 (rijksoverheid.nl). The database keeps its own
 * copy in studio_settings.min_hourly; update both every January and July.
 */
export const MIN_HOURLY: Record<string, number> = { "18": 9.56, "19": 11.47, "20": 13.38, "21": 15.29 };
export const minHourly = (age: number, table: Record<string, number> = MIN_HOURLY) =>
  table[String(Math.min(Math.max(age, 18), 21))] ?? 0;
export const payTypeLabel = (id: string) => PAY_TYPES.find((p) => p.id === id)?.label ?? id;

/** One status set for organisations, profiles and opdrachten. */
export const STATUS = {
  concept: { emoji: "✏️", label: "Nog niet ingestuurd", hint: "Vul alles in en stuur het in." },
  wacht: { emoji: "⏳", label: "Wacht op controle", hint: "CeritaStudio kijkt ernaar, meestal binnen 2 werkdagen." },
  info: { emoji: "💬", label: "Graag aanvullen", hint: "CeritaStudio vraagt je iets aan te vullen. Lees het bericht." },
  goedgekeurd: { emoji: "✅", label: "Goedgekeurd", hint: "Je doet mee!" },
  open: { emoji: "🟢", label: "Staat open", hint: "Jongeren kunnen reageren." },
  afgekeurd: { emoji: "✖️", label: "Afgekeurd", hint: "Lees de reden. Je kunt het aanpassen en opnieuw insturen." },
  gesloten: { emoji: "🔒", label: "Gesloten", hint: "Er kan niet meer op gereageerd worden." },
  geblokkeerd: { emoji: "⛔", label: "Geblokkeerd", hint: "Neem contact op met CeritaStudio." },
} as const;
export type StudioStatus = keyof typeof STATUS;
export const statusOf = (s: string) => STATUS[s as StudioStatus] ?? STATUS.concept;

export const APPLICATION_STATUS = {
  nieuw: { emoji: "📨", label: "Verstuurd" },
  gekozen: { emoji: "⭐", label: "Gekozen, CeritaStudio bevestigt" },
  afgewezen: { emoji: "🙏", label: "Niet gekozen" },
  ingetrokken: { emoji: "↩️", label: "Ingetrokken" },
} as const;
export const MATCH_STATUS = {
  voorgesteld: { emoji: "📝", label: "Afspraak maken" },
  bevestigd: { emoji: "🤝", label: "Bevestigd, jullie kunnen contact opnemen" },
  afgerond: { emoji: "🏁", label: "Afgerond" },
  geannuleerd: { emoji: "✖️", label: "Geannuleerd" },
} as const;

export const REPORT_REASONS = [
  { id: "geen_jongerenlink", label: "Geen echte link met jongeren" },
  { id: "oneerlijk", label: "Oneerlijke vergoeding of afspraken" },
  { id: "onveilig", label: "Voelt onveilig of ongepast" },
  { id: "privacy", label: "Vraagt om privégegevens of foto's" },
  { id: "anders", label: "Iets anders" },
] as const;

/** The rules an organisation agrees to before it can send its profile in. */
export const ORG_RULES = [
  "Elke samenwerking heeft een duidelijke en echte link met jongeren.",
  "Jongeren krijgen een eerlijke vergoeding en duidelijke afspraken. Ze zijn geen goedkope arbeidskrachten.",
  "Je neemt pas contact op als CeritaStudio de match heeft bevestigd, en alleen over de opdracht.",
  "Je vraagt nooit om privéfoto's, privégegevens of contact buiten de afspraak.",
  "Op locatie werk je op een gewone werkplek of openbare plek, met afspraken vooraf over tijd, plaats en wie er is.",
  "Hulp bij jou thuis (als particulier)? Spreek de eerste keer af op een openbare plek of met iemand anders erbij. Je adres deel je pas na een bevestigde match.",
  "Een opdracht is pas definitief als jullie allebei akkoord zijn met het bedrag, het werk, wanneer er betaald wordt en wat er gebeurt bij afzeggen.",
  "Gebruik van foto's en video's spreek je vooraf op papier af, en de jongere stemt ermee in.",
];
/** The rules a young person agrees to. */
export const TALENT_RULES = [
  "Je bent 18 tot en met 27 jaar en je gegevens kloppen.",
  "Je deelt geen privégegevens of contact buiten CeritaStudio voordat een match bevestigd is.",
  "Voelt iets niet goed? Meld het. Je hoeft nergens aan mee te doen wat niet goed voelt.",
  "Je komt afspraken na, of je laat op tijd weten dat het niet lukt.",
];

/** What a young person shares with an organisation when they react (shown before they send). */
export const SHARED_ON_APPLY = [
  "Je naam (zoals in je profiel) en je leeftijd",
  "Je woonplaats en provincie",
  "Je vaardigheden, ervaring en beschikbaarheid",
  "Je motivatie en de voorbeelden die je meestuurt",
];

export function ageOn(birthdate: string, today = new Date()) {
  const b = new Date(birthdate);
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age;
}
export const talentAgeOk = (birthdate: string, today = new Date()) => {
  const a = ageOn(birthdate, today);
  return a >= TALENT_MIN_AGE && a <= TALENT_MAX_AGE;
};

/** Split "video, fotografie; tiktok" into tidy lowercase skills (max 15). */
export function parseSkills(text: string) {
  return [...new Set(text.split(/[,;\n]/).map((s) => s.trim().toLowerCase()).filter((s) => s.length >= 2))].slice(0, 15);
}

/** Only real links: https:// and at most 5. */
export function parseLinks(text: string) {
  return text
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => /^https:\/\/[^\s]+\.[^\s]+$/.test(s))
    .slice(0, 5);
}

export type OrgForm = {
  name: string;
  kind: string;
  city: string;
  province: string | null;
  website: string;
  about: string;
  youth_goals: string[];
  youth_link: string;
  rules_ok: boolean;
};
export function orgProblem(f: OrgForm) {
  if (f.name.trim().length < 2) return "Vul de naam van je organisatie in.";
  if (!ORG_KINDS.some((k) => k.id === f.kind)) return "Kies wat voor organisatie je bent.";
  if (f.city.trim().length < 2) return "Vul je plaats in.";
  if (f.about.trim().length < 20) return "Vertel in een paar zinnen wat je organisatie doet.";
  if (f.youth_goals.length === 0) return "Kies wat je met jongeren wilt bereiken.";
  if (f.youth_link.trim().length < YOUTH_LINK_MIN)
    return `Leg uit hoe je jongeren betrekt (minstens ${YOUTH_LINK_MIN} tekens).`;
  if (!f.rules_ok) return "Lees de regels en vink aan dat je ze volgt.";
  return null;
}

export type TalentForm = {
  display_name: string;
  city: string;
  province: string | null;
  travel: string;
  categories: string[];
  skills: string[];
  about: string;
  experience: string;
  availability: string;
  rate_wish: string;
  rules_ok: boolean;
};
export function talentProblem(f: TalentForm) {
  if (f.display_name.trim().length < 2) return "Vul je naam in (je voornaam is genoeg).";
  if (f.city.trim().length < 2) return "Vul je woonplaats in.";
  if (f.travel !== "online" && !f.province) return "Kies je provincie, dan weten we waar je kunt werken.";
  if (f.categories.length === 0) return "Kies minstens één soort opdracht.";
  if (f.skills.length === 0) return "Noem minstens één ding dat je kunt.";
  if (f.about.trim().length < 20) return "Vertel in een paar zinnen wie je bent en wat je zoekt.";
  if (f.availability.trim().length < 3) return "Vul je beschikbaarheid in, bijvoorbeeld 'woensdagmiddag en weekend'.";
  if (!f.rules_ok) return "Lees de regels en vink aan dat je ze volgt.";
  return null;
}

export type ListingForm = {
  category: string;
  title: string;
  description: string;
  tasks: string;
  for_whom: string;
  where_mode: string;
  city: string;
  province: string | null;
  starts_on: string | null;
  ends_on: string | null;
  spots: number;
  min_age: number;
  max_age: number;
  pay_type: string;
  pay_amount: number | null;
  pay_note: string;
  pay_hours: number | null;
  pay_when: string;
  cancel_terms: string;
  skills: string[];
  youth_goals: string[];
  youth_link: string;
};
/** The organisation chooses the ages it needs, within TALENT_MIN_AGE to TALENT_MAX_AGE. */
export const ageFits = (age: number, l: { min_age: number; max_age: number }) => age >= l.min_age && age <= l.max_age;
export function listingProblem(f: ListingForm, open: readonly string[] = CATEGORIES.map((c) => c.id)) {
  if (!open.includes(f.category) || f.category === "aanbod") return "Kies een soort opdracht.";
  if (f.title.trim().length < 5) return "Geef je opdracht een duidelijke titel.";
  if (f.description.trim().length < 30) return "Beschrijf wat je zoekt (minstens een paar zinnen).";
  if (f.tasks.trim().length < 10) return "Schrijf op wat iemand gaat doen.";
  if (f.where_mode !== "online" && (f.city.trim().length < 2 || !f.province)) return "Vul de plaats en provincie in.";
  if (f.starts_on && f.ends_on && f.ends_on < f.starts_on) return "De einddatum ligt voor de begindatum.";
  if (!Number.isInteger(f.spots) || f.spots < 1 || f.spots > 50) return "Kies hoeveel jongeren je zoekt (1 tot 50).";
  if (
    !Number.isInteger(f.min_age) || !Number.isInteger(f.max_age) ||
    f.min_age < TALENT_MIN_AGE || f.max_age > TALENT_MAX_AGE || f.min_age > f.max_age
  )
    return `Kies een leeftijd tussen ${TALENT_MIN_AGE} en ${TALENT_MAX_AGE} jaar.`;
  if (!PAY_TYPES.some((p) => p.id === f.pay_type)) return "Kies welke vergoeding je biedt.";
  if (["geld", "uur", "combinatie"].includes(f.pay_type) && (f.pay_amount == null || f.pay_amount <= 0))
    return "Vul het bedrag in. Jongeren werken bij CeritaStudio nooit gratis.";
  if (["product", "combinatie"].includes(f.pay_type) && f.pay_note.trim().length < 5)
    return "Schrijf op welk product of welke dienst je geeft.";
  const floor = minHourly(f.min_age);
  if (f.pay_type === "uur" && (f.pay_amount ?? 0) < floor)
    return `Het uurtarief is minstens € ${floor.toFixed(2).replace(".", ",")} voor jongeren van ${f.min_age} jaar (het minimumuurloon).`;
  if (f.pay_type === "geld" && f.pay_hours && (f.pay_amount ?? 0) / f.pay_hours < floor)
    return `Per uur is dit minder dan het minimumuurloon (€ ${floor.toFixed(2).replace(".", ",")}). Verhoog het bedrag.`;
  if (!PAY_WHEN.some((p) => p.id === f.pay_when)) return "Kies wanneer je betaalt.";
  if (f.youth_goals.length === 0) return "Kies wat deze opdracht jongeren oplevert.";
  if (f.youth_link.trim().length < YOUTH_LINK_MIN)
    return `Leg uit wat de link met jongeren is (minstens ${YOUTH_LINK_MIN} tekens).`;
  return null;
}

export type MatchListing = {
  category: string;
  where_mode: string;
  province: string | null;
  skills: string[];
  starts_on?: string | null;
};
export type MatchTalent = {
  categories: string[];
  skills: string[];
  travel: string;
  province: string | null;
  availability: string;
  experience?: string | null;
};

/**
 * Cerita Match: why someone fits an opdracht, only from what they filled in themselves. It explains,
 * it never decides: everybody who reacted is shown, the organisation chooses.
 */
export function matchExplain(l: MatchListing, t: MatchTalent) {
  const reasons: string[] = [];
  const unsure: string[] = [];
  let points = 0;
  if (t.categories.includes(l.category)) {
    reasons.push(`Zoekt opdrachten in ${categoryOf(l.category)?.label ?? l.category}.`);
    points += 1;
  } else unsure.push("Heeft deze soort opdracht niet als voorkeur gekozen.");
  const wanted = l.skills.map((s) => s.toLowerCase());
  const has = t.skills.map((s) => s.toLowerCase());
  const shared = wanted.filter((w) => has.some((h) => h.includes(w) || w.includes(h)));
  if (wanted.length === 0) reasons.push("Er zijn geen speciale vaardigheden gevraagd.");
  else if (shared.length > 0) {
    reasons.push(`Kan: ${shared.join(", ")}.`);
    points += shared.length >= Math.ceil(wanted.length / 2) ? 2 : 1;
  } else unsure.push("Noemt de gevraagde vaardigheden niet in het profiel.");
  if (l.where_mode === "online") {
    reasons.push("Kan online of vanuit huis werken.");
    points += 1;
  } else if (t.travel === "nl" || (t.travel === "regio" && t.province && t.province === l.province)) {
    reasons.push(l.province ? `Kan op locatie komen in ${l.province}.` : "Kan op locatie komen.");
    points += 1;
  } else if (l.where_mode === "beide") {
    reasons.push("Kan in elk geval online meedoen.");
  } else unsure.push("Werkt niet op locatie in deze provincie.");
  if (t.experience && t.experience.trim().length >= 10) {
    reasons.push("Heeft ervaring beschreven.");
    points += 1;
  }
  if (t.availability.trim()) reasons.push(`Beschikbaar: ${t.availability.trim()}.`);
  const level = points >= 4 ? "sterk" : points >= 2 ? "mogelijk" : "weinig";
  return { level, points, reasons, unsure } as const;
}

export const MATCH_LEVEL = {
  sterk: { emoji: "💚", label: "Sterke match" },
  mogelijk: { emoji: "💛", label: "Mogelijke match" },
  weinig: { emoji: "🤍", label: "Weinig overlap" },
} as const;

/** The platform fee on an agreed amount, rounded to cents (the database does the same). */
export const studioFee = (amount: number, percent: number) => Math.round(amount * percent) / 100;

/** The control centre counters in Beheer → CeritaStudio. */
export function controlNumbers(d: {
  orgs: { status: string }[];
  talents: { status: string }[];
  listings: { status: string }[];
  matches: { status: string }[];
}) {
  const waiting = (xs: { status: string }[]) => xs.filter((x) => x.status === "wacht").length;
  return {
    aanvragen: waiting(d.orgs) + waiting(d.listings),
    profielen: waiting(d.talents),
    actief: d.listings.filter((l) => l.status === "open").length,
    afgerond: d.matches.filter((m) => m.status === "afgerond").length,
    bevestigen: d.matches.filter((m) => m.status === "voorgesteld").length,
  };
}

export type Agreement = {
  amount: number | null;
  pay_type: string;
  pay_when: string;
  work_terms: string;
  cancel_terms: string;
};
/** Is the afspraak complete? Mirrors studio_agree in update-94. */
export function agreementProblem(a: Agreement, age: number) {
  if (!["geld", "uur", "product", "combinatie"].includes(a.pay_type)) return "Kies hoe er betaald wordt.";
  if (a.pay_type !== "product" && (a.amount == null || a.amount <= 0)) return "Vul het bedrag in.";
  if (a.pay_type === "uur" && (a.amount ?? 0) < minHourly(age))
    return `Het uurtarief is minstens € ${minHourly(age).toFixed(2).replace(".", ",")} (het minimumuurloon).`;
  if (!PAY_WHEN.some((p) => p.id === a.pay_when)) return "Kies wanneer er betaald wordt.";
  if (a.work_terms.trim().length < 10) return "Schrijf kort op wat er gedaan wordt.";
  if (a.cancel_terms.trim().length < 5) return "Schrijf op wat er gebeurt als iemand afzegt.";
  return null;
}
