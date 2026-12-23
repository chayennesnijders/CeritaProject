/**
 * The parents' forum (update-107): parents post something and others reply underneath. No chat and
 * no private messages. Only parents and carers (and young parents of 18+ with the parents' corner)
 * can reach it; everything goes through the forum_* functions in the database.
 */
import { isMean } from "@/lib/kindness";
import { CHILD_BANDS, type ChildBand } from "@/lib/child-age";

export const FORUM_CATEGORIES = [
  { id: "emoties", emoji: "💭", label: "Emoties en buien" },
  { id: "pubers", emoji: "🧑", label: "Pubers" },
  { id: "school", emoji: "🎒", label: "School en vrienden" },
  { id: "slapen", emoji: "🌙", label: "Slapen en eten" },
  { id: "schermen", emoji: "📱", label: "Schermen en social media" },
  { id: "zelf", emoji: "💗", label: "Jij als ouder" },
  { id: "overig", emoji: "💬", label: "Iets anders" },
] as const;
export type ForumCategory = (typeof FORUM_CATEGORIES)[number]["id"];
export const isForumCategory = (v: unknown): v is ForumCategory =>
  FORUM_CATEGORIES.some((c) => c.id === v);
export const categoryInfo = (id: string) =>
  FORUM_CATEGORIES.find((c) => c.id === id) ?? FORUM_CATEGORIES[FORUM_CATEGORIES.length - 1]!;

export const isForumAge = (v: unknown): v is ChildBand => CHILD_BANDS.some((b) => b.id === v);

/** The same limits as the database checks. */
export const FORUM_TITLE_MIN = 3;
export const FORUM_TITLE_MAX = 120;
export const FORUM_BODY_MAX = 4000;
export const FORUM_REPLY_MAX = 2000;

/** Shown above the form and on the first visit. */
export const FORUM_RULES = [
  "Hier praat je met andere ouders en verzorgers. Jongeren kunnen dit forum niet zien.",
  "Je plaatst iets en anderen reageren eronder. Er is geen chat en er zijn geen privéberichten.",
  "Noem geen namen, school of woonplaats van je kind en plaats geen foto's. Zo blijft je kind onherkenbaar.",
  "Deel ervaringen, geen oordelen. Ieder gezin is anders.",
  "Geen telefoonnummers, adressen of afspraken om ergens anders verder te praten.",
  "Anoniem plaatsen kan: andere ouders zien dan geen naam. Bij een melding kan het team zien wie het plaatste.",
  "Andere ouders zijn geen hulpverleners. Maak je je echt zorgen? Bel de huisarts, het CJG of Veilig Thuis (0800-2000). Bij direct gevaar 112.",
] as const;

/** Things a parent should hear before posting, without blocking: mean words or contact details. */
export type ForumWarning = "mean" | "contact";

const CONTACT_RE =
  /((^|[^0-9])(\+31|0031|0)6[ -]?[0-9]{8}|@[a-z0-9._-]+\.[a-z]{2,}|\b(whatsapp|snapchat|insta(gram)?|telegram|facebook)\b|\b(mijn|ons) adres\b|\b(afspreken|privé (verder|appen|chatten)|dm me|pm me|stuur me een bericht)\b)/i;

export function forumWarnings(text: string): ForumWarning[] {
  const w: ForumWarning[] = [];
  if (isMean(text)) w.push("mean");
  if (CONTACT_RE.test(text)) w.push("contact");
  return w;
}

export const FORUM_WARNING_TEXT: Record<ForumWarning, string> = {
  mean: "Er staan woorden in die als kwetsend worden verborgen. Wil je het anders zeggen?",
  contact:
    "Je deelt misschien contactgegevens of wilt ergens anders verder praten. Op het forum blijft alles hier, voor de veiligheid van iedereen. Weet je het zeker?",
};

/** What is wrong with a new topic, or null when it can be posted. */
export function topicProblem(t: { category: string; title: string; body: string }): string | null {
  if (!isForumCategory(t.category)) return "Kies een onderwerp.";
  const title = t.title.trim();
  if (title.length < FORUM_TITLE_MIN) return "Geef je bericht een korte titel.";
  if (title.length > FORUM_TITLE_MAX)
    return `Je titel is te lang (max. ${FORUM_TITLE_MAX} tekens).`;
  const body = t.body.trim();
  if (!body) return "Schrijf wat je wilt vragen of delen.";
  if (body.length > FORUM_BODY_MAX) return `Je bericht is te lang (max. ${FORUM_BODY_MAX} tekens).`;
  return null;
}

export function replyProblem(body: string): string | null {
  const b = body.trim();
  if (!b) return "Schrijf eerst een reactie.";
  if (b.length > FORUM_REPLY_MAX) return `Je reactie is te lang (max. ${FORUM_REPLY_MAX} tekens).`;
  return null;
}

/** Name shown above a post: anonymous posts show no name at all. */
export const forumAuthor = (author: string | null | undefined) =>
  author?.trim() || "Anonieme ouder";
