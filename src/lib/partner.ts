/**
 * Klantenzoekers: people of 18+ who, from home, find schools and organisations for CeritaProject's
 * licences and earn a commission from CeritaProject. They have their own account type
 * (profiles.is_partner, set only through become_partner(code) with the code from the approval mail).
 * Like teachers they have no birthdate, so they never reach groups, chats, profiles or CeritaBuddy.
 */

/** The code from the approval mail, remembered between the login page and the next step. */
export const PARTNER_CODE_KEY = "cerita-klantenzoeker-code";

/** Pages a klantenzoeker may open in the app. Everything else is for young people. */
export const PARTNER_PAGES = ["/home", "/klantenzoeken", "/profiel"] as const;
export const partnerMayOpen = (path: string) =>
  PARTNER_PAGES.some((p) => path === p || path.startsWith(`${p}/`));

/** Who a klantenzoeker may pass on: organisations, never young people or private persons. */
export const ORG_TYPES = [
  { id: "vo", label: "Middelbare school" },
  { id: "mbo", label: "Mbo" },
  { id: "hbo", label: "Hbo of universiteit" },
  { id: "po", label: "Basisschool (groep 7/8)" },
  { id: "gemeente", label: "Gemeente" },
  { id: "jongerenwerk", label: "Jongerenwerk of buurthuis" },
  { id: "zorg", label: "Jeugdzorg of hulpverlening" },
  { id: "anders", label: "Andere organisatie" },
] as const;
export type OrgType = (typeof ORG_TYPES)[number]["id"];
export const orgTypeLabel = (id: string) =>
  ORG_TYPES.find((t) => t.id === id)?.label ?? "Organisatie";

/** Where a passed-on organisation stands. Only admins change it. */
export const LEAD_STATUS = {
  nieuw: { emoji: "📥", label: "Doorgegeven", hint: "We kijken ernaar en nemen contact op." },
  afspraak: { emoji: "📅", label: "Afspraak gepland", hint: "Er staat een kennismaking gepland." },
  gesprek_gehad: { emoji: "🤝", label: "Gesprek gehad", hint: "Het gesprek is geweest." },
  licentie: { emoji: "🎉", label: "Licentie afgesloten", hint: "Ze werken met CeritaProject!" },
  geen_interesse: { emoji: "🙅", label: "Geen interesse", hint: "Nu niet. Dat hoort erbij." },
  dubbel: { emoji: "🔁", label: "Al bekend", hint: "Deze organisatie kenden we al." },
} as const;
export type LeadStatus = keyof typeof LEAD_STATUS;
export const leadStatus = (s: string) => LEAD_STATUS[s as LeadStatus] ?? LEAD_STATUS.nieuw;

/** "€ 25,00", or "volgt binnenkort" while the owner has not set an amount yet. */
export function amountLabel(n: number | null | undefined) {
  if (n == null) return "volgt binnenkort";
  return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(n);
}

/** What the commission is, in one line per kind, from partner_settings. Empty amounts say so. */
export function commissionLines(s: {
  per_appointment: number | null;
  per_licence: number | null;
  licence_percent: number | null;
}) {
  const licence =
    s.per_licence != null
      ? amountLabel(s.per_licence)
      : s.licence_percent != null
        ? `${s.licence_percent.toLocaleString("nl-NL")}% van het eerste licentiejaar`
        : "volgt binnenkort";
  return [
    {
      emoji: "📅",
      label: "Per kennismakingsgesprek dat doorgaat",
      value: amountLabel(s.per_appointment),
    },
    { emoji: "🎉", label: "Per afgesloten licentie", value: licence },
  ];
}

/** Totals for the portal: everything earned, paid out and still to come. */
export function earnings(
  leads: readonly { earned: number | null; paid_at: string | null; status: string }[],
) {
  let earned = 0;
  let paid = 0;
  for (const l of leads) {
    if (l.earned == null) continue;
    earned += l.earned;
    if (l.paid_at) paid += l.earned;
  }
  const counts: Record<string, number> = {};
  for (const l of leads) counts[l.status] = (counts[l.status] ?? 0) + 1;
  const round = (n: number) => Math.round(n * 100) / 100;
  return { earned: round(earned), paid: round(paid), open: round(earned - paid), counts };
}

export type LeadInput = {
  organisation: string;
  org_type: string;
  city: string;
  contact_name: string;
  contact_role: string;
  contact_email: string;
  contact_phone: string;
  appointment_at: string;
  notes: string;
  consent: boolean;
};

/** Why a lead cannot be passed on yet, or null when it can. */
export function leadProblem(l: LeadInput): string | null {
  if (l.organisation.trim().length < 2) return "Vul de naam van de organisatie in.";
  if (!ORG_TYPES.some((t) => t.id === l.org_type)) return "Kies wat voor organisatie het is.";
  if (l.city.trim().length < 2) return "Vul de plaats in.";
  if (l.contact_name.trim().length < 2) return "Vul de naam van je contactpersoon in.";
  const email = l.contact_email.trim();
  if (!email && !l.contact_phone.trim())
    return "Vul een e-mailadres of telefoonnummer van de contactpersoon in.";
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "Dit e-mailadres klopt niet.";
  if (!l.consent) return "Vink aan dat je contactpersoon weet dat CeritaProject contact opneemt.";
  return null;
}

export type ApplicationInput = {
  name: string;
  email: string;
  motivation: string;
  adult: boolean;
  privacy: boolean;
};

/** Why the sign-up form cannot be sent yet, or null when it can. */
export function applicationProblem(a: ApplicationInput): string | null {
  if (a.name.trim().length < 2) return "Vul je naam in.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.email.trim())) return "Vul een geldig e-mailadres in.";
  if (a.motivation.trim().length < 10) return "Vertel in een paar zinnen waarom je dit wilt doen.";
  if (!a.adult) return "Klantenzoeker worden kan vanaf 18 jaar.";
  if (!a.privacy) return "Vink aan dat je de privacyverklaring hebt gelezen.";
  return null;
}

/** The rules every klantenzoeker agrees to. Shown on the website and in the portal. */
export const PARTNER_RULES = [
  "Je benadert alleen organisaties: scholen, gemeenten, jongerenwerk en hulpverlening. Nooit jongeren of ouders zelf.",
  "Je geeft alleen iemand door die weet dat CeritaProject contact opneemt.",
  "Je belooft geen prijzen, kortingen of afspraken. Dat doet CeritaProject zelf in het gesprek.",
  "Je bent eerlijk over wie je bent: iemand die voor CeritaProject kennismakingen regelt, op commissiebasis.",
  "Je gaat zorgvuldig om met de gegevens van je contactpersonen en deelt ze met niemand anders.",
  "Je stuurt geen spam: geen massamails en geen berichten aan mensen die nee hebben gezegd.",
] as const;

/** Practical tips in the portal, also shown on the website. */
export const PARTNER_TIPS = [
  {
    title: "Begin bij je eigen netwerk",
    text: "Ken je iemand die op een school, bij een gemeente of in het jongerenwerk werkt? Daar is de drempel het laagst. Vraag of ze open staan voor een korte kennismaking.",
  },
  {
    title: "Zoek de juiste persoon",
    text: "Op scholen zijn dat vaak de zorgcoördinator, de mentorcoördinator of de teamleider. Bij een gemeente: de beleidsmedewerker jeugd. Kijk op hun website of LinkedIn.",
  },
  {
    title: "Zo begin je het gesprek",
    text: "‘Ik werk samen met CeritaProject, een veilige app en lessen over mentaal welzijn voor jongeren. Zou u open staan voor een kennismaking van twintig minuten?’ Kort en eerlijk werkt het best.",
  },
  {
    title: "Vertel wat het oplevert",
    text: "Mentorlessen over gevoelens, pesten en zelfvertrouwen, met dia's en een handleiding. En een app waarin jongeren veilig verhalen lezen en elkaar steunen, in hun eigen leeftijdsgroep.",
  },
  {
    title: "Een nee is ook goed",
    text: "Niet nu? Bedank ze en noteer het als geen interesse. Probeer het over een half jaar gerust nog eens.",
  },
  {
    title: "Geef het meteen door",
    text: "Heeft iemand ja gezegd? Geef het direct door in je portaal, met een moment dat de contactpersoon kan. Wie het eerst doorgeeft, krijgt de commissie.",
  },
] as const;
