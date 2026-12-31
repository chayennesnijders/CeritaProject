/** Limits the same as the create_poll function in the database. */
export const POLL_MAX_OPTIONS = 6;

/** What is wrong with a new poll, or null when it can be sent. */
export function pollFormError(question: string, options: string[]) {
  if (question.trim().length < 3) return "Typ een vraag van minstens 3 tekens.";
  if (question.trim().length > 140) return "De vraag mag maximaal 140 tekens zijn.";
  const filled = options.filter((o) => o.trim());
  if (filled.length < 2) return "Vul minstens 2 antwoorden in.";
  if (filled.length > POLL_MAX_OPTIONS) return `Maximaal ${POLL_MAX_OPTIONS} antwoorden.`;
  return null;
}

/** Votes per option as counts and percentages (rounded), plus the total. */
export function tally(optionCount: number, votes: { option: number }[]) {
  const counts = Array<number>(optionCount).fill(0);
  for (const v of votes) if (v.option >= 0 && v.option < optionCount) counts[v.option]!++;
  const total = counts.reduce((a, b) => a + b, 0);
  return {
    total,
    counts,
    percents: counts.map((c) => (total ? Math.round((c / total) * 100) : 0)),
  };
}

/** Ready poll ideas for the tip in a group: light questions that get a conversation going. */
export const POLL_IDEAS: { question: string; options: string[] }[] = [
  {
    question: "Wat doe jij als je even rust nodig hebt?",
    options: ["Muziek luisteren", "Naar buiten", "Slapen", "Iets lekkers eten"],
  },
  {
    question: "Wat maakt jouw dag meteen beter?",
    options: ["Een lief berichtje", "Lekker eten", "Goed slapen", "Tijd met vrienden"],
  },
  { question: "Ochtendmens of avondmens?", options: ["Ochtend ☀️", "Avond 🌙", "Allebei niet 😅"] },
  {
    question: "Hoe laad jij op na een drukke dag?",
    options: ["Even alleen zijn", "Met vrienden", "Sporten", "Gamen"],
  },
  {
    question: "Welk seizoen past het best bij jou?",
    options: ["Lente", "Zomer", "Herfst", "Winter"],
  },
  { question: "Wat kijk je het liefst?", options: ["Series", "Films", "TikTok", "YouTube"] },
  {
    question: "Welke superkracht zou je willen?",
    options: ["Vliegen", "Gedachten lezen", "Teleporteren", "Onzichtbaar zijn"],
  },
  {
    question: "Waar word jij blij van in de winter?",
    options: ["Warme chocomelk", "Een dekentje", "Lichtjes", "Sneeuw"],
  },
  {
    question: "Wat zou je deze week graag willen doen?",
    options: ["Iets nieuws leren", "Uitslapen", "Afspreken met iemand", "Iets creatiefs maken"],
  },
];

/** Three ideas that change every day, so the tip stays fresh. */
export function pollIdeasFor(day: string, count = 3) {
  const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) || 0;
  return Array.from({ length: count }, (_, i) => POLL_IDEAS[(n * count + i) % POLL_IDEAS.length]!);
}

const WEEK = 7 * 86_400_000;

/** Show the poll tip when the group had no poll in the last week and it was not put away this week. */
export function showPollTip(opts: {
  lastPollAt: string | null;
  hiddenAt: string | null;
  now: number;
}) {
  const last = opts.lastPollAt ? Date.parse(opts.lastPollAt) : NaN;
  if (!Number.isNaN(last) && opts.now - last < WEEK) return false;
  const hid = Number(opts.hiddenAt ?? 0);
  return !(hid > 0 && opts.now - hid < WEEK);
}
