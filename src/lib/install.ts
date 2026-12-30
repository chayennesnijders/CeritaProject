export type Platform = "ios" | "android" | "other";

/** Which phone is this, from the browser's user agent. */
export function platformOf(userAgent: string): Platform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "other";
}

/**
 * An iPhone or iPad (iPadOS presents itself as a Mac, but a Mac has no touch screen). These can only
 * use CeritaProject from the home screen until the app is public in the App Store.
 */
export const isAppleTouch = (userAgent: string, maxTouchPoints = 0) =>
  /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);

/**
 * Samsung Internet installs web apps in its own way, and Google Play Protect sometimes blocks
 * that install ("Onveilige app geblokkeerd"). Installing from Chrome works.
 */
/** True inside our own App Store / Play Store app (the iPhone app adds "CeritaApp" to its user agent). */
export const isNativeApp = (userAgent: string) =>
  /CeritaApp/i.test(userAgent) ||
  (typeof window !== "undefined" &&
    !!(
      window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }
    ).Capacitor?.isNativePlatform?.());

export const isSamsungBrowser = (userAgent: string) => /SamsungBrowser/i.test(userAgent);

/** Show the "put the app on your home screen" guide once, only on a phone, and not when it is already installed. */
export const shouldShowInstall = (p: { platform: Platform; standalone: boolean; seen: boolean }) =>
  p.platform !== "other" && !p.standalone && !p.seen;

export const INSTALL_STEPS: Record<"ios" | "android", { emoji: string; text: string }[]> = {
  ios: [
    { emoji: "🧭", text: "Open de app in Safari (niet in Instagram of TikTok)." },
    { emoji: "⬆️", text: "Tik onderaan op de Deel-knop: het vierkantje met een pijl omhoog." },
    { emoji: "➕", text: "Scroll naar beneden en tik op ‘Zet op beginscherm’." },
    {
      emoji: "✅",
      text: "Tik rechtsboven op ‘Voeg toe’. Open CeritaProject voortaan via het icoontje.",
    },
  ],
  android: [
    {
      emoji: "🌐",
      text: "Open de app in Chrome (niet in Samsung Internet: daar kan Google de installatie blokkeren).",
    },
    { emoji: "⋮", text: "Tik rechtsboven op de drie puntjes." },
    { emoji: "📲", text: "Tik op ‘App installeren’ of ‘Toevoegen aan startscherm’." },
    { emoji: "✅", text: "Bevestig. Open CeritaProject voortaan via het icoontje." },
  ],
};

/** How a member uses CeritaProject, noted once a day for Beheer (user_platforms, update-105). */
export type DeviceKind =
  | "iphone-app"
  | "iphone-beginscherm"
  | "iphone-browser"
  | "android-app"
  | "android-browser"
  | "computer";

export const DEVICE_LABEL: Record<DeviceKind, string> = {
  "iphone-app": "🍎 iPhone-app",
  "iphone-beginscherm": "🍎 iPhone, beginscherm",
  "iphone-browser": "🍎 iPhone, browser",
  "android-app": "🤖 Android-app",
  "android-browser": "🤖 Android, browser",
  computer: "💻 Computer",
};

/** The kind of device from the user agent, touch points and whether it runs like an app. */
export function deviceKind(
  userAgent: string,
  maxTouchPoints: number,
  standalone: boolean,
): DeviceKind {
  if (isAppleTouch(userAgent, maxTouchPoints)) {
    if (isNativeApp(userAgent)) return "iphone-app";
    return standalone ? "iphone-beginscherm" : "iphone-browser";
  }
  if (platformOf(userAgent) === "android") return standalone ? "android-app" : "android-browser";
  return "computer";
}

/**
 * Since the iPhone app is in the App Store, iPhone and iPad users can no longer use CeritaProject in
 * Safari or from the home screen: they get AppleStoreGate with the App Store button instead. Never
 * inside the store app, never on Android or a computer, and admins may keep testing in the browser.
 */
export function mustDownloadApp(p: {
  userAgent: string;
  maxTouchPoints: number;
  isAdmin: boolean;
  appStore: boolean;
}): boolean {
  if (!p.appStore || p.isAdmin) return false;
  return isAppleTouch(p.userAgent, p.maxTouchPoints) && !isNativeApp(p.userAgent);
}

/**
 * The browser inside TikTok, Instagram, Facebook or Snapchat. Those block the jump to the App Store
 * ("Actie kan niet worden voltooid"), so the website asks visitors there to open it in Safari or Chrome.
 */
export const isInAppBrowser = (userAgent: string) =>
  /TikTok|musical_ly|Bytedance|Instagram|FBAN|FBAV|FB_IAB|Snapchat/i.test(userAgent);
