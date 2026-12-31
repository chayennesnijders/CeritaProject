/**
 * First steps for new young members: a short introduction, a choice of what suits them and four
 * small optional steps (mood, reading, support, saying hi in a group). Nobody has to chat:
 * reading or keeping track of your mood is taking part too.
 */
export type StepId = "stemming" | "lezen" | "steun" | "groep";
export type Pace = "rondkijken" | "lezen" | "stemming" | "praten";

export type FirstStep = {
  id: StepId;
  emoji: string;
  title: string;
  why: string;
  cta: string;
  to: "/home" | "/ontdekken" | "/community";
};

export const FIRST_STEPS: FirstStep[] = [
  {
    id: "stemming",
    emoji: "🌈",
    title: "Vul je stemming in",
    why: "Eén tik bovenaan Home. Alleen jij ziet hem.",
    cta: "Kies bovenaan hoe je je voelt",
    to: "/home",
  },
  {
    id: "lezen",
    emoji: "📖",
    title: "Lees een verhaal",
    why: "Echte verhalen van jongeren. Misschien herken je jezelf.",
    cta: "Verhalen bekijken",
    to: "/ontdekken",
  },
  {
    id: "steun",
    emoji: "💛",
    title: "Geef steun bij een verhaal",
    why: "Kies een lief bericht onder een verhaal. Het blijft anoniem.",
    cta: "Een verhaal kiezen",
    to: "/ontdekken",
  },
  {
    id: "groep",
    emoji: "👋",
    title: "Zeg hoi in je groep",
    why: "Alleen jongeren van jouw leeftijd. Eén woord of een 🤍 is genoeg.",
    cta: "Naar de groepen",
    to: "/community",
  },
];

export const PACES: { id: Pace; emoji: string; label: string; reply: string }[] = [
  {
    id: "rondkijken",
    emoji: "👀",
    label: "Eerst rustig rondkijken",
    reply: "Helemaal goed. Kijk in je eigen tempo rond, er is geen haast.",
  },
  {
    id: "lezen",
    emoji: "📖",
    label: "Vooral verhalen lezen",
    reply: "Fijn! Lezen is ook meedoen. Begin met een verhaal dat je aanspreekt.",
  },
  {
    id: "stemming",
    emoji: "🌈",
    label: "Mijn stemming bijhouden",
    reply: "Mooi. Elke dag één tik en je ziet hoe het met je gaat.",
  },
  {
    id: "praten",
    emoji: "💬",
    label: "Met anderen praten",
    reply: "Leuk! In je groep zitten alleen jongeren van jouw leeftijd.",
  },
];

/** The steps in the order that suits the chosen pace; nothing is ever left out. */
export function stepsFor(pace: Pace | null): FirstStep[] {
  const first: Record<Pace, StepId[]> = {
    rondkijken: ["lezen", "stemming", "steun", "groep"],
    lezen: ["lezen", "steun", "stemming", "groep"],
    stemming: ["stemming", "lezen", "steun", "groep"],
    praten: ["groep", "steun", "lezen", "stemming"],
  };
  const order = pace ? first[pace] : FIRST_STEPS.map((s) => s.id);
  return order.map((id) => FIRST_STEPS.find((s) => s.id === id)!);
}

/** The short introduction for members who have not done anything yet. */
export const WELCOME_SLIDES = [
  {
    emoji: "🏡",
    title: "Welkom bij CeritaProject",
    text: "Een veilige plek voor jongeren van 13 tot 27. In de groepen zit je alleen met jongeren van jouw leeftijd.",
  },
  {
    emoji: "🌱",
    title: "Jij kiest wat je doet",
    text: "Lezen, je stemming bijhouden, je diertje verzorgen of praten. Alles mag, niks moet.",
  },
  {
    emoji: "💛",
    title: "Er is altijd hulp",
    text: "Coaches luisteren en denken mee. Is het dringend? Bel 113 (0800-0113) of de Kindertelefoon (0800-0432).",
  },
] as const;

const DAY = 86_400_000;

/** Show the card to new members (first 21 days) and to anyone who has not done anything yet. */
export function showFirstSteps(opts: {
  createdAt: string | null | undefined;
  done: Set<StepId>;
  hidden: boolean;
  now?: number;
}) {
  if (opts.hidden || opts.done.size >= FIRST_STEPS.length) return false;
  if (opts.done.size === 0) return true;
  const made = opts.createdAt ? Date.parse(opts.createdAt) : NaN;
  if (Number.isNaN(made)) return false;
  return (opts.now ?? Date.now()) - made <= 21 * DAY;
}

/** The fixed support messages under a story: always kind, always anonymous. */
export const STORY_SUPPORT = [
  { kind: "niet_alleen", emoji: "🤝", text: "Je bent niet alleen" },
  { kind: "herken", emoji: "💛", text: "Dit herken ik" },
  { kind: "sterk", emoji: "💪", text: "Wat sterk dat je dit deelt" },
  { kind: "trots", emoji: "🌟", text: "Ik ben trots op je" },
  { kind: "knuffel", emoji: "🤗", text: "Een dikke knuffel" },
  { kind: "dankjewel", emoji: "🙏", text: "Dankjewel voor je verhaal" },
] as const;
export type SupportKind = (typeof STORY_SUPPORT)[number]["kind"];

/** What the group message box starts with after 'Praat erover in je groep'. */
export const storyTalkStarter = (title: string) =>
  `Ik las net het verhaal "${title.trim().slice(0, 80)}" 💛 `;
