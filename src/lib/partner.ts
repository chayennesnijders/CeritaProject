/**
 * Klantenzoekers: people of 18+ who, from home, find customers and earn a commission: schools and
 * organisations for CeritaProject's licences (monthly or yearly), and businesses for CeritaStudio's
 * deals (a website or app) and monthly services. They have their own account type
 * (profiles.is_partner, set only through become_partner(code) with the code from the approval mail).
 * Like teachers they have no birthdate, so they never reach groups, chats, profiles or CeritaBuddy.
 */

/** The code from the approval mail, remembered between the login page and the next step. */
export const PARTNER_CODE_KEY = "cerita-klantenzoeker-code";

/** Pages a klantenzoeker may open in the app. Everything else is for young people. */
export const PARTNER_PAGES = ["/home", "/klantenzoeken", "/profiel"] as const;
export const partnerMayOpen = (path: string) =>
  PARTNER_PAGES.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * The brands in partner_leads.brand. 'project' is the lesson packages, sold under the name CeritaStudio
 * (the CeritaProject app is an optional extra); 'studio' is the old websites-and-apps deals, which
 * klantenzoekers no longer sell (update-86) but older leads still carry.
 */
export const BRANDS = {
  project: {
    emoji: "📚",
    name: "CeritaStudio Lessen",
    what: "Lespakketten met een licentie per maand of per jaar, voor iedereen die jongeren begeleidt. De CeritaProject-app kan erbij.",
    who: "Scholen, jongerenorganisaties, jeugdzorg en professionals",
  },
  studio: {
    emoji: "🎨",
    name: "Websites en apps (oud)",
    what: "Deals voor ondernemers en organisaties, zoals een website of app en maandelijkse diensten.",
    who: "Ondernemers, bedrijven, stichtingen en verenigingen",
  },
} as const;
export type Brand = keyof typeof BRANDS;
/**
 * Brands a klantenzoeker can pass on customers for now: only CeritaProject's lesson packages
 * (update-86). CeritaStudio stays in BRANDS so older leads still show their brand.
 */
export const PARTNER_BRANDS = ["project"] as const satisfies readonly Brand[];
export const isPartnerBrand = (b: string): b is (typeof PARTNER_BRANDS)[number] =>
  (PARTNER_BRANDS as readonly string[]).includes(b);
export const isBrand = (b: string): b is Brand => b in BRANDS;
export const brandName = (b: string) => (isBrand(b) ? BRANDS[b].name : "CeritaStudio Lessen");

/**
 * The two markets for the lesson packages (update-88). The sales story differs: a school buys material
 * for mentor lessons, a youth or welfare organisation looks for material for group activities.
 */
export const MARKETS = {
  onderwijs: {
    emoji: "🏫",
    label: "Onderwijs",
    who: "Scholen: basisschool, middelbare school, mbo, praktijkonderwijs en speciaal onderwijs",
    pitch: "kant-en-klare lessen voor het mentoruur",
    users: "mentoren en docenten",
  },
  welzijn: {
    emoji: "🤝",
    label: "Jeugd en welzijn",
    who: "Jongerenwerk, jeugdzorg, praktijken, coaches, buurthuizen en verenigingen",
    pitch: "kant-en-klare activiteiten voor groepen jongeren",
    users: "begeleiders en jongerenwerkers",
  },
} as const;
export type Market = keyof typeof MARKETS;
export const isMarket = (m: string | null | undefined): m is Market => !!m && m in MARKETS;

/**
 * Who a klantenzoeker may pass on: organisations and businesses, never young people, parents or other
 * private persons. Lesson-package customers belong to one of the two MARKETS.
 */
export const ORG_TYPES = [
  { id: "po", label: "Basisschool (groep 7/8)", brand: "project", market: "onderwijs" },
  { id: "vo", label: "Middelbare school", brand: "project", market: "onderwijs" },
  { id: "mbo", label: "Mbo", brand: "project", market: "onderwijs" },
  { id: "pro", label: "Praktijkonderwijs", brand: "project", market: "onderwijs" },
  { id: "so", label: "Speciaal onderwijs", brand: "project", market: "onderwijs" },
  { id: "hbo", label: "Hbo of universiteit", brand: "project", market: "onderwijs" },
  { id: "jongerenwerk", label: "Jongerenwerk", brand: "project", market: "welzijn" },
  { id: "zorg", label: "Jeugdzorg of hulpverlening", brand: "project", market: "welzijn" },
  { id: "praktijk", label: "Psychologen- of therapiepraktijk", brand: "project", market: "welzijn" },
  { id: "coach", label: "Coach of begeleider", brand: "project", market: "welzijn" },
  { id: "buurthuis", label: "Buurthuis of maatschappelijke organisatie", brand: "project", market: "welzijn" },
  { id: "vereniging", label: "Sport- of jeugdvereniging", brand: "project", market: "welzijn" },
  { id: "gemeente", label: "Gemeente", brand: "project", market: "welzijn" },
  { id: "anders", label: "Andere organisatie", brand: "project", market: "welzijn" },
  { id: "ondernemer", label: "Ondernemer of zzp'er", brand: "studio", market: null },
  { id: "mkb", label: "Mkb-bedrijf", brand: "studio", market: null },
  { id: "stichting", label: "Stichting of vereniging", brand: "studio", market: null },
  { id: "bedrijf", label: "Ander bedrijf of organisatie", brand: "studio", market: null },
] as const;
export type OrgType = (typeof ORG_TYPES)[number]["id"];
export const orgTypesFor = (brand: Brand) => ORG_TYPES.filter((t) => t.brand === brand);
export const orgTypesForMarket = (market: Market) => ORG_TYPES.filter((t) => t.market === market);
export const orgTypeLabel = (id: string) =>
  ORG_TYPES.find((t) => t.id === id)?.label ?? "Organisatie";
/** The market of a kind of organisation; null for CeritaStudio's old kinds or unknown ones. */
export const marketOf = (orgType: string): Market | null =>
  ORG_TYPES.find((t) => t.id === orgType)?.market ?? null;

/** What was agreed with a customer (set by admins). */
export const DEALS = {
  maand: { label: "Licentie per maand", brand: "project" },
  jaar: { label: "Licentie per jaar", brand: "project" },
  project: { label: "Project (bijv. website of app)", brand: "studio" },
  maandelijks: { label: "Maandelijkse dienst", brand: "studio" },
  project_maandelijks: { label: "Project + maandelijkse dienst", brand: "studio" },
} as const;
export type Deal = keyof typeof DEALS;
export const dealLabel = (d: string | null | undefined) =>
  d && d in DEALS ? DEALS[d as Deal].label : null;

/** Where a passed-on customer stands. Only admins change it. */
export const LEAD_STATUS = {
  nieuw: { emoji: "📥", label: "Doorgegeven", hint: "We kijken ernaar en nemen contact op." },
  afspraak: { emoji: "📅", label: "Afspraak gepland", hint: "Er staat een kennismaking gepland." },
  gesprek_gehad: { emoji: "🤝", label: "Gesprek gehad", hint: "Het gesprek is geweest." },
  licentie: { emoji: "🎉", label: "Klant geworden", hint: "Ze zijn klant geworden!" },
  geen_interesse: { emoji: "🙅", label: "Geen interesse", hint: "Nu niet. Dat hoort erbij." },
  dubbel: { emoji: "🔁", label: "Al bekend", hint: "Deze klant kenden we al." },
} as const;
export type LeadStatus = keyof typeof LEAD_STATUS;
export const leadStatus = (s: string) => LEAD_STATUS[s as LeadStatus] ?? LEAD_STATUS.nieuw;

/** "€ 25,00", or "volgt binnenkort" while the owner has not set an amount yet. */
export function amountLabel(n: number | null | undefined) {
  if (n == null) return "volgt binnenkort";
  return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(n);
}

export type PartnerSettings = {
  per_appointment: number | null;
  lead_percent?: number | null;
  self_percent?: number | null;
  sales_percent?: number | null;
  project_monthly: string | null;
  project_yearly: string | null;
  studio_deal: string | null;
  studio_monthly: string | null;
};

const text = (t: string | null | undefined) => (t && t.trim() ? t.trim() : "volgt binnenkort");

/**
 * Who made the sale (partner_leads.sale_type, set by admins, update-87): the klantenzoeker brought the
 * customer in and we sold ("lead", 10%), or they sold it themselves ("zelf", 20%).
 */
export const SALE_TYPES = {
  lead: {
    emoji: "🤝",
    label: "Lead aangebracht",
    hint: "Jij bracht de klant aan, wij deden de verkoop",
    defaultPercent: 10,
  },
  zelf: {
    emoji: "🏆",
    label: "Zelf verkocht",
    hint: "Jij hebt de verkoop zelf rond gemaakt",
    defaultPercent: 20,
  },
} as const;
export type SaleType = keyof typeof SALE_TYPES;
/**
 * Since update-92 commission goes per role: the leadpartner (found the customer) and the salespartner
 * (sold it) each get their percentage; one person doing both gets both. Only a lead: nothing yet.
 */
export const ROLE_PERCENT = { lead: 10, sales: 10 } as const;
export const PAYOUT_ROLES = {
  lead: { emoji: "🔎", label: "Leadpartner" },
  sales: { emoji: "🤝", label: "Salespartner" },
  beide: { emoji: "⭐", label: "Gevonden én verkocht" },
} as const;
/** The commission lines one payment makes (mirrors admin_add_payment in update-92). */
export function paymentSplit(
  lead: { partner_id: string; sales_partner_id: string | null; lead_share: boolean },
  s?: Pick<PartnerSettings, "lead_percent" | "sales_percent"> | null,
) {
  const lp = s?.lead_percent ?? ROLE_PERCENT.lead;
  const sp = s?.sales_percent ?? ROLE_PERCENT.sales;
  if (lead.lead_share && lead.sales_partner_id === lead.partner_id)
    return [{ role: "beide" as const, partner: lead.partner_id, percent: lp + sp }];
  return [
    ...(lead.lead_share ? [{ role: "lead" as const, partner: lead.partner_id, percent: lp }] : []),
    ...(lead.sales_partner_id ? [{ role: "sales" as const, partner: lead.sales_partner_id, percent: sp }] : []),
  ];
}
export const isSaleType = (t: string | null | undefined): t is SaleType => !!t && t in SALE_TYPES;

/** The percentage for a kind of sale, from partner_settings (10% and 20% until changed). */
export function salePercent(type: SaleType, s?: Pick<PartnerSettings, "lead_percent" | "self_percent"> | null) {
  const set = type === "lead" ? s?.lead_percent : s?.self_percent;
  return set ?? SALE_TYPES[type].defaultPercent;
}

/** The commission on what the school paid, rounded to cents (the database does the same). */
export function commissionFor(base: number, percent: number) {
  return Math.round(base * percent) / 100;
}

/**
 * An amount as people type it: "1.499,50", "1499,50", "1499.50", "€ 1.499" all work. Null when it is
 * empty or no amount of 0 or more.
 */
export function parseAmount(input: string): number | null {
  const raw = input.trim().replace(/[€\s]/g, "");
  if (!raw) return null;
  const plain =
    raw.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(raw)
      ? raw.replace(/\./g, "").replace(",", ".")
      : raw;
  const n = Number(plain);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

/** "10%", "12,5%". */
export const percentLabel = (n: number) => `${String(n).replace(".", ",")}%`;

/** What the commission is, from partner_settings. Empty amounts say "volgt binnenkort". */
export function commissionLines(s: PartnerSettings | null | undefined) {
  const lead = s?.lead_percent ?? ROLE_PERCENT.lead;
  const sales = s?.sales_percent ?? ROLE_PERCENT.sales;
  return {
    project: [
      { emoji: "🔎", label: "Leadpartner: jij vond de klant", value: `${percentLabel(lead)} van wat de school betaalt` },
      { emoji: "🤝", label: "Salespartner: jij verkocht", value: `${percentLabel(sales)} van wat de school betaalt` },
      {
        emoji: "⭐",
        label: "Allebei: jij vond én verkocht de klant",
        value: `${percentLabel(lead + sales)} van wat de school betaalt`,
      },
      {
        emoji: "📅",
        label: "Per kennismakingsgesprek dat doorgaat",
        value: amountLabel(s?.per_appointment),
      },
    ],
    studio: [
      {
        emoji: "🤝",
        label: "Per deal (bijvoorbeeld een website of app)",
        value: text(s?.studio_deal),
      },
      { emoji: "🔁", label: "Per maandelijkse dienst", value: text(s?.studio_monthly) },
    ],
  };
}

export type PayoutLine = {
  amount: number;
  paid_at: string | null;
  school_paid_at?: string | null;
  cancelled_at?: string | null;
};

/**
 * Where a commission line stands: it only counts once the school has paid ("definitief"), can then be
 * paid out ("uitbetaald"), and a cancellation or refund makes it "vervallen".
 */
export const PAYOUT_STATE = {
  wacht: { emoji: "⏳", label: "Wacht op betaling school" },
  definitief: { emoji: "✅", label: "Definitief" },
  uitbetaald: { emoji: "💸", label: "Uitbetaald" },
  vervallen: { emoji: "✖️", label: "Vervallen" },
} as const;
export type PayoutState = keyof typeof PAYOUT_STATE;
export function payoutState(p: PayoutLine): PayoutState {
  if (p.cancelled_at) return "vervallen";
  if (p.paid_at) return "uitbetaald";
  return p.school_paid_at ? "definitief" : "wacht";
}

/**
 * Totals for the portal: earned (only lines the school paid for and that did not lapse), on the way
 * (waiting for the school), paid out, and what is still to come. Paid out and later cancelled makes
 * `open` negative: that is settled with the next payout.
 */
export function earnings(payouts: readonly PayoutLine[], leads: readonly { status: string }[] = []) {
  let earned = 0;
  let paid = 0;
  let pending = 0;
  for (const p of payouts) {
    if (p.paid_at) paid += p.amount;
    if (p.cancelled_at) continue;
    if (p.school_paid_at) earned += p.amount;
    else pending += p.amount;
  }
  const counts: Record<string, number> = {};
  for (const l of leads) counts[l.status] = (counts[l.status] ?? 0) + 1;
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    earned: round(earned),
    paid: round(paid),
    open: round(earned - paid),
    pending: round(pending),
    counts,
  };
}

/** The WhatsApp group link and a chat link to the owner, only when they look right. */
export function whatsappLinks(
  s: { whatsapp_group?: string | null; owner_whatsapp?: string | null } | null | undefined,
) {
  const group =
    s?.whatsapp_group && /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/.test(s.whatsapp_group)
      ? s.whatsapp_group
      : null;
  const digits = (s?.owner_whatsapp ?? "").replace(/\D/g, "");
  return { group, owner: /^[0-9]{9,15}$/.test(digits) ? `https://wa.me/${digits}` : null };
}

/** A Dutch mobile number like 06 12345678 as WhatsApp wants it (31612345678); other input as digits. */
export function waNumber(input: string) {
  const d = input.replace(/\D/g, "");
  if (/^06\d{8}$/.test(d)) return `31${d.slice(1)}`;
  if (/^00\d+$/.test(d)) return d.slice(2);
  return d;
}

export type LeadInput = {
  brand: string;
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
  if (!isPartnerBrand(l.brand))
    return "Je geeft alleen scholen en organisaties door voor de lespakketten.";
  if (l.organisation.trim().length < 2) return "Vul de naam van de organisatie of het bedrijf in.";
  if (!orgTypesFor(l.brand).some((t) => t.id === l.org_type))
    return "Kies wat voor organisatie het is.";
  if (l.city.trim().length < 2) return "Vul de plaats in.";
  if (l.contact_name.trim().length < 2) return "Vul de naam van je contactpersoon in.";
  const email = l.contact_email.trim();
  if (!email && !l.contact_phone.trim())
    return "Vul een e-mailadres of telefoonnummer van de contactpersoon in.";
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "Dit e-mailadres klopt niet.";
  if (!l.consent)
    return `Vink aan dat je contactpersoon weet dat CeritaStudio contact opneemt.`;
  return null;
}

export type ApplicationInput = {
  name: string;
  email: string;
  brands: string[];
  adult: boolean;
  privacy: boolean;
};

/** Why the sign-up form cannot be sent yet, or null when it can. */
export function applicationProblem(a: ApplicationInput): string | null {
  if (a.name.trim().length < 2) return "Vul je naam in.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.email.trim())) return "Vul een geldig e-mailadres in.";
  if (!a.brands.length || !a.brands.every(isBrand)) return "Kies waarmee je wilt verdienen.";
  if (!a.adult) return "Klantenzoeker worden kan vanaf 18 jaar.";
  if (!a.privacy) return "Vink aan dat je de privacyverklaring hebt gelezen.";
  return null;
}

/** The rules every klantenzoeker agrees to. Shown on the website and in the portal. */
export const PARTNER_RULES = [
  "Je benadert alleen scholen en organisaties. Nooit jongeren of ouders zelf.",
  "Je geeft alleen iemand door die weet dat CeritaStudio contact opneemt.",
  "Je belooft geen prijzen, kortingen of afspraken. Dat doen wij zelf in het gesprek.",
  "Je bent eerlijk over wie je bent: iemand die namens CeritaStudio op commissiebasis kennismakingen regelt.",
  "Je belooft geen resultaten of effecten van de lessen die nog niet zijn aangetoond.",
  "Je commissie gaat over de licentieomzet die echt is ontvangen, zonder btw, kortingen en terugbetalingen.",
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
    title: "Ken je markt",
    text: "Een school zoekt lessen voor het mentoruur. Jongerenwerk, jeugdzorg of een vereniging zoekt activiteiten voor groepen. Kies bij Materiaal de juiste markt, dan krijg je het goede verhaal.",
  },
  {
    title: "Zoek de juiste persoon",
    text: "Op scholen zijn dat vaak de zorgcoördinator, de mentorcoördinator of de teamleider. In jongerenwerk en jeugdzorg: de teamleider of coördinator. Bij een praktijk: de eigenaar. Bij een gemeente: de beleidsmedewerker jeugd.",
  },
  {
    title: "Zo begin je het gesprek",
    text: "Voor een school: ‘Ik werk samen met CeritaStudio: actueel lesmateriaal over de leefwereld van jongeren. Zou u open staan voor een kennismaking van twintig minuten?’ Kort en eerlijk werkt het best.",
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
    title: "Stuur je intakelink of code",
    text: "Wil een school meer weten? Stuur je eigen intakelink of geef je code (bij Doorgeven). Ze beantwoorden vijf korte vragen en staan dan vanzelf bij jouw klanten.",
  },
  {
    title: "Geef het meteen door",
    text: "Heeft iemand ja gezegd? Geef het direct door in je portaal, met een moment dat de contactpersoon kan. Wie het eerst doorgeeft, krijgt de commissie.",
  },
] as const;

/** A klantenzoeker's own code (partners.ref_code), however it is typed: "sara 7k2p" → "SARA-7K2P". */
export function normalizeRefCode(input: string | null | undefined): string | null {
  const plain = (input ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return plain.length === 8 ? `${plain.slice(0, 4)}-${plain.slice(4)}` : null;
}

/**
 * The intake link a klantenzoeker shares: always with their code, never their account id. Only while a
 * code is missing (before update-86 ran) the old ?via= link is the fallback.
 */
export function intakeLinkFor(refCode: string | null | undefined, uid: string) {
  const code = normalizeRefCode(refCode);
  return code
    ? `https://ceritaproject.nl/intake?code=${code}`
    : `https://ceritaproject.nl/intake?via=${uid}`;
}

/** Revenue from customers that took a licence: what the schools pay (set by admins). */
export function revenueTotal(leads: readonly { status: string; revenue?: number | null }[]) {
  const sum = leads.reduce((n, l) => n + (l.status === "licentie" && l.revenue ? l.revenue : 0), 0);
  return Math.round(sum * 100) / 100;
}

/**
 * Sales material for the lesson packages, shown in the portal under Materiaal, per market. Never
 * prices: those follow in the conversation (PARTNER_RULES).
 */
export function licenseExplained(market: Market) {
  const m = MARKETS[market];
  return [
    {
      emoji: "📚",
      text:
        market === "onderwijs"
          ? "Een licentie geeft een school de mentorlessen: dia's, een handleiding en werkbladen."
          : "Een licentie geeft een organisatie kant-en-klare activiteiten voor groepen: uitleg, gespreksvragen en werkbladen.",
    },
    {
      emoji: "🔑",
      text: `Ze krijgen een code. Daarmee maken de ${m.users} een eigen account.`,
    },
    { emoji: "👥", text: "Per code mag een vast aantal mensen meedoen, passend bij het pakket." },
    {
      emoji: "📱",
      text: "Het lesmateriaal werkt op zichzelf. De CeritaProject-app voor jongeren kan erbij, maar hoeft niet.",
    },
    {
      emoji: "📅",
      text:
        market === "onderwijs"
          ? "Een licentie loopt per maand of per jaar (meestal tot 31 juli, het einde van het schooljaar)."
          : "Een licentie loopt per maand of per jaar. Per maand is handig om eerst te proberen.",
    },
  ];
}

/** The packages; each with the market(s) it fits and how many people can join (see TEACHER_LIMITS). */
export const PACKAGES = [
  {
    id: "solo",
    emoji: "🧑‍⚕️",
    name: "Pakket voor een praktijk of coach",
    who: "Eén of twee begeleiders, bijvoorbeeld een psychologenpraktijk.",
    why: "Klein en passend: je betaalt niet voor plekken die je niet gebruikt.",
    markets: ["welzijn"],
  },
  {
    id: "start",
    emoji: "🌱",
    name: "Startpakket",
    who: "Klein beginnen met een paar mentoren of begeleiders.",
    why: "Zo ervaren ze eerst zelf hoe het werkt.",
    markets: ["onderwijs", "welzijn"],
  },
  {
    id: "school",
    emoji: "👥",
    name: "Pakket voor een team of afdeling",
    who: "Een team, een afdeling of één locatie.",
    why: "Later uitbreiden kan altijd.",
    markets: ["onderwijs", "welzijn"],
  },
  {
    id: "breed",
    emoji: "🏢",
    name: "Pakket voor de hele school of organisatie",
    who: "Veel jongeren en meerdere teams of locaties, bijvoorbeeld tientallen jongerenwerkers.",
    why: "Samen kiezen welke klassen of groepen meedoen.",
    markets: ["onderwijs", "welzijn"],
  },
] as const;
export const packagesFor = (market: Market) =>
  PACKAGES.filter((p) => (p.markets as readonly string[]).includes(market));

/** Honest short answers to questions customers often ask, per market. */
export function salesFaq(market: Market) {
  const shared = [
    { q: "Wat kost het?", a: "Dat bespreken we in het gesprek, passend bij het pakket. Noem zelf geen prijs." },
    { q: "Moeten we de app voor jongeren ook nemen?", a: "Nee. Het lesmateriaal werkt op zichzelf. De CeritaProject-app kan erbij als dat past." },
    { q: "Is de app veilig voor jongeren?", a: "Ja. Jongeren zitten alleen bij hun eigen leeftijdsgroep, gemene woorden worden verborgen en er zijn coaches en moderatoren." },
    { q: `Zien ${MARKETS[market].users} wat jongeren in de app doen?`, a: "Nee. Ze zien alleen de lessen en activiteiten, nooit de berichten of profielen van jongeren." },
  ];
  return market === "onderwijs"
    ? [
        ...shared,
        { q: "Hoeveel tijd kost het de mentor?", a: "Elke les is kant-en-klaar, met dia's en een handleiding. Voorbereiden is kort." },
        { q: "Past het in het mentoruur?", a: "Ja, een les duurt ongeveer een lesuur en sluit aan bij burgerschap en sociaal-emotionele ontwikkeling." },
        { q: "Kunnen we eerst proberen?", a: "Ja, er zijn gratis proeflessen op ceritaproject.nl/lessen." },
      ]
    : [
        ...shared,
        { q: "Werkt het ook in een groep die niet elke week hetzelfde is?", a: "Ja. Elke activiteit staat op zichzelf, dus je kunt hem ook los gebruiken." },
        { q: "We zijn maar met één of twee mensen. Is dat te klein?", a: "Nee, daar is het pakket voor een praktijk of coach voor. Zo betaal je niet voor plekken die je niet gebruikt." },
        { q: "Kunnen we eerst proberen?", a: "Ja, er zijn gratis proeflessen op ceritaproject.nl/lessen." },
      ];
}

/** A ready message a klantenzoeker can send, with their own link, in the words of the market. */
export function pitchMessage(name: string, link: string, market: Market = "onderwijs") {
  const what =
    market === "onderwijs"
      ? "actuele, interactieve lessen die aansluiten bij de leefwereld van jongeren. Voor het mentoruur en burgerschap, met dia's en een handleiding."
      : "actueel, interactief materiaal voor workshops en groepsactiviteiten met jongeren, over gevoelens, vriendschap en zelfvertrouwen.";
  return [
    "Hallo,",
    "",
    `Mijn naam is ${name}. Ik werk samen met CeritaStudio: ${what}`,
    "",
    "Zou u open staan voor een kennismaking van twintig minuten? Via deze link leest u in een paar minuten wat het u oplevert en krijgt u na vijf korte vragen meteen een advies:",
    link,
    "",
    "Hartelijke groet,",
    name,
  ].join("\n");
}
