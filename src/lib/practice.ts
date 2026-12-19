/**
 * The oefenportaal of the basistraining: four practice tasks with made-up data. Everything stays on the
 * screen; nothing is written to partner_leads, assignments or payouts, so no real lead or commission can
 * come from practice. Only "task done" is saved (complete_training_practice) for the progress bar.
 */
import { commissionFor } from "@/lib/partner";

export const PRACTICE_TASKS = [
  { id: "klant", emoji: "🧪", title: "Meld een nepklant aan", hint: "Oefen het doorgeven van een school." },
  { id: "opdracht", emoji: "📋", title: "Bekijk een voorbeeldopdracht", hint: "Zo ziet een opdracht eruit." },
  { id: "gesprek", emoji: "💬", title: "Oefen een verkoopgesprek", hint: "Kies steeds het beste antwoord." },
  { id: "commissie", emoji: "🧮", title: "Reken een commissie uit", hint: "Wat verdien je bij een verkoop?" },
] as const;
export type PracticeId = (typeof PRACTICE_TASKS)[number]["id"];
export const PRACTICE_IDS = PRACTICE_TASKS.map((t) => t.id);

/** A made-up assignment, the same shape as a real one. */
export const EXAMPLE_ASSIGNMENT = {
  orgType: "Middelbare school",
  city: "Oefenstad",
  province: "Zuid-Holland",
  ways: ["📞 Telefonisch", "🏫 Bezoek op locatie"],
  question: "We willen graag meer weten over de lessen en de mogelijkheden voor onze mentoren.",
  expectedValue: 790,
} as const;

/** A practice conversation: per step the school says something and you pick the best answer. */
export const PRACTICE_CONVERSATION: {
  school: string;
  options: { text: string; good: boolean; feedback: string }[];
}[] = [
  {
    school: "Goedemiddag, met de zorgcoördinator. Waar gaat het over?",
    options: [
      {
        text: "Goedemiddag! Ik ben Sam en ik neem namens CeritaStudio contact op. Heeft u twee minuutjes?",
        good: true,
        feedback: "Top: je zegt eerlijk wie je bent en namens wie je belt.",
      },
      {
        text: "Hoi, ik heb echt iets supergoeds voor jullie school, dat moet u horen!",
        good: false,
        feedback: "Te snel. Zeg eerst wie je bent en namens wie je belt.",
      },
    ],
  },
  {
    school: "Ja hoor, vertel.",
    options: [
      {
        text: "Mag ik eerst vragen: waar lopen jullie mentoren tegenaan in het mentoruur?",
        good: true,
        feedback: "Goed! Je begint met een vraag en luistert eerst.",
      },
      {
        text: "We hebben 40 lessen, dia's, werkbladen, een app en nog veel meer.",
        good: false,
        feedback: "Begin liever met een vraag, zodat je weet wat ze nodig hebben.",
      },
    ],
  },
  {
    school: "Ze hebben weinig tijd om lessen voor te bereiden. En wat kost het eigenlijk?",
    options: [
      {
        text: "De lessen staan kant-en-klaar, dus weinig voorbereiding. De prijs hangt af van het pakket; die bespreekt CeritaStudio graag met u.",
        good: true,
        feedback: "Precies: je koppelt hun probleem aan de oplossing en noemt zelf geen prijs.",
      },
      {
        text: "Voor u maak ik een speciale prijs, ik geef 20% korting!",
        good: false,
        feedback: "Je noemt nooit zelf een prijs en geeft geen korting.",
      },
    ],
  },
  {
    school: "Klinkt interessant, maar we twijfelen nog.",
    options: [
      {
        text: "Logisch! Probeer eerst gratis een van de drie proeflessen. Zal ik de link sturen?",
        good: true,
        feedback: "Mooi: geen druk, en ze kunnen het zelf ervaren.",
      },
      {
        text: "Dan bel ik u morgen weer, en overmorgen ook.",
        good: false,
        feedback: "Geen druk zetten. Wijs liever op de gratis proeflessen.",
      },
    ],
  },
];

/** A practice sum: the commission on an amount for leadpartner and salespartner. */
export function practiceCommission(amount: number, leadPercent = 10, salesPercent = 10) {
  return {
    together: { lead: commissionFor(amount, leadPercent), sales: commissionFor(amount, salesPercent) },
    alone: commissionFor(amount, leadPercent + salesPercent),
  };
}

/** Is the practice customer form filled in well enough? Same rules as the real one, but nothing is sent. */
export function practiceLeadProblem(f: { organisation: string; city: string; contact: string; consent: boolean }) {
  if (f.organisation.trim().length < 2) return "Vul de naam van de school of organisatie in.";
  if (f.city.trim().length < 2) return "Vul de plaats in.";
  if (f.contact.trim().length < 2) return "Vul de naam van je contactpersoon in.";
  if (!f.consent) return "Vink aan dat je contactpersoon weet dat CeritaStudio contact opneemt.";
  return null;
}
