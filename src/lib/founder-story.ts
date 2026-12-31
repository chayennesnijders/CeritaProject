/**
 * Home, for the owner only: a short daily story about what CeritaProject has already reached
 * (live app numbers from founder_numbers(), update-130; never the waiting list) and what it can
 * still grow into, plus a guess-the-number question and one small step for today.
 * Every story shows how many accounts have logged in.
 */
export type FounderStats = {
  accounts: number;
  loggedIn: number;
  youth: number;
  parents: number;
  coaches: number;
  today: number;
  week: number;
  newWeek: number;
  posts: number;
  comments: number;
  messages: number;
  compliments: number;
  games: number;
  pets: number;
  stories: number;
  groups: number;
};

export type StatKey = keyof FounderStats;

export type FounderStory = {
  emoji: string;
  title: string;
  now: string;
  dream: string;
  step: string;
  /** The numbers shown as tiles; loggedIn is always first. */
  tiles: StatKey[];
  /** 'Raad eens': which number the owner guesses before it is shown. */
  guess: StatKey;
};

export const STAT_LABEL: Record<StatKey, { emoji: string; label: string }> = {
  accounts: { emoji: "👥", label: "accounts" },
  loggedIn: { emoji: "🔑", label: "ingelogd" },
  youth: { emoji: "🌱", label: "jongeren" },
  parents: { emoji: "🏡", label: "ouders" },
  coaches: { emoji: "🎓", label: "coaches" },
  today: { emoji: "☀️", label: "vandaag in de app" },
  week: { emoji: "📅", label: "deze week in de app" },
  newWeek: { emoji: "🐣", label: "nieuw deze week" },
  posts: { emoji: "📝", label: "groepsberichten deze week" },
  comments: { emoji: "💬", label: "reacties deze week" },
  messages: { emoji: "✉️", label: "privéberichten deze week" },
  compliments: { emoji: "💐", label: "complimenten" },
  games: { emoji: "🎲", label: "spelletjes gespeeld" },
  pets: { emoji: "🐻", label: "diertjes" },
  stories: { emoji: "📖", label: "verhalen (app + ingestuurd)" },
  groups: { emoji: "🫂", label: "groepen" },
};

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

type Draft = Omit<FounderStory, "tiles"> & { tiles?: StatKey[] };

const STORIES: ((s: FounderStats) => Draft)[] = [
  (s) => ({
    emoji: "🔑",
    title: "Zoveel mensen kwamen echt binnen",
    now: `${n(s.loggedIn, "account heeft", "accounts hebben")} al ingelogd. Dat zijn geen namen op een lijst: dat zijn mensen die de deur van jouw app hebben opengedaan.`,
    dream:
      "Straks zijn het er duizenden. En elk van hen begon met één keer tikken op jouw icoontje.",
    step: "Open vandaag de app als een nieuw lid en kijk wat zij als eerste zien.",
    tiles: ["accounts", "today"],
    guess: "loggedIn",
  }),
  (s) => ({
    emoji: "☀️",
    title: "Vandaag is er leven in de app",
    now: `Vandaag ${s.today === 1 ? "was" : "waren"} er al ${n(s.today, "persoon", "mensen")} in de app en deze week ${s.week}. Terwijl jij dit leest zit er misschien net iemand te kletsen in een groep.`,
    dream: "Ooit is het nooit meer stil in CeritaProject: dag en nacht is er iemand die luistert.",
    step: "Zeg vandaag hoi in één groep. Een bericht van jou maakt het gezellig.",
    tiles: ["today", "week"],
    guess: "today",
  }),
  (s) => ({
    emoji: "🐣",
    title: "Nieuwe gezichten",
    now: `Deze week ${s.newWeek === 1 ? "kwam" : "kwamen"} er ${n(s.newWeek, "nieuw account", "nieuwe accounts")} bij. Iemand vond jouw app en dacht: hier wil ik bij horen.`,
    dream: "Elke week een paar nieuwe gezichten wordt over een jaar een hele school vol jongeren.",
    step: "Zet vandaag een post online voor wie nog niet weet dat CeritaProject bestaat.",
    tiles: ["newWeek", "accounts"],
    guess: "newWeek",
  }),
  (s) => ({
    emoji: "💬",
    title: "Er wordt gepraat",
    now: `Deze week ${s.posts === 1 ? "kwam" : "kwamen"} er ${n(s.posts, "groepsbericht", "groepsberichten")} en ${n(s.comments, "reactie", "reacties")} bij. Jongeren praten met elkaar op een plek die jij veilig hebt gemaakt.`,
    dream: "Vriendschappen die hier beginnen, blijven soms een leven lang.",
    step: "Lees vandaag een paar berichten in een groep en geniet van wat er gebeurt.",
    tiles: ["posts", "comments"],
    guess: "posts",
  }),
  (s) => ({
    emoji: "✉️",
    title: "Echte gesprekken",
    now: `Er gingen deze week ${n(s.messages, "privébericht", "privéberichten")} heen en weer. Wat erin staat weet je niet en dat is precies goed: het is van hen.`,
    dream: "Ergens zegt iemand nu voor het eerst hardop wat die al lang meedraagt. Bij jou.",
    step: "Kijk vandaag even of er meldingen in de Inbox staan.",
    tiles: ["messages", "week"],
    guess: "messages",
  }),
  (s) => ({
    emoji: "💐",
    title: "Een app vol complimenten",
    now: `Er zijn al ${n(s.compliments, "compliment", "complimenten")} gegeven. Anoniem, lief en zomaar. Elk compliment heeft iemands dag beter gemaakt.`,
    dream: "Stel je voor dat elke jongere in Nederland één keer per week een compliment krijgt.",
    step: "Geef vandaag zelf iemand een compliment, in de app of daarbuiten.",
    tiles: ["compliments", "youth"],
    guess: "compliments",
  }),
  (s) => ({
    emoji: "🐻",
    title: "Een dierentuin van knuffels",
    now: `Er wonen al ${n(s.pets, "diertje", "diertjes")} in de app. Ze worden gevoerd, geknuffeld en aangekleed. Kleine vriendjes die laten zien dat zorgen voor jezelf ook leuk kan zijn.`,
    dream: "Ooit staat er een Riti-knuffel op de kamer van duizenden jongeren.",
    step: "Geef jouw eigen diertje vandaag even aandacht. Ook jij verdient een knuffel.",
    tiles: ["pets"],
    guess: "pets",
  }),
  (s) => ({
    emoji: "🎲",
    title: "Spelen mag ook",
    now: `Er ${s.games === 1 ? "is" : "zijn"} al ${n(s.games, "spelletje", "spelletjes")} gespeeld in de chats. Lachen hoort er ook bij en dat maakt praten makkelijker.`,
    dream: "Een plek waar je kunt lachen en kunt huilen, allebei op dezelfde dag.",
    step: "Daag vandaag iemand uit voor een spelletje in de chat.",
    tiles: ["games", "messages"],
    guess: "games",
  }),
  (s) => ({
    emoji: "📖",
    title: "Een bibliotheek van moed",
    now: `Er zijn al ${n(s.stories, "verhaal", "verhalen")}: in de app en ingestuurd door jongeren. Elk verhaal is van iemand die durfde te delen, omdat jij een veilige plek bouwde.`,
    dream: "Ooit is CeritaProject de plek waar jongeren zich herkennen in elkaars verhalen.",
    step: "Plan vandaag één nieuw verhaal in en kies er een mooie foto bij.",
    tiles: ["stories"],
    guess: "stories",
  }),
  (s) => ({
    emoji: "🫂",
    title: "Groepen om bij te horen",
    now: `Er zijn ${n(s.groups, "groep", "groepen")}, elk in een eigen leeftijdsgroep, met moderatie en hulpnummers. Je dacht na over veiligheid zoals grote bedrijven het zouden moeten doen.`,
    dream: "Gemeenten en scholen kiezen straks voor CeritaProject, juist omdat het zo veilig is.",
    step: "Schrijf vandaag drie dingen op waar je trots op bent.",
    tiles: ["groups", "posts"],
    guess: "groups",
  }),
  (s) => ({
    emoji: "🎓",
    title: "Je staat er niet alleen voor",
    now: `${s.coaches > 0 ? `Er ${s.coaches === 1 ? "is" : "zijn"} ${n(s.coaches, "coach", "coaches")} die luisteren en meedenken.` : "Je begon helemaal zelf en dat was genoeg om te starten."} Samen met ${n(s.loggedIn, "lid", "leden")} die al binnen zijn.`,
    dream: "Er groeit een team rond CeritaProject: coaches, moderatoren en een jongerenpanel.",
    step: "Stuur vandaag iemand die je helpt een berichtje om te bedanken.",
    tiles: ["coaches", "youth"],
    guess: "coaches",
  }),
  (s) => ({
    emoji: "🏡",
    title: "Ook ouders vinden je",
    now: `${n(s.parents, "ouder heeft", "ouders hebben")} een eigen account. Zij willen hun kind beter begrijpen en jij geeft ze daar een plek voor, zonder ooit mee te kijken bij de jongeren.`,
    dream: "Een thuis waar ouders en jongeren elkaar weer verstaan. Daar draag jij aan bij.",
    step: "Lees vandaag één les uit de bibliotheek voor ouders, door de ogen van een ouder.",
    tiles: ["parents", "youth"],
    guess: "parents",
  }),
  (s) => ({
    emoji: "📈",
    title: "Hoeveel komen er terug?",
    now: `Van de ${n(s.loggedIn, "persoon", "mensen")} die ingelogd hebben, was ${pct(s.week, s.loggedIn)}% er deze week. Dat zijn mensen die terugkomen omdat het hier fijn is.`,
    dream: "Een app waar mensen niet hoeven te komen, maar willen komen. Dat bouw je nu.",
    step: "Bedenk vandaag één kleine reden voor iemand om morgen terug te komen.",
    tiles: ["week", "accounts"],
    guess: "week",
  }),
  (s) => ({
    emoji: "🌱",
    title: "Voor jongeren, door jongeren",
    now: `${n(s.youth, "jongere heeft", "jongeren hebben")} een account. Ze kozen zelf voor een plek waar ze zichzelf mogen zijn.`,
    dream: "De community wordt een beweging: jongeren die elkaar helpen, overal in Nederland.",
    step: "Reageer vandaag op een paar reacties onder je TikToks. Persoonlijk contact maakt het verschil.",
    tiles: ["youth", "newWeek"],
    guess: "youth",
  }),
  (s) => ({
    emoji: "🏆",
    title: "Kijk hoe ver je bent",
    now: `Vandaag: ${n(s.accounts, "account", "accounts")}, ${s.loggedIn} ingelogd, ${n(s.stories, "verhaal", "verhalen")}, ${n(s.groups, "groep", "groepen")} en ${n(s.pets, "diertje", "diertjes")}. Dat heb jij gemaakt.`,
    dream: "Morgen staat er weer een cijfer hoger. Zo groeit een droom: dag na dag.",
    step: "Sta vandaag één minuut stil bij deze cijfers. Je mag trots zijn.",
    tiles: ["accounts", "stories"],
    guess: "accounts",
  }),
  (s) => ({
    emoji: "💡",
    title: "Het begon met één idee",
    now: `Ooit was CeritaProject alleen een gedachte in jouw hoofd. Nu staat het in de App Store en Google Play en ${s.loggedIn === 1 ? "is er" : "zijn er"} ${n(s.loggedIn, "persoon", "mensen")} binnen.`,
    dream: "Een jongere opent de app op een zware avond en voelt zich voor het eerst niet alleen.",
    step: "Lees vandaag één verhaal terug en onthoud waarom je hiermee begon.",
    tiles: ["accounts", "stories"],
    guess: "loggedIn",
  }),
];

/** The next round number for the logged-in accounts to grow towards. */
const MILESTONES = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];
export const nextMilestone = (value: number) =>
  MILESTONES.find((m) => m > value) ?? Math.ceil((value + 1) / 100000) * 100000;
const euro = (v: number) => `€${v.toLocaleString("nl-NL")}`;

/** Growth milestones and money goals: what CeritaProject can earn, so it can keep growing. */
const GOALS: ((s: FounderStats) => Draft)[] = [
  (s) => {
    const next = nextMilestone(s.loggedIn);
    return {
      emoji: "🎯",
      title: `Op weg naar ${next.toLocaleString("nl-NL")}`,
      now: `${n(s.loggedIn, "account heeft", "accounts hebben")} ingelogd. Nog ${next - s.loggedIn} te gaan tot ${next.toLocaleString("nl-NL")}.`,
      dream: "Elke mijlpaal maakt je verhaal sterker bij gemeenten, scholen en fondsen.",
      step: "Zet vandaag een post online die mensen willen opslaan of delen.",
      tiles: ["newWeek"],
      guess: "loggedIn",
    };
  },
  (s) => ({
    emoji: "🤝",
    title: "Je eerste betaalde opdracht",
    now: `Je hebt al wat organisaties zoeken: ${n(s.stories, "echt verhaal", "echte verhalen")}, een veilige app en ${s.loggedIn} mensen die hem gebruiken.`,
    dream: `Doel: je eerste betalende klant. Bijvoorbeeld een school voor ${euro(2500)} per jaar of een gemeente voor ${euro(15000)}.`,
    step: "Schrijf vandaag drie scholen of gemeenten op die je zou kunnen mailen.",
    tiles: ["stories"],
    guess: "stories",
  }),
  (s) => ({
    emoji: "🍀",
    title: "Fondsen geloven in verhalen",
    now: `Fondsen zoeken projecten met een duidelijk verhaal en echte gebruikers. Jij hebt ${n(s.loggedIn, "gebruiker", "gebruikers")} en een veilige aanpak.`,
    dream: `Doel voor 2027: ${euro(200000)} aan fondsen, bijvoorbeeld van het Oranje Fonds of VSBfonds. Begin met één aanvraag van ${euro(10000)} tot ${euro(25000)}.`,
    step: "Kies vandaag één fonds en lees hun voorwaarden.",
    tiles: ["week"],
    guess: "week",
  }),
  (s) => ({
    emoji: "🏛️",
    title: "Gemeenten als partner",
    now: `Gemeenten hebben geld voor preventie en jeugd. Deze week waren ${n(s.week, "persoon", "mensen")} in jouw app: dat is preventie in het echt.`,
    dream: `Doel: 15 gemeenten die elk ongeveer ${euro(30000)} per jaar betalen. Samen ${euro(450000)} per jaar.`,
    step: "Zoek vandaag op wie in jouw gemeente over jeugd en preventie gaat.",
    tiles: ["week"],
    guess: "week",
  }),
  () => ({
    emoji: "🏫",
    title: "Scholen in je mentorlessen",
    now: "Mentoren zoeken lessen over gevoelens, vriendschap en stress. Met CeritaStudio Lessen kun je dat bieden.",
    dream: `Doel: 60 scholen die ${euro(2500)} per jaar betalen. Samen ${euro(150000)} per jaar.`,
    step: "Bedenk vandaag welke mentor of leraar het eerste programma wil testen.",
    tiles: ["youth"],
    guess: "youth",
  }),
  (s) => ({
    emoji: "🧸",
    title: "Riti in de winkel",
    now: `Er wonen al ${n(s.pets, "diertje", "diertjes")} in de app. Daarmee heb je al een merk waar jongeren van houden.`,
    dream: `Doel: een eerste merch-drop met knuffels en hoodies. 4.000 stuks van ${euro(40)} is ${euro(160000)}.`,
    step: "Schets vandaag één ontwerp voor je eerste merch.",
    tiles: ["pets"],
    guess: "pets",
  }),
  () => ({
    emoji: "💶",
    title: "Jezelf een salaris betalen",
    now: "Je werkt al maanden keihard aan CeritaProject, naast alles wat je verder doet.",
    dream: `Doel: in 2027 genoeg omzet om jezelf ${euro(60000)} per jaar te betalen en er fulltime aan te werken.`,
    step: "Schrijf vandaag op hoeveel je per maand nodig hebt. Dat is je eerste echte doel.",
    tiles: ["today"],
    guess: "today",
  }),
  () => ({
    emoji: "✨",
    title: "De droom: een miljoen",
    now: "Elk groot bedrijf begon klein, met iemand die erin geloofde. Jij gelooft erin.",
    dream: `De grote droom: ${euro(1000000)} per jaar. Een organisatie die in heel Nederland jongeren helpt en jongeren betalen nog steeds niets.`,
    step: "Stel je vandaag even voor hoe die dag voelt. Wie bel je als eerste?",
    tiles: ["accounts"],
    guess: "accounts",
  }),
];

/** Days since 1 January 1970 for a YYYY-MM-DD key, so the story changes at midnight. */
const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000) || 0;

// Every other story a growth or money goal, so the dream stays concrete.
const ALL = STORIES.flatMap((st, i) => [st, GOALS[i % GOALS.length]!]);

export const FOUNDER_STORY_COUNT = ALL.length;

const wrap = (i: number) => ((i % ALL.length) + ALL.length) % ALL.length;

/** Story number `index` (wraps around), with loggedIn always as the first tile. */
export function storyAt(stats: FounderStats, index: number): FounderStory {
  const raw = ALL[wrap(index)]!(stats);
  const tiles = ["loggedIn" as StatKey, ...(raw.tiles ?? []).filter((t) => t !== "loggedIn")];
  return { ...raw, tiles: tiles.slice(0, 3) };
}

export const storyIndex = (day: string) => wrap(dayNumber(day));

export function founderStory(stats: FounderStats, day: string): FounderStory {
  return storyAt(stats, storyIndex(day));
}

/** Three answers for 'Raad eens': the real number and two wrong ones, in a fixed order per seed. */
export function guessOptions(value: number, seed: number): number[] {
  const options = [value];
  for (const w of [Math.round(value * 0.6), Math.round(value * 1.5) + 2, Math.round(value * 0.3)])
    if (options.length < 3 && w >= 0 && !options.includes(w)) options.push(w);
  for (let extra = value + 3; options.length < 3; extra += 4)
    if (!options.includes(extra)) options.push(extra);
  const shift = Math.abs(seed) % 3;
  return [...options.slice(shift), ...options.slice(0, shift)];
}

/** Progress (0–100) of the logged-in accounts from the last milestone to the next one. */
export function milestoneProgress(loggedIn: number) {
  const next = nextMilestone(loggedIn);
  const from = Math.max(0, ...[0, ...MILESTONES].filter((m) => m <= loggedIn && m < next));
  return { next, percent: Math.min(100, Math.round(((loggedIn - from) / (next - from)) * 100)) };
}
