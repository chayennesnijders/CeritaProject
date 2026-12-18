/**
 * Who took the free trial lessons (trial_signups, update-89), for Beheer → Proeflessen: status per
 * sign-up, and a ready first e-mail. Never a price.
 */
export const TRIAL_STATUS = {
  nieuw: { emoji: "🆕", label: "Nieuw" },
  benaderd: { emoji: "✉️", label: "Benaderd" },
  intake: { emoji: "📋", label: "Intake gedaan" },
  klant: { emoji: "🎉", label: "Klant geworden" },
  geen_interesse: { emoji: "🙅", label: "Geen interesse" },
} as const;
export type TrialStatus = keyof typeof TRIAL_STATUS;
export const trialStatus = (s: string) => TRIAL_STATUS[s as TrialStatus] ?? TRIAL_STATUS.nieuw;

/** Counts for the top of the list. */
export function trialCounts(rows: readonly { status: string; downloads: number }[]) {
  return {
    total: rows.length,
    downloaded: rows.filter((r) => r.downloads > 0).length,
    open: rows.filter((r) => r.status === "nieuw").length,
    customers: rows.filter((r) => r.status === "klant").length,
  };
}

/** A friendly first e-mail after the trial lessons, as a mailto link. */
export function trialMailto(r: { email: string; name: string | null }) {
  const first = (r.name ?? "").trim().split(/\s+/)[0];
  const body = [
    first ? `Hoi ${first},` : "Hallo,",
    "",
    "Leuk dat je de proeflessen van CeritaStudio hebt bekeken! Hoe vond je ze?",
    "",
    "Wil je de lessen met je school of organisatie gebruiken? Dan denk ik graag met je mee over een pakket dat past. Je kunt ook meteen de intake doen: https://ceritaproject.nl/intake",
    "",
    "Hartelijke groet,",
    "CeritaStudio",
  ].join("\n");
  const q = new URLSearchParams({ subject: "Je proeflessen van CeritaStudio", body });
  return `mailto:${r.email}?${q.toString().replace(/\+/g, "%20")}`;
}
