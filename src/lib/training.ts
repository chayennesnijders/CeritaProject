/**
 * The CeritaStudio sales school (update-92). The partner route:
 * 1. Sign up: status 'training vereist', the real portal stays closed.
 * 2. Basistraining (required): four lessons.
 * 3. Oefenportaal: try a fake customer, an example assignment, a practice conversation and the commission
 *    calculator. Everything stays on the screen (src/lib/practice.ts); nothing is saved, so no real lead
 *    or commission can ever come from it.
 * 4. Basistoets: from PASS_PERCENT the real portal opens by itself (is_basis_trained).
 * 5. Salestraining grote contracten (optional): three lessons and a second test; after passing, the owner
 *    approves (or it happens by itself when partner_settings.training_auto_approve is on). Then they are a
 *    Certified CeritaStudio Sales Partner (is_certified): a salespartner, who gets sales assignments and
 *    can be the seller of a customer (sales_partner_id). Basis passed = leadpartner (finds customers).
 *
 * Every test draws QUIZ_SIZE questions at random from the level's bank on the server
 * (start_training_quiz) and the options are shown in a different order each time. The database marks the
 * test (submit_training_quiz); the right answers live only there, so keep question and option ids in step
 * with training_answer_key in supabase/update-92-verkoopschool.sql.
 */

export type LevelId = "basis" | "groot";

export type Lesson = {
  id: string;
  emoji: string;
  title: string;
  minutes: number;
  intro: string;
  sections: { title: string; points: string[] }[];
};

export type QuizQuestion = { id: string; q: string; options: { id: string; text: string }[] };

export const PASS_PERCENT = 80;
/** How many questions one test asks, drawn at random from the bank. */
export const QUIZ_SIZE = 10;

const q = (id: string, text: string, ...options: string[]): QuizQuestion => ({
  id,
  q: text,
  options: options.map((t, i) => ({ id: "abcd"[i]!, text: t })),
});

const BASIS_LESSONS: Lesson[] = [
  {
    id: "kennen",
    emoji: "📚",
    title: "Wat is CeritaStudio?",
    minutes: 10,
    intro: "Wat bieden we aan, en voor wie is het bedoeld?",
    sections: [
      {
        title: "Wat verkopen we?",
        points: [
          "Een licentie op lesmateriaal: kant-en-klare lessen met dia's, een handleiding en werkbladen.",
          "Per maand of per jaar. Met één code maken docenten of begeleiders een eigen account.",
          "De CeritaProject-app voor jongeren kan erbij, maar het lesmateriaal werkt ook op zichzelf.",
          "Er zijn drie gratis proeflessen: eerst ervaren, dan beslissen.",
        ],
      },
      {
        title: "Voor wie?",
        points: [
          "Scholen: mentorlessen en burgerschap.",
          "Jongerenorganisaties: workshops en groepsactiviteiten.",
          "Professionals zoals coaches en psychologen: werkbladen en oefeningen.",
          "Jeugdzorg en welzijn: begeleiding en ontwikkeling.",
        ],
      },
      {
        title: "Wat maakt het bijzonder?",
        points: [
          "Lessen die aansluiten bij de leefwereld van jongeren: herkenbare onderwerpen, geen droge theorie.",
          "Direct inzetbaar: weinig voorbereiding nodig.",
        ],
      },
    ],
  },
  {
    id: "systeem",
    emoji: "🧭",
    title: "Zo werkt het partnersysteem",
    minutes: 10,
    intro: "Wat je in je portaal doet, en de regels die voor iedereen gelden.",
    sections: [
      {
        title: "Je portaal",
        points: [
          "Resultaat: je klanten, omzet en commissie.",
          "Opdrachten: verkoopopdrachten, alleen voor salespartners (na de salestraining).",
          "Doorgeven: een school aanmelden die interesse heeft. Daar staan ook je eigen code en link.",
          "Materiaal: de handleiding, kant-en-klare berichten, de demo van de lessen en uitleg.",
        ],
      },
      {
        title: "Twee rollen",
        points: [
          "Leadpartner (na deze basistraining): je zoekt organisaties en meldt ze aan.",
          "Salespartner (na de salestraining en goedkeuring): je voert het verkoopgesprek en krijgt verkoopopdrachten.",
          "Je kunt ook allebei zijn: dan vind én verkoop je zelf.",
        ],
      },
      {
        title: "Verkoopopdrachten (voor salespartners)",
        points: [
          "Je krijgt 24 uur om een opdracht aan te nemen. Daarna gaat hij naar iemand anders.",
          "Pas als je hem aanneemt, zie je de naam en contactgegevens.",
          "Neem binnen 3 dagen contact op en tik op 'Ik heb contact opgenomen', anders gaat de opdracht terug.",
          "Even geen tijd? Zet jezelf op pauze.",
        ],
      },
      {
        title: "De regels",
        points: [
          "Eén klant hoort bij één klantenzoeker. Wie het eerst doorgeeft, krijgt hem.",
          "Je geeft alleen iemand door die weet dat CeritaStudio contact opneemt.",
          "Je deelt nooit gegevens van anderen, en je stuurt de lesbestanden niet door.",
        ],
      },
    ],
  },
  {
    id: "vinden",
    emoji: "🔎",
    title: "Klanten vinden en benaderen",
    minutes: 15,
    intro: "Waar je zoekt, wie je benadert en hoe je dat eerlijk doet.",
    sections: [
      {
        title: "Waar zoek je?",
        points: [
          "Websites van scholen en organisaties, openbare contactgegevens en je eigen professionele netwerk.",
          "Op school: vaak de zorgcoördinator, mentorcoördinator of teamleider.",
          "In jongerenwerk en jeugdzorg: de teamleider of coördinator. Bij een praktijk: de eigenaar.",
        ],
      },
      {
        title: "Wie benader je nooit?",
        points: [
          "Nooit jongeren of ouders zelf. Je werkt alleen met organisaties en professionals.",
          "Een leerling die je benadert? Verwijs vriendelijk naar de website.",
          "Geen gekochte bestanden met e-mailadressen.",
        ],
      },
      {
        title: "Zo benader je",
        points: [
          "Zeg dat je namens CeritaStudio contact opneemt, op commissiebasis.",
          "Gebruik het bericht dat bij de organisatie past en je eigen link.",
          "Stuur je link: wie via jouw link de intake doet, staat meteen bij jou.",
          "Beloof geen resultaten of effecten die niet zijn aangetoond.",
        ],
      },
    ],
  },
  {
    id: "commissie",
    emoji: "💶",
    title: "Zo werkt de commissie",
    minutes: 10,
    intro: "Wat je verdient en wanneer.",
    sections: [
      {
        title: "Twee soorten",
        points: [
          "Leadpartner en salespartner zijn twee mensen: ieder 10%.",
          "Eén persoon vindt én verkoopt de klant: 20%. Verkopen mag pas na de salestraining.",
          "Alleen een lead, nog geen verkoop: nog geen commissie.",
        ],
      },
      {
        title: "Wanneer telt het?",
        points: [
          "Pas als de school echt heeft betaald.",
          "Over de ontvangen omzet, zonder btw, kortingen en terugbetalingen.",
          "Zegt een school op of krijgt ze geld terug? Dan vervalt die commissie.",
        ],
      },
      {
        title: "Prijzen",
        points: [
          "Je noemt zelf nooit een prijs en je geeft geen korting.",
          "Je zegt: 'De prijs hangt af van het pakket, dat bespreekt CeritaStudio met u.'",
        ],
      },
    ],
  },
];

const GROOT_LESSONS: Lesson[] = [
  {
    id: "gesprek",
    emoji: "💬",
    title: "Een goed verkoopgesprek voeren",
    minutes: 20,
    intro: "Vragen stellen, ontdekken wat een organisatie nodig heeft, en CeritaStudio uitleggen.",
    sections: [
      {
        title: "Begin met vragen",
        points: [
          "Wat speelt er bij jullie jongeren? Waar lopen mentoren of begeleiders tegenaan?",
          "Hoeveel mensen zouden ermee werken? In welke klassen, groepen of locaties?",
          "Luister meer dan je praat. Vat samen wat je hoort: 'Dus jullie zoeken…'",
        ],
      },
      {
        title: "Leg uit wat past",
        points: [
          "Koppel wat je hoorde aan wat CeritaStudio doet: 'Jullie mentoren hebben weinig tijd, de lessen staan kant-en-klaar.'",
          "Laat de lessen zien met de demo in je portaal.",
          "Bij een grote organisatie: vraag wie er nog meer meebeslist, en nodig die uit voor het gesprek.",
        ],
      },
      {
        title: "Eerlijk blijven",
        points: ["Weet je iets niet? Zeg dat eerlijk en vraag het na.", "Geen druk zetten. Een goede klant kiest zelf."],
      },
    ],
  },
  {
    id: "contracten",
    emoji: "📝",
    title: "Pakketten en contracten voor grote organisaties",
    minutes: 15,
    intro: "Welk pakket past, wat jij doet en wat CeritaStudio regelt.",
    sections: [
      {
        title: "Het juiste pakket",
        points: [
          "Het pakket hangt af van hoeveel mensen ermee werken en hoeveel locaties er zijn.",
          "Een hele school of organisatie met meerdere teams: het pakket voor de hele school of organisatie.",
          "Twijfel je? Laat ze de intake doen, die geeft meteen een advies.",
        ],
      },
      {
        title: "Wie regelt wat?",
        points: [
          "Jij voert het gesprek tot de organisatie ja wil zeggen, en zet de status bij in je portaal.",
          "CeritaStudio maakt het voorstel, de prijs en het contract, en stuurt de factuur.",
          "Vraagt een organisatie om eigen voorwaarden of een contract op maat? CeritaStudio bespreekt dat met hen.",
        ],
      },
    ],
  },
  {
    id: "oefenen",
    emoji: "🎯",
    title: "Lastige vragen oefenen",
    minutes: 20,
    intro: "Situaties uit de praktijk. Bedenk eerst zelf je antwoord, lees dan de tip.",
    sections: [
      {
        title: "‘Wat kost het?’",
        points: [
          "Tip: 'Dat hangt af van het pakket en hoeveel mensen ermee werken. Zal ik een gesprek met CeritaStudio regelen? Dan krijgt u een voorstel op maat.'",
        ],
      },
      {
        title: "‘We hebben geen tijd voor nog iets erbij.’",
        points: [
          "Tip: 'Dat hoor ik vaker. Daarom staan de lessen kant-en-klaar. Kijkt u eens naar een gratis proefles, dan ziet u hoeveel tijd het echt kost.'",
        ],
      },
      {
        title: "‘Werkt het tegen pesten?’",
        points: [
          "Tip: 'Ik kan u geen resultaten beloven. De lessen bespreken wel onderwerpen als groepsdruk en vriendschap. Bekijk de proefles en beoordeel het zelf.'",
        ],
      },
      {
        title: "‘Kunnen we korting krijgen als we met drie scholen meedoen?’",
        points: ["Tip: 'Goede vraag! Prijs en voorwaarden spreekt CeritaStudio met u af. Ik zet het meteen door.'"],
      },
    ],
  },
];

const BASIS_BANK: QuizQuestion[] = [
  q("b1", "Wat verkoop je als CeritaStudio-partner?", "Losse lessen per stuk aan jongeren", "Een licentie op lesmateriaal per maand of per jaar", "Websites voor scholen"),
  q("b2", "Moet een organisatie ook de app voor jongeren nemen?", "Ja, anders werkt het lesmateriaal niet", "Nee, de app is een extra die erbij kan"),
  q("b3", "Wie benader je?", "Scholen, organisaties en professionals", "Ouders die je kent", "Jongeren op social media"),
  q("b4", "Twee klantenzoekers willen dezelfde school. Wie krijgt hem?", "Wie de school het eerst doorgaf of via wiens link de intake kwam", "Wie de school het langst kent", "Ze krijgen hem allebei"),
  q("b5", "Wanneer telt je commissie?", "Zodra de school ja zegt", "Zodra de school echt heeft betaald"),
  q("b6", "Hoeveel gratis proeflessen kan een organisatie proberen?", "Eén", "Drie", "Alle lessen"),
  q("b7", "Bij wie begin je op een middelbare school het liefst?", "Bij een leerling uit de klas", "Bij de zorgcoördinator, mentorcoördinator of teamleider", "Bij de conciërge"),
  q("b8", "Een leerling stuurt je een bericht: ‘Mag ik ook meedoen?’", "Je gaat een gesprek aan en stuurt je link", "Je verwijst vriendelijk naar de website en verkoopt niet aan jongeren"),
  q("b9", "Wat zeg je als je een organisatie benadert?", "Dat je namens CeritaStudio contact opneemt", "Dat je een leerling bent die het aanraadt", "Niets over wie je bent"),
  q("b10", "Een school zegt de licentie op en krijgt geld terug. Wat gebeurt er met je commissie?", "Die blijft gewoon staan", "Die vervalt"),
  q("b11", "Wanneer mag je een school doorgeven in je portaal?", "Als de contactpersoon weet dat CeritaStudio contact opneemt", "Altijd, ook als je ze nog nooit hebt gesproken"),
  q("b12", "Jij vindt een school, een salespartner verkoopt. Wat krijg jij?", "10% van wat de school betaalt", "Niets, alleen de verkoper krijgt iets"),
  q("b13", "Waar zoek je contactgegevens van organisaties?", "Op hun eigen website en in openbare gegevens", "In gekochte bestanden met e-mailadressen", "Via de accounts van jongeren"),
  q("b14", "Hoelang heeft een salespartner om een opdracht aan te nemen?", "24 uur", "Een week", "Zo lang je wilt"),
  q("b15", "Wanneer zie je de naam en contactgegevens van een opdracht?", "Meteen als de uitnodiging binnenkomt", "Pas als je de opdracht hebt aangenomen"),
  q("b16", "Een school vraagt: ‘Wat kost het?’ Wat doe je?", "Je noemt de prijs die je zelf eerlijk vindt", "Je geeft korting om de deal binnen te halen", "Je zegt dat CeritaStudio de prijs per pakket met hen bespreekt"),
];

const GROOT_BANK: QuizQuestion[] = [
  q("g1", "Hoe begin je een goed verkoopgesprek?", "Met vragen over wat er speelt en wat ze nodig hebben", "Met alle functies van het lesmateriaal opnoemen"),
  q("g2", "Mag je zeggen: ‘Met deze lessen wordt er minder gepest’?", "Ja, dat overtuigt scholen", "Nee, je belooft geen effecten die niet zijn aangetoond"),
  q("g3", "Jij vond de school zelf én je verkoopt hem ook. Hoeveel krijg je?", "10%", "20%", "50%"),
  q("g4", "Een school twijfelt. Wat is een goede volgende stap?", "Wijzen op de gratis proeflessen en de demo laten zien", "Elke dag bellen tot ze ja zeggen"),
  q("g5", "Je weet het antwoord op een vraag van een school niet. Wat doe je?", "Je verzint iets dat goed klinkt", "Je zegt eerlijk dat je het navraagt"),
  q("g6", "Hoe laat je in een gesprek de lessen zien?", "Met de demo in je portaal", "Je stuurt de bestanden van de lessen door"),
  q("g7", "Een school vraagt om korting. Wat zeg je?", "‘Prijs en voorwaarden spreekt CeritaStudio met u af. Ik zet het meteen door.’", "‘Ik geef u een deel van mijn commissie terug.’"),
  q("g8", "Wat is goed luisteren in een verkoopgesprek?", "Samenvatten wat je hoort: ‘Dus jullie zoeken…’", "Zo snel mogelijk je verhaal afmaken"),
  q("g9", "Een organisatie met vier locaties en veel begeleiders. Welk pakket past?", "Het pakket voor een praktijk of coach", "Het pakket voor de hele school of organisatie"),
  q("g10", "Wie maakt het voorstel, de prijs en het contract?", "Jij, zoals jij het wilt", "CeritaStudio"),
  q("g11", "Wanneer mag je verkoopopdrachten krijgen?", "Na de salestraining voor grote contracten en goedkeuring", "Meteen vanaf je eerste dag"),
  q("g12", "Na een goed gesprek wil een grote school verder. Wat doe je?", "Je zet de status bij in je portaal zodat CeritaStudio het voorstel kan maken", "Je stuurt zelf een factuur"),
  q("g13", "Een organisatie wil een contract met eigen voorwaarden. Wat doe je?", "Je zegt ja tegen alles", "Je zegt dat CeritaStudio dat met hen bespreekt"),
  q("g14", "Bij een grote organisatie beslissen meer mensen mee. Wat doe je?", "Je vraagt wie er meebeslist en nodigt die uit voor het gesprek", "Je praat alleen met de eerste persoon die je spreekt"),
];

export type Level = {
  id: LevelId;
  emoji: string;
  title: string;
  short: string;
  lessons: Lesson[];
  bank: QuizQuestion[];
};

export const LEVELS: Record<LevelId, Level> = {
  basis: {
    id: "basis",
    emoji: "🎓",
    title: "Basistraining",
    short: "Verplicht voor iedereen. Na de toets gaat je portaal open.",
    lessons: BASIS_LESSONS,
    bank: BASIS_BANK,
  },
  groot: {
    id: "groot",
    emoji: "🏅",
    title: "Salestraining grote contracten",
    short: "Word salespartner: voer verkoopgesprekken en krijg verkoopopdrachten.",
    lessons: GROOT_LESSONS,
    bank: GROOT_BANK,
  },
};

/** The same options in a different order, the same order for the same seed (one test). */
export function shuffled<T>(items: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The drawn questions of one test, in the order the server gave, each with shuffled options. */
export function quizFor(level: LevelId, ids: readonly string[], seed: string): QuizQuestion[] {
  return ids
    .map((id) => LEVELS[level].bank.find((x) => x.id === id))
    .filter((x): x is QuizQuestion => !!x)
    .map((x) => ({ ...x, options: shuffled(x.options, `${seed}-${x.id}`) }));
}

/** Score in percent for a number of right answers. */
export const scorePercent = (right: number, total = QUIZ_SIZE) => (total ? Math.round((right / total) * 100) : 0);
export const passed = (percent: number) => percent >= PASS_PERCENT;

export type TrainingRow = {
  level: string;
  lessons_done: string[];
  practice_done?: string[];
  quiz_best: number | null;
  quiz_attempts: number;
  passed_at: string | null;
  approved_at: string | null;
};

export const allLessonsDone = (level: LevelId, done: readonly string[]) =>
  LEVELS[level].lessons.every((l) => done.includes(l.id));

/** Where someone stands in one level, for the portal and Beheer. */
export function trainingStage(level: LevelId, t: TrainingRow | null | undefined) {
  const n = LEVELS[level].lessons.length;
  if (!t || (t.lessons_done.length === 0 && !t.passed_at))
    return { id: "niet_begonnen", label: "Nog niet begonnen", emoji: "⚪" } as const;
  if (level === "groot" && t.approved_at) return { id: "gecertificeerd", label: "Gecertificeerd", emoji: "🏅" } as const;
  if (t.passed_at)
    return level === "basis"
      ? ({ id: "geslaagd", label: "Geslaagd", emoji: "✅" } as const)
      : ({ id: "wacht", label: "Geslaagd, wacht op goedkeuring", emoji: "⏳" } as const);
  if (allLessonsDone(level, t.lessons_done)) return { id: "afgerond", label: "Lessen af, nog toetsen", emoji: "📝" } as const;
  return { id: "bezig", label: `Bezig (${t.lessons_done.length}/${n})`, emoji: "📖" } as const;
}

/**
 * The progress bar of the basistraining: the lessons, the four practice tasks and the test, each one step.
 * Practice is recommended but does not block the test.
 */
export function basisProgress(t: TrainingRow | null | undefined, practiceIds: readonly string[]) {
  const lessons = LEVELS.basis.lessons.length;
  const total = lessons + practiceIds.length + 1;
  if (t?.passed_at) return { done: total, total, percent: 100 };
  const done =
    (t?.lessons_done.filter((l) => LEVELS.basis.lessons.some((x) => x.id === l)).length ?? 0) +
    (t?.practice_done?.filter((p) => practiceIds.includes(p)).length ?? 0);
  return { done, total, percent: Math.round((done / total) * 100) };
}

export const CERTIFICATE = {
  title: "Certified CeritaStudio Sales Partner",
  note: "Dit certificaat laat zien dat je de salestraining van CeritaStudio hebt afgerond. Het is een bewijs van onze eigen training, geen officieel erkend diploma.",
} as const;
