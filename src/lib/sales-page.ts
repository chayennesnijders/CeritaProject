/**
 * The central sales page (/voor-organisaties): one page for the lesson packages, sold as CeritaStudio,
 * with its own entrance per audience. Each entrance is its own screen (?voor=…), so a visitor reads only what fits them.
 * Klantenzoekers share the page with their code (?code=…); the intake button then carries it along.
 * Never prices: those follow in the conversation.
 */
import { normalizeRefCode, packagesFor, salesFaq, type Market } from "@/lib/partner";

/** The name and promise the lesson packages are sold under. The CeritaProject app is an optional extra. */
export const SALES_BRAND = {
  name: "CeritaStudio Lessen",
  tagline: "Lessen die aansluiten bij de leefwereld van jongeren.",
  intro:
    "Actueel, interactief lesmateriaal voor professionals die jongeren begeleiden in hun persoonlijke, sociale en maatschappelijke ontwikkeling.",
} as const;

/**
 * How many lessons are free to try (lessons.is_free). Keep this equal to the number of free lessons
 * in Beheer → Lessen, because the page promises it.
 */
export const FREE_TRIAL_COUNT = 3;

export type AudienceId = "scholen" | "jongerenwerk" | "professionals" | "jeugdzorg";

export type Audience = {
  id: AudienceId;
  emoji: string;
  label: string;
  /** The one line under the label on the start screen. */
  focus: string;
  short: string;
  market: Market;
  title: string;
  text: string;
  gets: { emoji: string; title: string; text: string }[];
  steps: [string, string][];
  note?: string;
};

/** The optional extra, the same for every audience. */
const APP_EXTRA = {
  emoji: "📱",
  title: "Optioneel: de app voor jongeren",
  text: "Het lesmateriaal werkt op zichzelf. Wilt u meer? De CeritaProject-app geeft jongeren een veilige plek, in hun eigen leeftijdsgroep. U ziet niets van wat ze schrijven.",
};

const STEPS = (who: string, start: string): [string, string][] => [
  ["Gratis proberen", `Bekijk ${FREE_TRIAL_COUNT} gratis proeflessen, zonder aankoopverplichting.`],
  ["Intake en voorstel", `Vijf korte vragen en een voorstel dat past bij het aantal ${who}. Per maand of per jaar.`],
  ["Aan de slag", start],
];

export const AUDIENCES: Audience[] = [
  {
    id: "scholen",
    emoji: "🏫",
    label: "Scholen",
    focus: "Mentorlessen en burgerschap",
    short: "Basisschool (groep 7/8), middelbare school, mbo, praktijkonderwijs en speciaal onderwijs",
    market: "onderwijs",
    title: "Lessen voor het mentoruur en burgerschap",
    text: "Actuele, interactieve lessen die aansluiten bij wat jongeren nu bezighoudt. Uw mentoren pakken ze zo op, zonder lang voorbereiden.",
    gets: [
      {
        emoji: "🧑‍🏫",
        title: "Mentorlessen",
        text: "Dia's met aantekeningen, een handleiding en werkbladen. Een les past in één lesuur.",
      },
      {
        emoji: "🎓",
        title: "Accounts voor mentoren",
        text: "Met één schoolcode maakt elke mentor een account en ziet de lessen voor zijn of haar klassen.",
      },
      APP_EXTRA,
    ],
    steps: STEPS("mentoren", "U krijgt een schoolcode. Mentoren maken een account en beginnen meteen."),
    note: "De app is voor jongeren vanaf 13 jaar. Basisscholen (groep 7/8) gebruiken alleen het lesmateriaal.",
  },
  {
    id: "jongerenwerk",
    emoji: "🤝",
    label: "Jongerenorganisaties",
    focus: "Workshops en groepsactiviteiten",
    short: "Jongerenwerk, buurthuizen, sport- en jeugdverenigingen en gemeenten",
    market: "welzijn",
    title: "Workshops en groepsactiviteiten",
    text: "Kant-en-klaar materiaal voor een vaste groep of een losse inloopavond, over gevoelens, vriendschap en zelfvertrouwen.",
    gets: [
      {
        emoji: "🧩",
        title: "Workshops en activiteiten",
        text: "Uitleg, gespreksvragen en werkbladen. Elke activiteit staat op zichzelf, dus ook los te gebruiken.",
      },
      {
        emoji: "👥",
        title: "Accounts voor begeleiders",
        text: "Met één code maakt elke jongerenwerker een account. Van een klein team tot tientallen begeleiders.",
      },
      APP_EXTRA,
    ],
    steps: STEPS("begeleiders en locaties", "U krijgt een code. Begeleiders maken een account en beginnen meteen."),
  },
  {
    id: "professionals",
    emoji: "🧑‍⚕️",
    label: "Professionals",
    focus: "Coaches en psychologen",
    short: "Psychologen- en therapiepraktijken en coaches die alleen of met z'n tweeën werken",
    market: "welzijn",
    title: "Materiaal voor uw gesprekken met jongeren",
    text: "Werkbladen en oefeningen om met jongeren over gevoelens te praten, in een gesprek of als huiswerk.",
    gets: [
      {
        emoji: "📝",
        title: "Werkbladen en oefeningen",
        text: "Om samen met een jongere te gebruiken, of mee te geven tussen de afspraken door.",
      },
      {
        emoji: "🔑",
        title: "Eén of twee accounts",
        text: "Een klein pakket voor één of twee mensen. U betaalt niet voor plekken die u niet gebruikt.",
      },
      APP_EXTRA,
    ],
    steps: STEPS("begeleiders", "U krijgt een code, maakt een account en kunt meteen beginnen."),
  },
  {
    id: "jeugdzorg",
    emoji: "🌱",
    label: "Jeugdzorg en welzijn",
    focus: "Begeleiding en ontwikkeling",
    short: "Jeugdzorgorganisaties, maatschappelijk werk en welzijnsorganisaties",
    market: "welzijn",
    title: "Materiaal voor begeleiding en ontwikkeling",
    text: "Interactief materiaal om met jongeren te werken aan hun persoonlijke en sociale ontwikkeling, één op één of in een groep.",
    gets: [
      {
        emoji: "🧭",
        title: "Begeleidingsmateriaal",
        text: "Oefeningen, gespreksvragen en werkbladen, te gebruiken in een gesprek of in een groep.",
      },
      {
        emoji: "👥",
        title: "Accounts voor begeleiders",
        text: "Met één code maakt elke begeleider een account, per team of voor de hele organisatie.",
      },
      APP_EXTRA,
    ],
    steps: STEPS("begeleiders en teams", "U krijgt een code. Begeleiders maken een account en beginnen meteen."),
  },
];

export const audienceById = (id: string | null | undefined) =>
  AUDIENCES.find((a) => a.id === id) ?? null;

/** The packages that fit an audience: professionals see the small one first. */
export function audiencePackages(a: Audience) {
  const all = packagesFor(a.market);
  if (a.id === "professionals") return all.filter((p) => p.id === "solo" || p.id === "start");
  if (a.id === "jongerenwerk" || a.id === "jeugdzorg") return all.filter((p) => p.id !== "solo");
  return all;
}

export const audienceFaq = (a: Audience) => salesFaq(a.market);

/** The intake link from the sales page, with the klantenzoeker's code when there is one. */
export function intakeHref(code?: string | null) {
  const c = normalizeRefCode(code);
  return c ? `/intake?code=${c}` : "/intake";
}

/** The free trial lessons, with the klantenzoeker's code so the trial sign-up remembers it. */
export function lessonsHref(code?: string | null) {
  const c = normalizeRefCode(code);
  return c ? `/lessen?ref=${c}` : "/lessen";
}

/** The sales page a klantenzoeker shares: always with their code, never their account id. */
export function salesLinkFor(code: string | null | undefined, audience?: AudienceId) {
  const q = new URLSearchParams();
  const c = normalizeRefCode(code);
  if (audience) q.set("voor", audience);
  if (c) q.set("code", c);
  const s = q.toString();
  return `https://ceritaproject.nl/voor-organisaties${s ? `?${s}` : ""}`;
}

/** The central message and the three selling points (shown to klantenzoekers under Materiaal). */
export const SALES_MESSAGE = {
  line: "Lessen die aansluiten bij de leefwereld van jongeren.",
  sub: "Niet alleen theorie, maar herkenbare onderwerpen die jongeren echt bezighouden.",
  points: [
    { emoji: "⚡", title: "Direct inzetbaar", text: "Presentaties, werkbladen en handleidingen staan klaar." },
    { emoji: "🆕", title: "Actueel", text: "Elke maand vier nieuwe lessen." },
    { emoji: "🫶", title: "Samen met jongeren", text: "Hun leefwereld en ideeën bepalen mee welke onderwerpen aan bod komen." },
  ],
  trial: `De ${FREE_TRIAL_COUNT} gratis proeflessen zijn de kennismaking. Een betaalde licentie geeft toegang tot het doorlopende lesaanbod.`,
} as const;

/** The CeritaStudio Partner Playbook: seven steps from choosing a market to the commission. */
export const PLAYBOOK = [
  { emoji: "🎯", title: "Kies je markt", text: "Onderwijs, jongerenorganisaties, professionals of jeugdzorg en welzijn." },
  { emoji: "🔎", title: "Zoek organisaties", text: "Via hun website, openbare contactgegevens en je professionele netwerk. Nooit via jongeren of ouders." },
  { emoji: "🧾", title: "Claim je klant", text: "Stuur je eigen link: wie via jouw link de intake doet, staat meteen bij jou. Zegt iemand in een gesprek ja? Geef hem dan meteen door bij Doorgeven. Wie het eerst doorgeeft, krijgt de klant." },
  { emoji: "✉️", title: "Benader de organisatie", text: "Gebruik het bericht dat bij hen past (hieronder) en je eigen link. Zeg eerlijk dat je namens CeritaStudio contact opneemt." },
  { emoji: "🎬", title: "Laat het zien", text: `Wijs op de ${FREE_TRIAL_COUNT} gratis proeflessen en de verkooppagina. In een gesprek laat je de lessen zien met de demo.` },
  { emoji: "📈", title: "Volg je klant", text: "In je portaal zie je de status: doorgegeven, afspraak gepland, gesprek gehad, klant geworden." },
  { emoji: "💶", title: "Ontvang je commissie", text: "Na een verkoop die de school echt heeft betaald, verwerken wij je commissie volgens de partnervoorwaarden." },
] as const;

/** A ready message per audience, with the klantenzoeker's own link. No prices, no promised effects. */
export function salesMessage(audience: AudienceId, name: string, link: string) {
  const intro: Record<AudienceId, string[]> = {
    scholen: [
      "Ik wil jullie graag kennis laten maken met CeritaStudio.",
      "",
      "CeritaStudio ontwikkelt actuele, interactieve lessen die aansluiten bij de leefwereld van jongeren. Denk aan onderwerpen zoals zelfvertrouwen, groepsdruk, sociale media, relaties en mentale gezondheid.",
      "",
      "Docenten krijgen toegang tot kant-en-klare lessen met presentaties, werkbladen en handleidingen.",
      "",
      `Er zijn op dit moment ${FREE_TRIAL_COUNT} gratis proeflessen voor verschillende leeftijdsgroepen.`,
      "",
      "Zouden jullie het interessant vinden om vrijblijvend kennis te maken met het lesplatform?",
    ],
    jongerenwerk: [
      "Ik kwam jullie organisatie tegen en wil graag CeritaStudio onder de aandacht brengen.",
      "",
      "CeritaStudio ontwikkelt interactieve lessen en activiteiten voor professionals die met jongeren werken. De onderwerpen sluiten aan bij wat jongeren echt meemaken, zoals groepsdruk, eenzaamheid, identiteit, vriendschappen en zelfvertrouwen.",
      "",
      "Het materiaal kan worden ingezet tijdens groepsbijeenkomsten, workshops en andere begeleidingsactiviteiten.",
      "",
      `Er zijn ${FREE_TRIAL_COUNT} gratis proeflessen om het platform vrijblijvend te ontdekken.`,
      "",
      "Zou dit interessant kunnen zijn voor jullie organisatie?",
    ],
    professionals: [
      "Graag breng ik CeritaStudio onder jullie aandacht.",
      "",
      "CeritaStudio biedt professionals die met jongeren werken actuele lessen en reflectiemateriaal over onderwerpen die aansluiten bij de leefwereld van jongeren.",
      "",
      "Het materiaal bestaat uit presentaties, opdrachten en handleidingen voor begeleiders, en kan aanvullend worden ingezet binnen passende begeleiding.",
      "",
      `Er zijn ${FREE_TRIAL_COUNT} gratis proeflessen beschikbaar.`,
      "",
      "Misschien is dit een interessante aanvulling op jullie werk.",
    ],
    jeugdzorg: [
      "Graag breng ik CeritaStudio onder jullie aandacht.",
      "",
      "CeritaStudio ontwikkelt interactief materiaal voor begeleiders die jongeren helpen in hun persoonlijke en sociale ontwikkeling, over onderwerpen zoals zelfvertrouwen, vriendschappen, identiteit en mentale gezondheid.",
      "",
      "Het materiaal bestaat uit presentaties, opdrachten en handleidingen, en kan één op één of in een groep worden ingezet.",
      "",
      `Er zijn ${FREE_TRIAL_COUNT} gratis proeflessen om het vrijblijvend te ontdekken.`,
      "",
      "Zou dit interessant kunnen zijn voor jullie organisatie?",
    ],
  };
  return ["Goedemiddag,", "", ...intro[audience], "", `Meer informatie: ${link}`, "", "Hartelijke groet,", name].join("\n");
}

/** The pilot campaign targets the owner watches each week (experimental, not promised). */
export const CAMPAIGN_TARGETS = [
  { id: "partners", emoji: "💼", label: "Actieve partners", target: 5 },
  { id: "opdrachten", emoji: "📋", label: "Opdrachten aangemaakt", target: 20 },
  { id: "aangenomen", emoji: "🤝", label: "Opdrachten aangenomen", target: 10 },
  { id: "demo", emoji: "🎬", label: "Kennismakingen", target: 8 },
  { id: "klanten", emoji: "🎉", label: "Betalende organisaties", target: 5 },
] as const;
export type CampaignId = (typeof CAMPAIGN_TARGETS)[number]["id"];

/** The campaign numbers from the data the admin already loads. */
export function campaignNumbers(d: {
  partners: readonly { active: boolean }[];
  leads: readonly { status: string; brand: string }[];
  assignments: readonly { status: string; assigned_at?: string | null }[];
  accepted: number;
}): Record<CampaignId, number> {
  const leads = d.leads.filter((l) => l.brand === "project");
  return {
    partners: d.partners.filter((p) => p.active).length,
    opdrachten: d.assignments.length,
    aangenomen: d.accepted,
    demo: leads.filter((l) => ["afspraak", "gesprek_gehad", "licentie"].includes(l.status)).length,
    klanten: leads.filter((l) => l.status === "licentie").length,
  };
}
