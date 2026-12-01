/** The public website (ceritaproject.nl). The app itself lives on app.ceritaproject.nl. */

/** Where logging in and the app are, also when the site is opened on ceritaproject.nl. */
export const APP_URL = "https://app.ceritaproject.nl";

/** The Android app in Google Play. */
export const PLAY_URL = "https://play.google.com/store/apps/details?id=com.ceritaproject.mijnapp";

/** The website's menu: one path for every visitor. */
export const SITE_NAV = [
  { to: "/voor-jongeren", emoji: "🙋", label: "Jongeren" },
  { to: "/voor-ouders", emoji: "👨‍👩‍👧", label: "Ouders" },
  { to: "/voor-organisaties", emoji: "🏫", label: "Scholen en organisaties" },
  { to: "/klantenzoeker", emoji: "💼", label: "Werken vanuit huis" },
] as const;

/** Login links that open the right sign-up option straight away. */
export const loginFor = (rol: "jongere" | "ouder" | "leraar" | "klantenzoeker", code?: string) => {
  const q = new URLSearchParams({ rol });
  if (code) q.set("code", code);
  return `${APP_URL}/auth?${q}`;
};
