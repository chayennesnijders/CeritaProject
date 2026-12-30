/**
 * The one push "CeritaProject staat in de App Store" (Beheer → Overzicht, notifyAppStore): only for
 * people who use CeritaProject on an iPhone or iPad outside the store app (their device kind is
 * iphone-beginscherm or iphone-browser) and who have no App Store app token yet (apns:).
 */
export const APP_STORE_PUSH = {
  title: "CeritaProject staat in de App Store 🎉",
  body: "Download de app en log in met hetzelfde account. Alles staat er gewoon in.",
} as const;
export const APP_STORE_PUSH_ACTION = "app_store_push_2026-12-30";

export function appStorePushTargets(
  tokens: { user_id: string; token: string }[],
  platforms: ReadonlyMap<string, string>,
): string[] {
  const hasApp = new Set(tokens.filter((t) => t.token.startsWith("apns:")).map((t) => t.user_id));
  const out = new Set<string>();
  for (const t of tokens) {
    if (t.token.startsWith("apns:") || hasApp.has(t.user_id)) continue;
    const p = platforms.get(t.user_id);
    if (p === "iphone-beginscherm" || p === "iphone-browser") out.add(t.user_id);
  }
  return [...out];
}
