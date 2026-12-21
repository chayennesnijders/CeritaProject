/**
 * The one launch mail to the waiting list ("De app is er!"), sent from Beheer → Wachtlijst through
 * Resend: one mail per address (never shared addresses), in batches, and each row is marked mailed_at
 * once its batch went out, so nobody gets it twice.
 */
export type LaunchKind = "jongere" | "ouder";

/** At most this many mails per server call (Resend's batch limit is 100). */
export const LAUNCH_BATCH = 80;

/** Which phone parts a waitlist row gets: its chosen store, both for "beide" or unknown. */
export function launchPhones(store: string | null | undefined) {
  if (store === "play") return { android: true, iphone: false };
  if (store === "apple") return { android: false, iphone: true };
  return { android: true, iphone: true };
}

export function launchSubject(kind: LaunchKind) {
  return kind === "ouder" ? "CeritaProject is er" : "De app is er! 💗";
}
