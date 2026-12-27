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
  { id: "anders", emoji: "✨", label: "Anders" },
] as const;
export type HeardFrom = (typeof HEARD_FROM)[number]["id"];

export const isHeardFrom = (v: unknown): v is HeardFrom => HEARD_FROM.some((h) => h.id === v);

export const HEARD_QUESTION = "Waar ken je CeritaProject van?";
export const HEARD_MISSING = "Kies waar je CeritaProject van kent.";

/** Every choice with its count (also the ones nobody chose yet), biggest first; "anders" stays last. */
export function heardCounts(counts: Record<string, number>) {
  const total = HEARD_FROM.reduce((a, h) => a + (counts[h.id] ?? 0), 0);
  const rows = HEARD_FROM.map((h) => ({ ...h, count: counts[h.id] ?? 0 }));
  const main = rows.filter((r) => r.id !== "anders").sort((a, b) => b.count - a.count);
  return { total, rows: [...main, rows.find((r) => r.id === "anders")!] };
}
