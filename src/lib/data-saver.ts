/**
 * How often the app asks the server again, kept low so the app uses little data (the free Supabase
 * plan allows 5 GB a month and the first week after launch already used 5.6 GB). New messages still
 * arrive at once through realtime; these timers are only the safety net.
 */
export const POLL = {
  /** Unread badges (Berichten, Community). */
  unread: 45_000,
  /** Warnings, time-outs and answers to your reports on Home. */
  notices: 3 * 60_000,
  /** The report inbox for staff. */
  reports: 60_000,
} as const;

/** Stories change a few times a day at most: keep the list for 15 minutes. */
export const STORIES_STALE_MS = 15 * 60_000;

/**
 * A realtime change on a shared table (reactions, poll votes) only matters to this screen when it is
 * about one of the messages on it. A delete without the row's details is treated as relevant.
 */
export function touchesIds(
  payload: { new?: Record<string, unknown> | null; old?: Record<string, unknown> | null },
  col: string,
  ids: ReadonlySet<string>,
): boolean {
  const a = payload.new?.[col];
  const b = payload.old?.[col];
  if (a == null && b == null) return true;
  return (typeof a === "string" && ids.has(a)) || (typeof b === "string" && ids.has(b));
}
