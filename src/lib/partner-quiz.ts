/**
 * The playful test in the klantenzoeker sign-up: eight quick questions with emoji answers. Each answer
 * gives points to one or two strengths; the strongest decides your type. The result goes with the
 * application, so the owner can see who someone is before approving. No right or wrong answers.
 */

export type Trait = "praten" | "netwerk" | "doorzetten" | "plannen";
type Option = { id: string; emoji: string; text: string; points: Partial<Record<Trait, number>> };
export type QuizQuestion = { id: string; question: string; options: Option[] };

export const QUIZ: QuizQuestion[] = [
  {
    id: "feestje",
    question: "Je komt op een feestje waar je bijna niemand kent. Wat doe je?",
    options: [
      {
        id: "a",
        emoji: "🙌",
        text: "Binnen een uur ken ik iedereen",
        points: { netwerk: 2, praten: 1 },
      },
      {
        id: "b",
        emoji: "🗣️",
        text: "Ik zoek één leuk persoon en we praten de hele avond",
        points: { praten: 2 },
      },
      { id: "c", emoji: "🍕", text: "Ik help met de hapjes en de muziek", points: { plannen: 2 } },
      {
        id: "d",
        emoji: "🕺",
        text: "Ik blijf tot het einde, ook als het eerst saai is",
        points: { doorzetten: 2 },
      },
    ],
  },
  {
    id: "nee",
    question: "Iemand zegt: ‘Nee, geen interesse.’ Wat denk jij?",
    options: [
      { id: "a", emoji: "😎", text: "Prima! Volgende!", points: { doorzetten: 2 } },
      { id: "b", emoji: "🤔", text: "Ik vraag vriendelijk waarom", points: { praten: 2 } },
      {
        id: "c",
        emoji: "🗓️",
        text: "Ik zet in mijn agenda: over een half jaar nog eens",
        points: { plannen: 2 },
      },
      {
        id: "d",
        emoji: "🔁",
        text: "Ik vraag of ze iemand kennen die wél interesse heeft",
        points: { netwerk: 2 },
      },
    ],
  },
  {
    id: "telefoon",
    question: "Hoe ziet je telefoon eruit?",
    options: [
      {
        id: "a",
        emoji: "📇",
        text: "Honderden contacten, en ik ken ze allemaal",
        points: { netwerk: 2 },
      },
      {
        id: "b",
        emoji: "💬",
        text: "Vol met lange appjes en spraakberichten",
        points: { praten: 2 },
      },
      { id: "c", emoji: "✅", text: "Agenda, lijstjes en herinneringen", points: { plannen: 2 } },
      {
        id: "d",
        emoji: "🔋",
        text: "Altijd bijna leeg, want ik ben de hele dag bezig",
        points: { doorzetten: 2 },
      },
    ],
  },
  {
    id: "dag",
    question: "Je ideale werkdag thuis?",
    options: [
      {
        id: "a",
        emoji: "📞",
        text: "Bellen, bellen, bellen",
        points: { praten: 2, doorzetten: 1 },
      },
      {
        id: "b",
        emoji: "☕",
        text: "Koffie met mensen en nieuwe contacten leggen",
        points: { netwerk: 2 },
      },
      {
        id: "c",
        emoji: "📋",
        text: "Een lijstje afwerken en alles afvinken",
        points: { plannen: 2 },
      },
      {
        id: "d",
        emoji: "🏆",
        text: "Een doel stellen en het halen, hoe dan ook",
        points: { doorzetten: 2 },
      },
    ],
  },
  {
    id: "superkracht",
    question: "Kies je superkracht.",
    options: [
      { id: "a", emoji: "🫶", text: "Mensen meteen op hun gemak stellen", points: { praten: 2 } },
      { id: "b", emoji: "🧲", text: "Mensen aan elkaar koppelen", points: { netwerk: 2 } },
      { id: "c", emoji: "🧭", text: "Nooit een afspraak vergeten", points: { plannen: 2 } },
      { id: "d", emoji: "🦾", text: "Nooit opgeven", points: { doorzetten: 2 } },
    ],
  },
  {
    id: "dier",
    question: "Welk dier ben jij?",
    options: [
      { id: "a", emoji: "🦜", text: "Een papegaai: ik praat graag", points: { praten: 2 } },
      { id: "b", emoji: "🐙", text: "Een octopus: overal een tentakel", points: { netwerk: 2 } },
      {
        id: "c",
        emoji: "🦊",
        text: "Een vos: slim en voorbereid",
        points: { plannen: 1, praten: 1 },
      },
      {
        id: "d",
        emoji: "🐝",
        text: "Een bij: altijd bezig",
        points: { doorzetten: 1, plannen: 1 },
      },
    ],
  },
  {
    id: "kennis",
    question: "Ken je iemand bij een school, gemeente of bedrijf?",
    options: [
      { id: "a", emoji: "🤩", text: "Ja, een heleboel", points: { netwerk: 3 } },
      { id: "b", emoji: "🙂", text: "Een paar", points: { netwerk: 1 } },
      { id: "c", emoji: "🔍", text: "Nog niet, maar ik zoek ze op", points: { doorzetten: 2 } },
      { id: "d", emoji: "🤷", text: "Geen idee, ik zie wel", points: {} },
    ],
  },
  {
    id: "tijd",
    question: "Hoeveel tijd heb je ongeveer per week?",
    options: [
      { id: "a", emoji: "🌱", text: "Een paar uur", points: {} },
      { id: "b", emoji: "🌿", text: "4 tot 8 uur", points: {} },
      { id: "c", emoji: "🌳", text: "8 tot 16 uur", points: {} },
      { id: "d", emoji: "🚀", text: "Meer dan 16 uur", points: {} },
    ],
  },
];

/** The four types: the name, what makes them strong, and one tip to start with. */
export const QUIZ_TYPES: Record<Trait, { emoji: string; name: string; text: string; tip: string }> =
  {
    praten: {
      emoji: "🦜",
      name: "De Kletskous",
      text: "Jij praat met iedereen en mensen voelen zich bij jou meteen op hun gemak. Dat is goud waard aan de telefoon.",
      tip: "Bel liever dan mailen: jouw stem doet het werk.",
    },
    netwerk: {
      emoji: "🐙",
      name: "De Netwerker",
      text: "Jij kent overal wel iemand, en anders ken je iemand die iemand kent. Daar begint elke goede afspraak.",
      tip: "Begin bij je eigen contacten en vraag steeds: ‘Ken jij nog iemand?’",
    },
    doorzetten: {
      emoji: "💪",
      name: "De Doorzetter",
      text: "Een nee houdt jou niet tegen. Jij gaat gewoon door tot het lukt, en dat lukt dan ook.",
      tip: "Zet een doel per week, bijvoorbeeld tien gesprekjes, en vier elke ja.",
    },
    plannen: {
      emoji: "📋",
      name: "De Planner",
      text: "Jij bent georganiseerd en vergeet niets. Afspraken bij jou gaan altijd door.",
      tip: "Houd een lijstje bij wie je wanneer weer belt. Jij bent de beste in opvolgen.",
    },
  };

const TRAITS: Trait[] = ["praten", "netwerk", "doorzetten", "plannen"];

export type QuizResult = {
  type: Trait;
  scores: Record<Trait, number>;
  answers: Record<string, string>;
  hours: string;
};

/** Scores, your type (ties go in a fixed order) and the answers, from the chosen option per question. */
export function quizResult(answers: Record<string, string>): QuizResult {
  const scores: Record<Trait, number> = { praten: 0, netwerk: 0, doorzetten: 0, plannen: 0 };
  for (const q of QUIZ) {
    const o = q.options.find((x) => x.id === answers[q.id]);
    if (!o) continue;
    for (const t of TRAITS) scores[t] += o.points[t] ?? 0;
  }
  const type = TRAITS.reduce((best, t) => (scores[t] > scores[best] ? t : best), TRAITS[0]!);
  const time = QUIZ.find((q) => q.id === "tijd")!;
  const hours = time.options.find((o) => o.id === answers["tijd"])?.text ?? "";
  return { type, scores, answers, hours };
}

export const quizDone = (answers: Record<string, string>) => QUIZ.every((q) => !!answers[q.id]);

/** For Beheer: each question with the chosen answer. */
export function quizSummary(answers: Record<string, string> | null | undefined) {
  return QUIZ.map((q) => {
    const o = q.options.find((x) => x.id === answers?.[q.id]);
    return { question: q.question, answer: o ? `${o.emoji} ${o.text}` : "–" };
  });
}

/** A type stored with an application, safely (older or odd values give null). */
export const quizType = (t: unknown) =>
  typeof t === "string" && t in QUIZ_TYPES ? QUIZ_TYPES[t as Trait] : null;
