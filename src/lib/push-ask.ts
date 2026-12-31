import type { DeviceKind } from "@/lib/install";

/**
 * When and how the app asks members to switch on notifications. On an iPhone in the browser a
 * button cannot work (Apple only allows pushes from the home screen or the store app), so those
 * members get the home-screen steps instead.
 */
export type PushAskMode = "button" | "homescreen";

export function pushAskMode(kind: DeviceKind): PushAskMode {
  return kind === "iphone-browser" ? "homescreen" : "button";
}

/** "Later" on the Home card or the small question waits this many days. */
export const PUSH_LATER_DAYS = 7;
export const PUSH_LATER_KEY = "cerita-meldingen-later";
/** "Nee, liever niet": never asked again with a pop-up or card (Profiel → Meldingen stays). */
export const PUSH_NO_KEY = "cerita-meldingen-nee";
/** How often the small question was shown on this device; it never comes more than twice. */
export const PUSH_ASKED_KEY = "cerita-meldingen-gevraagd";
export const PUSH_MAX_ASKS = 2;

export function pushSnoozed(laterAt: string | null, now: number): boolean {
  const t = Number(laterAt ?? 0);
  return Number.isFinite(t) && t > 0 && now - t < PUSH_LATER_DAYS * 86_400_000;
}

/** May the small question pop up? Never after "Nee", at most twice and not within a week of "Later". */
export function mayAskPush(opts: {
  no: string | null;
  asked: string | null;
  laterAt: string | null;
  now: number;
}): boolean {
  if (opts.no === "1") return false;
  if ((Number(opts.asked ?? 0) || 0) >= PUSH_MAX_ASKS) return false;
  return !pushSnoozed(opts.laterAt, opts.now);
}

/** The moment we ask: right after someone did something they would like an answer to. */
export type PushAskReason = "chat" | "groep" | "lid";
export const PUSH_ASK_TEXT: Record<PushAskReason, { title: string; body: string }> = {
  chat: {
    title: "Wil je een seintje als ze antwoorden?",
    body: "Dan zie je meteen wanneer je verzoek is geaccepteerd of je een bericht krijgt.",
  },
  groep: {
    title: "Wil je een seintje als iemand reageert?",
    body: "Dan zie je het als iemand op je bericht reageert of je noemt. Zo hoef je niets te missen.",
  },
  lid: {
    title: "Wil je een seintje als iemand op jouw bericht reageert?",
    body: "Je zit nu in de groep. Met meldingen zie je het meteen als iemand je antwoordt of noemt.",
  },
};

/** What notifications do and do not bring, shown with every question. */
export const PUSH_YOU_GET = [
  "Iemand reageert op jouw bericht of noemt je",
  "Je krijgt een chatverzoek of privébericht",
  "Je krijgt een compliment of het is jouw beurt in een spelletje",
] as const;
export const PUSH_YOU_DONT_GET = [
  "Geen melding bij elk groepsbericht (alleen als je dat zelf aanzet met de 🔔 in een groep)",
  "Niets tijdens je stille uren, die stel je in bij Profiel → Meldingen",
] as const;

/** Beheer: per kind of device how many members have notifications that can arrive. */
export type PushCoverageRow = { platform: DeviceKind; people: number; with_push: number };

export function coverageTotals(rows: PushCoverageRow[]) {
  const people = rows.reduce((n, r) => n + r.people, 0);
  const withPush = rows.reduce((n, r) => n + r.with_push, 0);
  return { people, withPush, rate: people ? Math.round((withPush / people) * 100) : 0 };
}

export const percent = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : 0;
