import { supabase } from "@/integrations/supabase/client";
import { resolveFirebaseConfig, type FirebaseWebConfig } from "@/lib/firebase-config";
import { getFirebaseWebConfig } from "@/lib/push.functions";
import { APNS_PREFIX } from "@/lib/apns";
import { isNativeApp } from "@/lib/install";

type Listener = { remove: () => void };
type NativePush = {
  checkPermissions: () => Promise<{ receive: string }>;
  requestPermissions: () => Promise<{ receive: string }>;
  register: () => Promise<void>;
  // The plugin object the iPhone app injects returns the listener itself; @capacitor/core a promise.
  addListener: (event: string, cb: (e: never) => void) => Listener | Promise<Listener>;
};

/** The iPhone app's push plugin (Capacitor), or null in a browser. */
function nativePush(): NativePush | null {
  if (typeof window === "undefined" || !isNativeApp(navigator.userAgent)) return null;
  const cap = (window as Window & { Capacitor?: { Plugins?: { PushNotifications?: NativePush } } })
    .Capacitor;
  return cap?.Plugins?.PushNotifications ?? null;
}

/** Asks Apple for this iPhone's token and stores it (as apns:<token>) for this member. */
async function registerNative(p: NativePush, userId: string): Promise<boolean> {
  const token = await new Promise<string | null>((resolve) => {
    const subs: (Listener | Promise<Listener>)[] = [];
    let settled = false;
    const done = (t: string | null) => {
      if (settled) return;
      settled = true;
      resolve(t);
      for (const s of subs) void Promise.resolve(s).then((l) => l.remove()).catch(() => {});
    };
    subs.push(p.addListener("registration", (e: { value: string }) => done(e.value)));
    subs.push(p.addListener("registrationError", () => done(null)));
    setTimeout(() => done(null), 15000);
    void p.register();
  });
  if (!token) return false;
  return saveToken(APNS_PREFIX + token, userId);
}

/**
 * Store this device's token for the member who is logged in. claim_push_token (update-80) also takes
 * it over from someone who was logged in on this phone before; without that update, a plain upsert.
 */
async function saveToken(token: string, userId: string): Promise<boolean> {
  const claimed = await supabase.rpc("claim_push_token", { _token: token });
  if (!claimed.error) return true;
  if (claimed.error.code !== "PGRST202") return false;
  const { error } = await supabase.from("push_tokens").upsert({ token, user_id: userId });
  return !error;
}

// In the iPhone app: open the right page when a notification is tapped, and refresh the token on
// every start when notifications are already allowed (Apple can change it).
if (typeof window !== "undefined") {
  const p = nativePush();
  if (p) {
    void p.addListener(
      "pushNotificationActionPerformed",
      (e: { notification?: { data?: { link?: string } } }) => {
        const link = e.notification?.data?.link;
        if (link && link.startsWith("/")) window.location.assign(link);
      },
    );
    void p.checkPermissions().then(async ({ receive }) => {
      if (receive !== "granted") return;
      const { data } = await supabase.auth.getUser();
      if (data.user) await registerNative(p, data.user.id);
    });
  }
}

/** What was wrong the last time push could not be set up (names only, shown in the message). */
let lastProblems: string[] = [];
let loading: Promise<FirebaseWebConfig | null> | undefined;

/** Firebase settings from the build, or else from the server at runtime. */
function loadConfig(): Promise<FirebaseWebConfig | null> {
  loading ??= (async () => {
    const built = resolveFirebaseConfig(import.meta.env as Record<string, string | undefined>);
    if (built.config) return built.config;
    try {
      const fromServer = await getFirebaseWebConfig();
      lastProblems = fromServer.problems;
      return fromServer.config;
    } catch {
      lastProblems = built.problems;
      return null;
    }
  })();
  return loading;
}

/**
 * The app's one service worker (push + offline screen). The Firebase settings go in its address; the
 * address must be the same everywhere, or the browser would swap one registration for another.
 */
function serviceWorkerUrl(fb: FirebaseWebConfig | null) {
  if (!fb) return "/firebase-messaging-sw.js";
  const { vapidKey: _vapid, ...config } = fb;
  return `/firebase-messaging-sw.js?${new URLSearchParams(config)}`;
}

// Fetch the settings as soon as the app opens: asking for permission must happen right after a tap,
// so there is no time to wait for the server then.
if (typeof window !== "undefined") void loadConfig();

/** Register the service worker on every page, so the offline screen also works before logging in. */
export async function registerAppServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const fb = await loadConfig();
  await navigator.serviceWorker.register(serviceWorkerUrl(fb)).catch(() => {});
}

export type PushResult =
  "registered" | "not-configured" | "unsupported" | "update-app" | "open-in-new-tab" | "denied";

/** Whether this device already gets pushes (in the iPhone app: asked from Apple, not the browser). */
export async function pushAllowed(): Promise<boolean> {
  try {
    const native = nativePush();
    if (native) return (await native.checkPermissions()).receive === "granted";
    return typeof Notification !== "undefined" && Notification.permission === "granted";
  } catch {
    return false;
  }
}

// Call from a click handler.
export async function enablePush(userId: string): Promise<PushResult> {
  const native = nativePush();
  if (native) {
    const { receive } = await native.requestPermissions();
    if (receive !== "granted") return "denied";
    if (await registerNative(native, userId)) return "registered";
    lastProblems = []; // Apple gave no token: the Vercel hint does not apply here
    return "not-configured";
  }
  // An iPhone app built before push came in (no plugin): only a newer version helps.
  if (isNativeApp(navigator.userAgent)) return "update-app";
  const fb = await loadConfig();
  if (!fb) {
    loading = undefined; // try again next time (maybe the settings were just fixed)
    return "not-configured";
  }
  const { vapidKey, ...config } = fb;
  const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
  const { initializeApp, getApps } = await import("firebase/app");
  if (!("Notification" in window) || !(await isSupported())) return "unsupported";
  if (window.top !== window.self) return "open-in-new-tab";
  const perm =
    Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (perm !== "granted") return "denied";
  const reg = await navigator.serviceWorker.register(serviceWorkerUrl(fb));
  const app = getApps()[0] ?? initializeApp(config);
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: reg });
  if (!token) return "denied";
  if (await saveToken(token, userId)) return "registered";
  lastProblems = []; // saving failed, not a Vercel setting
  return "not-configured";
}

export const pushMessages: Record<PushResult, string> = {
  registered: "Pushmeldingen staan aan op dit apparaat.",
  "not-configured": "Pushmeldingen zijn nog niet ingesteld.",
  unsupported:
    "Deze browser ondersteunt geen pushmeldingen. Op iPhone: zet de app eerst op je beginscherm.",
  "update-app":
    "Deze versie van de app kan nog geen meldingen. Installeer de nieuwste versie uit de App Store of TestFlight.",
  "open-in-new-tab": "Open de app in een eigen tabblad om meldingen aan te zetten.",
  denied: "Meldingen zijn geblokkeerd. Zet ze aan in de instellingen van je telefoon of browser.",
};

/** The message for a result; for "not ingesteld" it also says which Firebase setting is missing. */
export function pushMessage(r: PushResult) {
  if (r === "not-configured" && lastProblems.length)
    return `${pushMessages[r]} Controleer in Vercel: ${lastProblems.join("; ")}.`;
  return pushMessages[r];
}

// Shows pushes as an in-app toast while the app is open (browsers don't show them in the foreground).
export async function listenForeground(
  onPush: (p: { title: string; body: string; link?: string | undefined }) => void,
) {
  if (typeof window === "undefined" || !("Notification" in window)) return () => {};
  if (Notification.permission !== "granted") return () => {};
  const fb = await loadConfig();
  if (!fb) return () => {};
  const { vapidKey: _vapid, ...config } = fb;
  const { getMessaging, onMessage, isSupported } = await import("firebase/messaging");
  const { initializeApp, getApps } = await import("firebase/app");
  if (!(await isSupported())) return () => {};
  const app = getApps()[0] ?? initializeApp(config);
  return onMessage(getMessaging(app), (m) => {
    onPush({
      title: m.notification?.title ?? "Cerita",
      body: m.notification?.body ?? "",
      link: m.data?.["link"],
    });
  });
}
