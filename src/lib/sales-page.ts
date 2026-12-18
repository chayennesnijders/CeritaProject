/**
 * The central sales page (/voor-organisaties): one page for the lesson packages with its own entrance
 * per audience. Each entrance is its own screen (?voor=…), so a visitor reads only what fits them.
 * Klantenzoekers share the page with their code (?code=…); the intake button then carries it along.
 * Never prices: those follow in the conversation.
 */
import { normalizeRefCode, packagesFor, salesFaq, type Market } from "@/lib/partner";

export type AudienceId = "scholen" | "jongerenwerk" | "professionals";

export type Audience = {
  id: AudienceId;
  emoji: string;
  label: string;
  short: string;
  market: Market;
  title: string;
  text: string;
  gets: { emoji: string; title: string; text: string }[];
  steps: [string, string][];
  note?: string;
};

export const AUDIENCES: Audience[] = [
  {
    id: "scholen",
    emoji: "🏫",
    label: "Scholen",
    short: "Basisschool (groep 7/8), middelbare school, mbo, praktijkonderwijs en speciaal onderwijs",
    market: "onderwijs",
    title: "Lessen voor het mentoruur",
    text: "Kant-en-klare lessen over gevoelens, pesten, zelfvertrouwen en meer. Uw mentoren pakken ze zo op, zonder lang voorbereiden.",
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
      {
        emoji: "📱",
        title: "De app voor leerlingen",
        text: "Een veilige plek met verhalen en coaches, in hun eigen leeftijdsgroep. Mentoren zien niets van wat leerlingen schrijven.",
      },
    ],
    steps: [
      ["Intake", "Vijf korte vragen, met meteen een advies. U kiest zelf of we mailen, appen of bellen."],
      ["Voorstel", "Een licentie die past bij het aantal mentoren. Per maand of per schooljaar."],
      ["Aan de slag", "U krijgt een schoolcode. Mentoren maken een account en beginnen meteen."],
    ],
    note: "De app is voor jongeren vanaf 13 jaar. Basisscholen (groep 7/8) krijgen alleen de lessen.",
  },
  {
    id: "jongerenwerk",
    emoji: "🤝",
    label: "Jongerenorganisaties",
    short: "Jongerenwerk, jeugdzorg, buurthuizen, sport- en jeugdverenigingen en gemeenten",
    market: "welzijn",
    title: "Activiteiten voor groepen jongeren",
    text: "Kant-en-klare groepsactiviteiten over gevoelens, vriendschap en zelfvertrouwen. Voor een vaste groep of een losse inloopavond.",
    gets: [
      {
        emoji: "🧩",
        title: "Groepsactiviteiten",
        text: "Uitleg, gespreksvragen en werkbladen. Elke activiteit staat op zichzelf, dus ook los te gebruiken.",
      },
      {
        emoji: "👥",
        title: "Accounts voor begeleiders",
        text: "Met één code maakt elke jongerenwerker of begeleider een account. Van een klein team tot tientallen begeleiders.",
      },
      {
        emoji: "📱",
        title: "De app voor jongeren",
        text: "Een veilige plek om op terug te vallen, ook tussen de activiteiten door. Begeleiders zien niets van wat jongeren schrijven.",
      },
    ],
    steps: [
      ["Intake", "Vijf korte vragen, met meteen een advies. U kiest zelf of we mailen, appen of bellen."],
      ["Voorstel", "Een licentie die past bij het aantal begeleiders en locaties. Per maand of per jaar."],
      ["Aan de slag", "U krijgt een code. Begeleiders maken een account en beginnen meteen."],
    ],
  },
  {
    id: "professionals",
    emoji: "🧑‍⚕️",
    label: "Professionals",
    short: "Psychologen- en therapiepraktijken, coaches en begeleiders die alleen of met z'n tweeën werken",
    market: "welzijn",
    title: "Materiaal voor uw gesprekken met jongeren",
    text: "Werkbladen en oefeningen om met jongeren over gevoelens te praten, en een veilige app waar ze tussen de afspraken door steun vinden.",
    gets: [
      {
        emoji: "📝",
        title: "Werkbladen en oefeningen",
        text: "Om samen met een jongere te gebruiken, of mee te geven als huiswerk.",
      },
      {
        emoji: "🔑",
        title: "Eén of twee accounts",
        text: "Een klein pakket voor één of twee mensen. U betaalt niet voor plekken die u niet gebruikt.",
      },
      {
        emoji: "📱",
        title: "De app voor jongeren",
        text: "Verhalen van leeftijdsgenoten, coaches en hulpnummers. U ziet niets van wat jongeren schrijven.",
      },
    ],
    steps: [
      ["Intake", "Vijf korte vragen. Kies bij 'Wie gaat ermee werken?' voor 'Alleen ik'."],
      ["Voorstel", "Een klein pakket voor één of twee begeleiders. Per maand of per jaar."],
      ["Aan de slag", "U krijgt een code, maakt een account en kunt meteen beginnen."],
    ],
  },
];

export const audienceById = (id: string | null | undefined) =>
  AUDIENCES.find((a) => a.id === id) ?? null;

/** The packages that fit an audience: professionals see the small one first. */
export function audiencePackages(a: Audience) {
  const all = packagesFor(a.market);
  if (a.id === "professionals") return all.filter((p) => p.id === "solo" || p.id === "start");
  if (a.id === "jongerenwerk") return all.filter((p) => p.id !== "solo");
  return all;
}

export const audienceFaq = (a: Audience) => salesFaq(a.market);

/** The intake link from the sales page, with the klantenzoeker's code when there is one. */
export function intakeHref(code?: string | null) {
  const c = normalizeRefCode(code);
  return c ? `/intake?code=${c}` : "/intake";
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
