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
  { to: "/over-ons", emoji: "💛", label: "Over ons" },
] as const;

/**
 * "Ons verhaal" on /over-ons. Plain text, one paragraph per line; change it here to tell the story in
 * your own words.
 */
export const ABOUT_STORY = [
  "CeritaProject begon met één idee: geen jongere hoeft zich alleen te voelen met wat er in zijn of haar hoofd gebeurt.",
  "Echte verhalen helpen daarbij. Als je leest dat een leeftijdsgenoot hetzelfde meemaakt, voel je je minder alleen, en durf je er misschien zelf ook over te praten.",
  "Daarom bouwen we een plek waar jongeren veilig verhalen lezen en delen, steun vinden bij elkaar en bij coaches, en goed voor zichzelf leren zorgen. Samen met jongeren, ouders, scholen en organisaties.",
];

/** Login links that open the right sign-up option straight away. */
export const loginFor = (rol: "jongere" | "ouder" | "leraar" | "klantenzoeker", code?: string) => {
  const q = new URLSearchParams({ rol });
  if (code) q.set("code", code);
  return `${APP_URL}/auth?${q}`;
};
