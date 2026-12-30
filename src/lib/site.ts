/** The public website (ceritaproject.nl). The app itself lives on app.ceritaproject.nl. */

/** Where logging in and the app are, also when the site is opened on ceritaproject.nl. */
export const APP_URL = "https://app.ceritaproject.nl";

/**
 * Is the app open for everyone yet? While false, the website sends young people to the waitlist
 * instead of the login screen and shows no store buttons. Switch to true at launch.
 */
export const APP_LIVE = true;

/**
 * The iPhone app is public in the App Store (since 30 December 2026). With this on, iPhones get the
 * App Store button everywhere straight away, without waiting for Apple's lookup.
 */
export const APP_STORE_LIVE = true;

/** Where young people sign up while the app is not open yet. */
export const WAITLIST_PATH = "/wachtlijst";

/** The Android app in Google Play. */
export const PLAY_URL = "https://play.google.com/store/apps/details?id=com.ceritaproject.mijnapp";

/** The iPhone app in the App Store (Apple ID 6840020970). */
export const APP_STORE_URL = "https://apps.apple.com/nl/app/ceritaproject/id6840020970";

/**
 * Which store button(s) to show: the one for this phone, or both on a computer. Inside the store apps
 * themselves none (Apple does not allow links to other app stores, and you already have the app).
 */
export function storeLinks(p: {
  platform: "ios" | "android" | "other";
  native: boolean;
  /** Is the iPhone app public in the App Store yet? Until then iPhones get the home-screen steps. */
  appStore: boolean;
}) {
  const apple = { id: "apple" as const, label: "Download in de App Store", href: APP_STORE_URL };
  const google = { id: "google" as const, label: "Download in Google Play", href: PLAY_URL };
  if (p.native) return [];
  if (p.platform === "ios") return p.appStore ? [apple] : [];
  if (p.platform === "android") return [google];
  return p.appStore ? [apple, google] : [google];
}

/** Apple's public lookup for the iPhone app: it only finds the app once it is public in the store. */
export const APP_STORE_LOOKUP = "https://itunes.apple.com/lookup?id=6840020970&country=nl";

/** Reads Apple's lookup answer: is the app public in the Dutch App Store? */
export function appStoreLiveFrom(json: unknown): boolean {
  if (!json || typeof json !== "object") return false;
  const { resultCount, results } = json as { resultCount?: unknown; results?: unknown };
  return (
    typeof resultCount === "number" &&
    resultCount > 0 &&
    Array.isArray(results) &&
    results.some((r) => String((r as { trackId?: unknown })?.trackId) === "6840020970")
  );
}

/**
 * CeritaStudio has its own address: ceritastudio.nl is the same app, opening on the platform page
 * (/ceritastudio). src/server.ts sends "/" there; sign-up and confirmation links stay on the address the
 * visitor came from, so their login lands on ceritastudio.nl too.
 */
export const STUDIO_URL = "https://ceritastudio.nl";
export const STUDIO_HOSTS = ["ceritastudio.nl", "www.ceritastudio.nl"] as const;
export const isStudioHost = (host: string | null | undefined) =>
  !!host && (STUDIO_HOSTS as readonly string[]).includes(host.toLowerCase().replace(/:\d+$/, ""));
/** Sign-up for CeritaStudio on the address the visitor is on (ceritastudio.nl or the app). */
export const studioSignup = (kant: "org" | "talent") => `/studio-aanmelden?kant=${kant}`;
/** CeritaStudio's own login page. */
export const STUDIO_LOGIN = "/studio-aanmelden?inloggen=1";

/** The CeritaStudio menu on the platform's own pages. */
export const STUDIO_NAV = [
  { to: "/ceritastudio", emoji: "✨", label: "Het platform" },
  { to: "/voor-organisaties", emoji: "📚", label: "De lessen" },
  { to: "/klantenzoeker", emoji: "💼", label: "Werken vanuit huis" },
] as const;

/** The website's menu: one path for every visitor. */
export const SITE_NAV = [
  { to: "/voor-jongeren", emoji: "🙋", label: "Jongeren" },
  { to: "/voor-ouders", emoji: "👨‍👩‍👧", label: "Ouders" },
  { to: "/voor-organisaties", emoji: "📚", label: "De lessen" },
  { to: "/klantenzoeker", emoji: "💼", label: "Werken vanuit huis" },
  { to: "/over-ons", emoji: "💛", label: "Over ons" },
] as const;

/**
 * "Ons verhaal" on /over-ons. Plain text, one paragraph per line; change it here to tell the story in
 * your own words.
 */
export const ABOUT_STORY = [
  "CeritaProject begon met één idee: geen jongere hoeft zich alleen te voelen met wat er in zijn of haar hoofd gebeurt.",
  "Echte verhalen helpen daarbij. Als je leest dat een leeftijdsgenoot hetzelfde meemaakt, voel je je minder alleen en durf je er misschien zelf ook over te praten.",
  "Daarom bouwen we een plek waar jongeren veilig verhalen lezen en delen, steun vinden bij elkaar en bij coaches en goed voor zichzelf leren zorgen. Samen met jongeren, ouders, scholen en organisaties.",
];

/** Login links that open the right sign-up option straight away. */
export const loginFor = (
  rol: "jongere" | "ouder" | "leraar" | "klantenzoeker" | "studio",
  code?: string,
  kant?: "org" | "talent",
) => {
  const q = new URLSearchParams({ rol });
  if (code) q.set("code", code);
  if (kant) q.set("kant", kant);
  return `${APP_URL}/auth?${q}`;
};
