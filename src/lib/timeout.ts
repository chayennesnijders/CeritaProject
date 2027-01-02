/**
 * Time-outs (update-113): during a time-out a member cannot use the group chats or private chats;
 * the rest of the app keeps working. The database refuses messages; this only shows it kindly.
 */
export const TIMEOUT_PARTS = "groepschats en privéchats";

/** The end of the active time-out, or null when there is none. */
export function activeTimeout(rows: readonly { until: string }[], now: number): string | null {
  const ends = rows.map((r) => r.until).filter((u) => Date.parse(u) > now);
  if (!ends.length) return null;
  return ends.reduce((a, b) => (Date.parse(a) > Date.parse(b) ? a : b));
}

export function timeoutUntilLabel(until: string): string {
  return new Date(until).toLocaleString("nl-NL", {
    timeZone: "Europe/Amsterdam",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Blocks (update-139): staff can block a member while they look into a serious report. A block is
 * a time-out without an end: group chats and private chats stay closed until staff lift it, and the
 * rest of the app stays open.
 */
export type ChatPause = { kind: "blok" } | { kind: "timeout"; until: string } | null;

export function chatPause(blocked: boolean, until: string | null): ChatPause {
  if (blocked) return { kind: "blok" };
  return until ? { kind: "timeout", until } : null;
}

/** What a report card says about a member who is blocked. */
export const BLOCK_LABEL = "Geblokkeerd voor chats tot jij het opheft";
