/**
 * Cerita Thuis: the AI conversation partner for parents and carers. Pure building blocks shared by
 * the chat screen and the server (/api/thuis). The system instruction lives on the server:
 * src/server/thuis/prompt.ts. Only the age group(s) of the children go to the AI, never a name.
 */
import { assessSafety, parseReply, type AiSafetyCheck, type SafetyLevel } from "@/lib/ceritabuddy";
import { CHILD_BANDS, type ChildBand } from "@/lib/child-age";

export const THUIS_NAME = "Cerita Thuis";
export const THUIS_MAX_MESSAGE = 2000;

/** Optional ways to start; Cerita Thuis also works without picking one. */
export const THUIS_STARTERS = [
  {
    id: "situatie",
    emoji: "🧩",
    label: "Er speelt iets met mijn kind",
    starter: "Er speelt iets met mijn kind waar ik over wil nadenken.",
    hint: "De ouder wil een situatie met het kind onderzoeken. Vraag eerst wat er gebeurt en wanneer, voordat je iets voorstelt.",
  },
  {
    id: "kwijt",
    emoji: "💭",
    label: "Ik wil even iets kwijt",
    starter: "Ik wil even iets kwijt.",
    hint: "De ouder wil vooral gehoord worden. Luister, vat samen en vraag pas later of meedenken welkom is.",
  },
  {
    id: "gesprek",
    emoji: "🗣️",
    label: "Een gesprek voorbereiden",
    starter: "Ik wil een gesprek met mijn kind voorbereiden.",
    hint: "De ouder wil een gesprek met het kind voorbereiden. Help met het moment, een eerste zin en wat te doen als het kind dichtklapt.",
  },
  {
    id: "zelf",
    emoji: "🌱",
    label: "Hoe gaat het eigenlijk met mij?",
    starter: "Ik merk dat het met mezelf niet zo lekker gaat.",
    hint: "Het gaat over de ouder zelf. Wees warm, normaliseer en kijk wat de ouder nodig heeft; let op signalen van uitputting of somberheid.",
  },
] as const;
export type ThuisStarterId = (typeof THUIS_STARTERS)[number]["id"];
export const thuisStarter = (id: string | null | undefined) =>
  THUIS_STARTERS.find((s) => s.id === id) ?? null;

/** How Cerita Thuis answers; the parent chooses. The safety rules are the same for both. */
export const THUIS_STYLES = [
  {
    id: "rustig",
    label: "Rustig en verdiepend",
    hint: "Neem de tijd, vraag door en help de ouder zelf tot inzicht te komen.",
  },
  {
    id: "kort",
    label: "Kort en praktisch",
    hint: "Houd het kort en concreet. Eén vraag of één kleine stap per antwoord.",
  },
] as const;
export type ThuisStyle = (typeof THUIS_STYLES)[number]["id"];
export const isThuisStyle = (x: unknown): x is ThuisStyle => THUIS_STYLES.some((s) => s.id === x);

/** App pages Cerita Thuis may point to with [[app:key]]. Only these exist for parents. */
export const THUIS_LINKS = {
  bibliotheek: { emoji: "📚", label: "Bibliotheek", to: "/handleidingen" },
  rust: { emoji: "🫧", label: "Rustmoment", to: "/rust" },
  dagboek: { emoji: "📔", label: "Mijn dagboek", to: "/dagboek" },
  stemming: { emoji: "📅", label: "Stemming en observaties", to: "/stemming" },
  dankbaar: { emoji: "🫙", label: "Dankbaar potje", to: "/dankbaar" },
} as const;
export type ThuisLinkKey = keyof typeof THUIS_LINKS;

export type ThuisReply = {
  text: string;
  choices: string[];
  links: ThuisLinkKey[];
  safety: boolean;
};

/** Split a finished reply into text, choice buttons, app buttons and the [[veilig]] mark. */
export function parseThuisReply(raw: string): ThuisReply {
  const links: ThuisLinkKey[] = [];
  const rest = raw.replace(/\[\[app:([a-z-]+)\]\]/gi, (_, key: string) => {
    const k = key.toLowerCase();
    if (k in THUIS_LINKS && !links.includes(k as ThuisLinkKey)) links.push(k as ThuisLinkKey);
    return "";
  });
  const p = parseReply(rest);
  return { text: p.text, choices: p.choices, links: links.slice(0, 3), safety: p.safety };
}

/**
 * Signs that a child (or the parent) is unsafe, said from a parent's side: a child who talks about
 * suicide or hurts themselves, abuse of a child, or a parent afraid of hurting their child.
 */
export const PARENT_RISK_PATTERN =
  "((kind|zoon|dochter|puber|tiener)\\s+(\\S+\\s+){0,4}(zelfmoord|niet\\s+meer\\s+(wil\\s+)?leven|dood\\s+wil|snijdt|zichzelf\\s+(\\S+\\s+){0,1}(pijn|beschadig|snij))" +
  "|ik\\s+(\\S+\\s+){0,2}(sla|schud|schop|knijp)\\s+(\\S+\\s+){0,2}(kind|zoon|dochter|baby)" +
  "|bang\\s+dat\\s+ik\\s+(\\S+\\s+){0,4}(iets\\s+)?(aandoe|pijn\\s+doe)" +
  "|(kind|zoon|dochter)\\s+(\\S+\\s+){0,4}(misbruikt|mishandeld|aangerand|verkracht|geslagen\\s+door))";
const parentRiskRe = new RegExp(PARENT_RISK_PATTERN, "i");

/** The safety layer for parents: the buddy's patterns, the parent patterns and the AI check. */
export function assessThuisSafety(text: string, aiCheck: AiSafetyCheck | null): SafetyLevel {
  const base = assessSafety(text, aiCheck);
  if (base !== "none") return base;
  return parentRiskRe.test(text) ? "zorg" : "none";
}

/** The children's age groups in plain words for the AI, e.g. "4–9 jaar en 13–15 jaar". */
export function childAgesText(bands: readonly ChildBand[]): string {
  const labels = CHILD_BANDS.filter((b) => bands.includes(b.id)).map(
    (b) => `${b.label} (${b.name})`,
  );
  if (!labels.length) return "";
  if (labels.length === 1) return labels[0]!;
  return `${labels.slice(0, -1).join(", ")} en ${labels.at(-1)}`;
}

export const FOLLOW_UP_AFTER_DAYS = 2;
export const FOLLOW_UP_UNTIL_DAYS = 14;
/** A conversation to come back to on the home screen: quiet for 2 to 14 days and not yet followed up. */
export function followUpCandidate<T extends { updated_at: string; followed_up_at: string | null }>(
  convs: readonly T[],
  now: number,
): T | null {
  const day = 86_400_000;
  return (
    convs.find((c) => {
      if (c.followed_up_at) return false;
      const age = now - new Date(c.updated_at).getTime();
      return age >= FOLLOW_UP_AFTER_DAYS * day && age <= FOLLOW_UP_UNTIL_DAYS * day;
    }) ?? null
  );
}
