/**
 * The third mail to the waiting list (update-112): not a reminder but a look at what is happening in the
 * app, with real numbers, and one short question about what holds people back. Only for addresses
 * without an account, each at most once; the admin sends it by hand from Beheer → Wachtlijst.
 */
import type { LaunchKind } from "@/lib/launch-mail";

export const FEEDBACK_REASONS = [
  { id: "vergeten", label: "Ik ben het vergeten" },
  { id: "onduidelijk", label: "Ik weet niet goed wat CeritaProject is" },
  { id: "geen-tijd", label: "Ik heb geen tijd gehad" },
  { id: "twijfel", label: "Ik twijfel of het bij mij past" },
  { id: "anders", label: "Anders" },
] as const;
export type FeedbackReason = (typeof FEEDBACK_REASONS)[number]["id"];

export const isFeedbackReason = (r: unknown): r is FeedbackReason =>
  FEEDBACK_REASONS.some((x) => x.id === r);

export function peekSubject(kind: LaunchKind) {
  return kind === "ouder"
    ? "Een kijkje bij CeritaProject"
    : "Er gebeurt van alles op CeritaProject 👀";
}

/**
 * A number for in the mail, honest and rounded down: "meer dan 300" from 100, "meer dan 50" from 50,
 * the exact number below that, and nothing at all below 10 (then the line is left out).
 */
export function peekCount(n: number): string | null {
  if (!Number.isFinite(n) || n < 10) return null;
  if (n >= 1000) return `meer dan ${(Math.floor(n / 1000) * 1000).toLocaleString("nl-NL")}`;
  if (n >= 100) return `meer dan ${Math.floor(n / 100) * 100}`;
  if (n >= 50) return `meer dan ${Math.floor(n / 10) * 10}`;
  return String(n);
}

export type PeekNumbers = { reads: number; posts: number; moods: number; mood_people_week: number };

/** The three lines of the mail; a line whose number is too small to say anything is left out. */
export function peekLines(n: PeekNumbers, parent: boolean): string[] {
  const reads = peekCount(n.reads);
  const posts = peekCount(n.posts);
  const people = n.mood_people_week >= 10 ? peekCount(n.mood_people_week) : null;
  const lines: string[] = [];
  if (reads)
    lines.push(
      parent
        ? `📖 Jongeren hebben de verhalen al ${reads} keer gelezen.`
        : `📖 Verhalen van jongeren zijn al ${reads} keer gelezen.`,
    );
  if (posts) lines.push(`💬 Er zijn al ${posts} groepsberichten verstuurd.`);
  if (people)
    lines.push(
      parent
        ? `🌈 Deze week hielden ${people} jongeren hun stemming bij en vonden ze herkenning bij elkaar.`
        : `🌈 Deze week hielden ${people} jongeren hun stemming bij. Je bent echt niet de enige.`,
    );
  return lines;
}

/** The answer link: only a random code per address, never the e-mail address. */
export function feedbackUrl(base: string, token: string, reason: FeedbackReason) {
  return `${base.replace(/\/$/, "")}/waarom?t=${encodeURIComponent(token)}&r=${reason}`;
}

/** The code in the example mail to the admin: the page shows it is an example and saves nothing. */
export const EXAMPLE_TOKEN = "voorbeeld";
