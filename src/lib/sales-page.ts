/**
 * The central sales page (/voor-organisaties): one page for the lesson packages, sold as CeritaStudio,
 * with its own entrance per audience. Each entrance is its own screen (?voor=…), so a visitor reads only what fits them.
 * Klantenzoekers share the page with their code (?code=…); the intake button then carries it along.
 * Never prices: those follow in the conversation.
 */
import { normalizeRefCode, packagesFor, salesFaq, type Market } from "@/lib/partner";

/** The name and promise the lesson packages are sold under. The CeritaProject app is an optional extra. */
export const SALES_BRAND = {
  name: "CeritaStudio",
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
