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
export const PUSH_LATER_DAYS = 3;
export const PUSH_LATER_KEY = "cerita-meldingen-later";

export function pushSnoozed(laterAt: string | null, now: number): boolean {
  const t = Number(laterAt ?? 0);
  return Number.isFinite(t) && t > 0 && now - t < PUSH_LATER_DAYS * 86_400_000;
}

/** The moment we ask: right after someone did something they would like an answer to. */
export type PushAskReason = "chat" | "groep";
export const PUSH_ASK_TEXT: Record<PushAskReason, { title: string; body: string }> = {
  chat: {
    title: "Wil je een seintje als ze antwoorden?",
    body: "Zet meldingen aan, dan zie je meteen wanneer je verzoek is geaccepteerd of je een bericht krijgt.",
  },
  groep: {
    title: "Wil je een seintje als iemand reageert?",
    body: "Zet meldingen aan, dan zie je het als iemand op je bericht reageert of je noemt.",
  },
};

/** Beheer: per kind of device how many members have notifications that can arrive. */
export type PushCoverageRow = { platform: DeviceKind; people: number; with_push: number };

export function coverageTotals(rows: PushCoverageRow[]) {
  const people = rows.reduce((n, r) => n + r.people, 0);
  const withPush = rows.reduce((n, r) => n + r.with_push, 0);
  return { people, withPush, rate: people ? Math.round((withPush / people) * 100) : 0 };
}

export const percent = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : 0;
