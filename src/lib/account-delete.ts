/** Accounts an admin may never remove from Beheer: their own, staff and coaches. */
export const PROTECTED_ROLES = ["owner", "admin", "moderator"] as const;

/** Why an admin may not delete this account, or null when it is allowed. */
export function canAdminDelete(x: {
  self: string;
  target: string;
  roles: string[];
  coach: boolean;
}): string | null {
  if (x.self === x.target)
    return "Je eigen account verwijder je via Profiel → Account verwijderen.";
  if (x.roles.some((r) => (PROTECTED_ROLES as readonly string[]).includes(r)))
    return "Dit is een account van het team. Haal eerst de rol weg in Beheer → Team.";
  if (x.coach) return "Dit is een coach. Zet de coach eerst uit in Beheer → Vragen → Coaches.";
  return null;
}
