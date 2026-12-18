/**
 * The intake for schools and organisations (/intake): a few quick questions, an advice that fits,
 * and how they want to hear from us (mail, WhatsApp or a call). The owner then answers from
 * Beheer → Intakes, with ready messages and, when it fits, a school code. Never prices: those are
 * agreed afterwards.
 */
import { ORG_TYPES } from "@/lib/partner";

export type IntakeQuestion = {
  id: string;
  question: string;
  multi?: boolean;
  options: { id: string; emoji: string; text: string }[];
};

/** Kinds of organisation for CeritaProject (the same list klantenzoekers use), in two markets. */
export const INTAKE_ORG_TYPES = ORG_TYPES.filter((t) => t.brand === "project");

/** A label for an advice id, for Beheer. */
export const ADVICE_LABELS: Record<string, string> = {
  solo: "praktijk of coach",
  start: "startpakket",
  school: "team of afdeling",
  breed: "hele school of organisatie",
};

export const INTAKE_QUESTIONS: IntakeQuestion[] = [
  {
    id: "jongeren",
    question: "Met hoeveel jongeren werkt u ongeveer?",
    options: [
      { id: "s", emoji: "🌱", text: "Minder dan 100" },
      { id: "m", emoji: "🌿", text: "100 tot 300" },
      { id: "l", emoji: "🌳", text: "300 tot 800" },
      { id: "xl", emoji: "🏙️", text: "Meer dan 800" },
    ],
  },
  {
    id: "doel",
    question: "Waar wilt u vooral mee aan de slag?",
    multi: true,
    options: [
      { id: "zelfvertrouwen", emoji: "💪", text: "Zelfvertrouwen" },
      { id: "groep", emoji: "🤝", text: "Pesten en de groep" },
      { id: "stress", emoji: "😮‍💨", text: "Stress en druk" },
      { id: "gevoelens", emoji: "💬", text: "Praten over gevoelens" },
      { id: "online", emoji: "📱", text: "Online en social media" },
      { id: "eenzaam", emoji: "🫂", text: "Eenzaamheid" },
    ],
  },
  {
    id: "inzet",
    question: "Wat wilt u gebruiken?",
    options: [
      { id: "lessen", emoji: "🧑‍🏫", text: "Het lesmateriaal (lessen, workshops of groepsactiviteiten)" },
      { id: "app", emoji: "📱", text: "Alleen de CeritaProject-app voor onze jongeren" },
      { id: "beide", emoji: "✨", text: "Het lesmateriaal én de app" },
      { id: "weet", emoji: "🤔", text: "Weet ik nog niet" },
    ],
  },
  {
    id: "wie",
    question: "Wie gaat ermee werken?",
    options: [
      { id: "solo", emoji: "🧑‍⚕️", text: "Alleen ik, of met één collega (bijv. een praktijk)" },
      { id: "een", emoji: "🙋", text: "Een paar mentoren of begeleiders" },
      { id: "team", emoji: "👥", text: "Een team of afdeling" },
      { id: "alle", emoji: "🏫", text: "De hele school of organisatie" },
    ],
  },
  {
    id: "start",
    question: "Wanneer wilt u beginnen?",
    options: [
      { id: "nu", emoji: "🚀", text: "Zo snel mogelijk" },
      { id: "jaar", emoji: "📅", text: "Nog dit schooljaar" },
      { id: "volgend", emoji: "🗓️", text: "Volgend schooljaar" },
      { id: "kijken", emoji: "👀", text: "We kijken nog rond" },
    ],
  },
];

export const CONTACT_WAYS = [
  { id: "mail", emoji: "✉️", label: "Een mail" },
  { id: "whatsapp", emoji: "💬", label: "Een WhatsApp-bericht" },
  { id: "bellen", emoji: "📞", label: "Een belletje" },
] as const;
export type ContactWay = (typeof CONTACT_WAYS)[number]["id"];
export const contactWayLabel = (id: string) =>
  CONTACT_WAYS.find((c) => c.id === id)?.label ?? "Een mail";

export type IntakeAnswers = Record<string, string | string[]>;

export const intakeDone = (a: IntakeAnswers) =>
  INTAKE_QUESTIONS.every((q) =>
    q.multi ? Array.isArray(a[q.id]) && (a[q.id] as string[]).length > 0 : !!a[q.id],
  );

/** The answer texts, for the advice and for Beheer. */
export function intakeSummary(a: IntakeAnswers | null | undefined) {
  return INTAKE_QUESTIONS.map((q) => {
    const v = a?.[q.id];
    const ids = Array.isArray(v) ? v : v ? [v] : [];
    const texts = q.options.filter((o) => ids.includes(o.id)).map((o) => `${o.emoji} ${o.text}`);
    return { question: q.question, answer: texts.length ? texts.join(", ") : "–" };
  });
}

export type IntakeAdvice = {
  id: "solo" | "start" | "school" | "breed";
  title: string;
  text: string;
  includes: string[];
};

/** A package advice from the answers. No price: that follows in the proposal. */
export function intakeAdvice(a: IntakeAnswers): IntakeAdvice {
  const size = String(a["jongeren"] ?? "");
  const who = String(a["wie"] ?? "");
  const use = String(a["inzet"] ?? "");
  const lessons = use !== "app";
  const app = use !== "lessen";
  const includes = [
    ...(lessons
      ? [
          "Lessen en groepsactiviteiten met dia's, handleiding en werkbladen",
          "Eigen accounts voor mentoren of begeleiders, met één code",
        ]
      : []),
    ...(app ? ["De CeritaProject-app voor jongeren, in hun eigen leeftijdsgroep"] : []),
    "Hulp bij het starten",
  ];
  // One or two users (a practice or a coach): a small package, so nobody pays for unused places.
  if (who === "solo")
    return {
      id: "solo",
      title: "Pakket voor een praktijk of coach",
      text: "Voor één of twee begeleiders. Klein en passend: u betaalt niet voor plekken die u niet gebruikt.",
      includes,
    };
  if (who === "alle" || size === "xl" || (size === "l" && who !== "een"))
    return {
      id: "breed",
      title: "Pakket voor de hele school of organisatie",
      text: "Voor veel jongeren en meerdere teams. We stemmen samen af welke klassen of groepen meedoen en hoe u start.",
      includes,
    };
  if (who === "team" || size === "l" || size === "m")
    return {
      id: "school",
      title: "Pakket voor een team of afdeling",
      text: "Een paar mentoren of één afdeling gaat ermee aan de slag. Later uitbreiden kan altijd.",
      includes,
    };
  return {
    id: "start",
    title: "Startpakket",
    text: "Klein beginnen met een paar mentoren of begeleiders. Zo ervaart u eerst zelf hoe het werkt.",
    includes,
  };
}

export type IntakeContact = {
  organisation: string;
  org_type: string;
  city: string;
  contact_name: string;
  email: string;
  phone: string;
  preferred: string;
  privacy: boolean;
};

/** Why the contact part cannot be sent yet, or null. */
export function intakeProblem(c: IntakeContact): string | null {
  if (c.organisation.trim().length < 2) return "Vul de naam van uw school of organisatie in.";
  if (!INTAKE_ORG_TYPES.some((t) => t.id === c.org_type))
    return "Kies wat voor organisatie het is.";
  if (c.city.trim().length < 2) return "Vul de plaats in.";
  if (c.contact_name.trim().length < 2) return "Vul uw naam in.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email.trim())) return "Vul een geldig e-mailadres in.";
  if (!CONTACT_WAYS.some((w) => w.id === c.preferred))
    return "Kies hoe u het liefst bericht krijgt.";
  if (c.preferred !== "mail" && c.phone.replace(/\D/g, "").length < 9)
    return "Vul uw telefoonnummer in, zodat we u kunnen appen of bellen.";
  if (!c.privacy) return "Vink aan dat u de privacyverklaring hebt gelezen.";
  return null;
}

/** A first message the owner can send by mail or WhatsApp; with a school code when there is one. */
export function intakeReply(
  i: { contact_name: string; organisation: string },
  code?: string | null,
) {
  const first = i.contact_name.trim().split(/\s+/)[0] || i.contact_name.trim();
  const lines = [
    `Beste ${first},`,
    "",
    `Dank u wel voor de intake voor ${i.organisation}! Fijn dat u met CeritaStudio aan de slag wilt.`,
  ];
  if (code)
    lines.push(
      "",
      `Hierbij uw schoolcode: ${code}`,
      "Leraren maken hiermee een account op https://app.ceritaproject.nl/auth?rol=leraar en zien dan meteen de lessen.",
    );
  lines.push(
    "",
    "Heeft u nog vragen? Laat het gerust weten. Wilt u liever even bellen, dan plannen we een moment dat u uitkomt.",
    "",
    "Hartelijke groet,",
    "CeritaStudio",
  );
  return lines.join("\n");
}
