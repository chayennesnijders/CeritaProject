import { PRESS } from "@/lib/press";

/**
 * "Waar ken je CeritaProject van?" (update-116): asked once when someone joins the waiting list or makes
 * an account. Only the choice is stored (waitlist.heard_from, the account's metadata heard_from), and
 * admins only see totals per choice (admin_heard_stats).
 */
export const HEARD_FROM = [
  { id: "tiktok", emoji: "🎵", label: "TikTok" },
  { id: "instagram", emoji: "📸", label: "Instagram" },
  { id: "youtube", emoji: "▶️", label: "YouTube" },
  { id: "snapchat", emoji: "👻", label: "Snapchat" },
  { id: "facebook", emoji: "👍", label: "Facebook" },
  { id: "nieuws", emoji: "📰", label: "Krant, radio of tv" },
  { id: "anders", emoji: "✨", label: "Anders" },
] as const;
export type HeardFrom = (typeof HEARD_FROM)[number]["id"];

export const isHeardFrom = (v: unknown): v is HeardFrom => HEARD_FROM.some((h) => h.id === v);

export const HEARD_QUESTION = "Waar ken je CeritaProject van?";
export const HEARD_MISSING = "Kies waar je CeritaProject van kent.";
export const HEARD_OTHER_MISSING = "Vertel kort waar je CeritaProject van kent.";
export const HEARD_OTHER_MAX = 60;

/** The "Anders, namelijk…" text as it is stored: trimmed, single spaces, at most 60 characters. */
export function cleanHeardOther(v: string | null | undefined): string {
  return (v ?? "").replace(/\s+/g, " ").trim().slice(0, HEARD_OTHER_MAX);
}

/**
 * Choices that ask a few words more (update-136): where exactly for "anders", which newspaper,
 * station or programme for "nieuws". Stored in the same heard_other field.
 */
export const HEARD_DETAIL = {
  anders: {
    question: "Waar dan? ✨",
    placeholder: "Bijvoorbeeld via school, een vriend of WhatsApp",
    missing: HEARD_OTHER_MISSING,
  },
  nieuws: {
    question: "Welke krant, zender of welk programma dan? 📰",
    placeholder: "Bijvoorbeeld Rodi Rijswijk of Feelgood Radio",
    missing: "Kies welke krant, radio of tv. Staat hij er niet bij? Kies Anders en typ hem.",
  },
} as const;
export type HeardDetail = keyof typeof HEARD_DETAIL;

/**
 * After "Krant, radio of tv": one button per outlet that wrote about us (from PRESS, so a new
 * article adds its outlet by itself), then "Anders" where people type which one.
 */
export const heardNewsOutlets = (items: readonly { outlet: string }[] = PRESS) => [
  ...new Set(items.map((p) => p.outlet)),
];
export const asksDetail = (v: unknown): v is HeardDetail =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(HEARD_DETAIL, v);

/** What is still missing: a choice, and for "anders" or "nieuws" a few words more. */
export function heardProblem(heard: unknown, other?: string | null): string | null {
  if (!isHeardFrom(heard)) return HEARD_MISSING;
  if (asksDetail(heard) && cleanHeardOther(other).length < 2) return HEARD_DETAIL[heard].missing;
  return null;
}

/** Every choice with its count (also the ones nobody chose yet), biggest first; "anders" stays last. */
export function heardCounts(counts: Record<string, number>) {
  const total = HEARD_FROM.reduce((a, h) => a + (counts[h.id] ?? 0), 0);
  const rows = HEARD_FROM.map((h) => ({ ...h, count: counts[h.id] ?? 0 }));
  const main = rows.filter((r) => r.id !== "anders").sort((a, b) => b.count - a.count);
  return { total, rows: [...main, rows.find((r) => r.id === "anders")!] };
}
