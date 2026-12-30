/**
 * The App Store mail to the waiting list (update-129): "CeritaProject staat nu in de App Store". Only
 * for addresses that chose iPhone or 'weet ik niet' and have no account yet, each at most once; the
 * admin sends it by hand from Beheer → Wachtlijst. Their earlier mails gave them the home-screen steps,
 * so this one is real news, not a reminder.
 */
import type { LaunchKind } from "@/lib/launch-mail";

/** Who chose iPhone or did not know (or chose nothing) on the waiting list. */
export const forIphone = (store: string | null | undefined) =>
  (store ?? "beide") === "apple" || (store ?? "beide") === "beide";

export function appStoreSubject(kind: LaunchKind) {
  return kind === "ouder"
    ? "CeritaProject staat nu in de App Store"
    : "CeritaProject staat nu in de App Store 🍎";
}
