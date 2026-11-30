/**
 * Every notice can be put away by its member (remembered on this device): answers to your reports,
 * warnings and time-outs from the admins, the tester card and each line on the Meldingen page.
 * Answers also disappear by themselves after two weeks. Something new (another message, a newer
 * warning, more progress) shows again.
 */
export const NOTICE_DAYS = 14;

export const warningKey = (createdAt: string) => `w:${createdAt}`;
export const timeoutKey = (until: string) => `t:${until}`;
/** The tester card: hidden until the progress changes (a finished list stays hidden). */
export const testerKey = (role: string, done: number) => `tester:${role}:${done}`;
/** A line on the Meldingen page: hidden until its number changes (e.g. another new message). */
export const inboxKey = (item: { id: string; count: number }) => `inbox:${item.id}:${item.count}`;

/**
 * Put-away Meldingen lines whose kind is gone now (everything read, game no longer your turn): forget
 * them, so the next new message or turn shows again even when it brings back the same number.
 */
export const goneInboxKeys = (seen: ReadonlySet<string>, items: readonly { id: string }[]) => {
  const ids = new Set(items.map((i) => i.id));
  return [...seen].filter(
    (k) => k.startsWith("inbox:") && !ids.has(k.slice(6, k.lastIndexOf(":"))),
  );
};

export const visibleInbox = <T extends { id: string; count: number }>(
  items: readonly T[],
  seen: ReadonlySet<string>,
) => items.filter((i) => !seen.has(inboxKey(i)));

/** Which report answers still show. */
export function visibleResponses<T extends { id: string; responded_at: string | null }>(
  rows: readonly T[],
  seen: ReadonlySet<string>,
  now = Date.now(),
): T[] {
  return rows.filter(
    (r) =>
      !seen.has(r.id) &&
      !!r.responded_at &&
      now - Date.parse(r.responded_at) < NOTICE_DAYS * 86_400_000,
  );
}

/** Whether the latest warning still shows. */
export const warningVisible = (w: { created_at: string } | null, seen: ReadonlySet<string>) =>
  !!w && !seen.has(warningKey(w.created_at));

export const SEEN_EVENT = "cerita-gezien";

const storeKey = (uid: string) => `cerita-gezien-meldingen-${uid}`;

export function readSeen(uid: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(storeKey(uid)) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

/** Forget put-away notices (see goneInboxKeys). */
export function forgetSeen(uid: string, keys: readonly string[]): Set<string> {
  const next = readSeen(uid);
  if (!keys.some((k) => next.has(k))) return next;
  for (const k of keys) next.delete(k);
  try {
    localStorage.setItem(storeKey(uid), JSON.stringify([...next]));
    window.dispatchEvent(new Event(SEEN_EVENT));
  } catch {
    /* nothing remembered on this device */
  }
  return next;
}

export function markSeen(uid: string, key: string): Set<string> {
  const next = readSeen(uid);
  next.add(key);
  try {
    // Keep the list small: only the latest 100.
    localStorage.setItem(storeKey(uid), JSON.stringify([...next].slice(-100)));
  } catch {
    /* not remembered on this device: it shows again next time */
  }
  // Let the bell, the home banner and the Meldingen page update together.
  try {
    window.dispatchEvent(new Event(SEEN_EVENT));
  } catch {
    /* no window (tests) */
  }
  return next;
}
