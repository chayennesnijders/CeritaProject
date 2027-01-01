import { useEffect, useState } from "react";
import { Riti } from "@/components/Riti";
import { Button } from "@/components/ui/button";
import { HomeScreenSteps, StoreButtons } from "@/components/SiteLayout";
import { APP_STORE_URL, PLAY_URL } from "@/lib/site";
import { useAppStoreLive } from "@/lib/use-app-store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DismissButton } from "@/components/DismissButton";
import {
  INSTALL_STEPS,
  isAppleTouch,
  isSamsungBrowser,
  isInAppBrowser,
  isNativeApp,
  mustDownloadApp,
  platformOf,
  shouldShowInstall,
  type Platform,
} from "@/lib/install";

// New key since the store apps exist, so phone users who saw the old home-screen guide see this once.
const SEEN_KEY = "cerita-app-download-uitleg";
// The home-screen card for iPhones and iPads stays until they put it away or add the app.
const CARD_KEY = "cerita-beginscherm-kaart";
// The one-time "now in the App Store" message for iPhones that use the web app.
const APP_STORE_SEEN_KEY = "cerita-appstore-melding";

/**
 * On a phone browser: download the app from the right store and log in with the same account (one
 * account everywhere). Putting the website on the home screen stays as a fallback underneath.
 */
export function InstallGuide({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [platform, setPlatform] = useState<Platform>("ios");
  const [samsung, setSamsung] = useState(false);
  useEffect(() => {
    const p = platformOf(navigator.userAgent);
    setPlatform(p === "other" ? "ios" : p);
    setSamsung(isSamsungBrowser(navigator.userAgent));
  }, []);
  const appStore = useAppStoreLive();
  const steps = INSTALL_STEPS[platform === "android" ? "android" : "ios"];
  if (platform === "ios" && !appStore)
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="max-h-[90dvh] max-w-sm overflow-y-auto rounded-3xl"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <div className="flex justify-center">
            <Riti size={90} expression="blij" />
          </div>
          <DialogHeader>
            <DialogTitle className="text-center">Zet de app op je beginscherm 📲</DialogTitle>
            <DialogDescription className="text-center">
              Dan open je CeritaProject voortaan met één tik, net als een gewone app.
            </DialogDescription>
          </DialogHeader>
          <HomeScreenSteps />
          <p className="text-center text-xs text-muted-foreground">
            Staat de app straks in de App Store? Dan laten we het je hier weten. Je account blijft
            hetzelfde.
          </p>
          <Button className="w-full rounded-full" onClick={() => onOpenChange(false)}>
            Begrepen!
          </Button>
        </DialogContent>
      </Dialog>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] max-w-sm overflow-y-auto rounded-3xl"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="flex justify-center">
          <Riti size={100} expression="blij" />
        </div>
        <DialogHeader>
          <DialogTitle className="text-center">Download de app 📲</DialogTitle>
          <DialogDescription className="text-center">
            CeritaProject staat in de App Store en Google Play. Log in de app in met{" "}
            <b>hetzelfde e-mailadres en wachtwoord</b>: het is één account, met al je verhalen, je
            diertje en je berichten.
          </DialogDescription>
        </DialogHeader>
        <StoreButtons className="justify-center" />
        <p className="text-center text-xs text-muted-foreground">
          Heb je de app al? Open hem en log in. Je hoeft niets opnieuw te doen.
        </p>
        <details className="rounded-2xl bg-muted/50 p-3 text-sm">
          <summary className="cursor-pointer font-semibold">
            Liever niets downloaden? Zet de website op je beginscherm
          </summary>
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
              {(["ios", "android"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPlatform(p)}
                  className={`rounded-full py-1.5 text-sm font-semibold ${platform === p ? "bg-card shadow-soft" : ""}`}
                >
                  {p === "ios" ? "🍎 iPhone" : "🤖 Android"}
                </button>
              ))}
            </div>
            {platform === "android" && samsung && (
              <div className="rounded-2xl border-2 border-primary bg-card p-3 text-sm">
                <p className="font-semibold">Je gebruikt Samsung Internet</p>
                <p className="mt-1 text-muted-foreground">
                  Daar blokkeert Google Play Protect soms de installatie (&lsquo;Onveilige app
                  geblokkeerd&rsquo;). Dat ligt niet aan CeritaProject. Kopieer het adres{" "}
                  <b>app.ceritaproject.nl</b> en open het in
                  <b> Chrome</b>; daar werkt installeren wel.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(window.location.origin).catch(() => {});
                  }}
                  className="mt-2 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                >
                  📋 Adres kopiëren
                </button>
              </div>
            )}
            <ol className="space-y-2">
              {steps.map((s, i) => (
                <li key={i} className="flex items-start gap-3 rounded-2xl bg-muted p-3 text-sm">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-base text-primary-foreground">
                    {s.emoji}
                  </span>
                  <span className="pt-1">
                    <strong>Stap {i + 1}.</strong> {s.text}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </details>
        <Button className="w-full rounded-full" onClick={() => onOpenChange(false)}>
          Begrepen!
        </Button>
      </DialogContent>
    </Dialog>
  );
}

/** Shows the guide once on a phone where the app is not on the home screen yet. */
export function AutoInstallGuide() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // iPhones and iPads get the card at the top of the app (HomeScreenCard) and AppStoreNotice.
    if (isAppleTouch(navigator.userAgent, navigator.maxTouchPoints)) return undefined;
    let seen = false;
    const key = SEEN_KEY;
    try {
      seen = localStorage.getItem(key) === "1";
    } catch {
      seen = true;
    }
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      isNativeApp(navigator.userAgent);
    if (!shouldShowInstall({ platform: platformOf(navigator.userAgent), standalone, seen }))
      return undefined;
    const t = setTimeout(() => setOpen(true), 1500);
    return () => clearTimeout(t);
  }, []);
  function change(o: boolean) {
    setOpen(o);
    if (!o)
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* then it may show once more */
      }
  }
  return <InstallGuide open={open} onOpenChange={change} />;
}

/**
 * Once the iPhone app is public in the App Store: tell iPhone users of the web app (also when it is on
 * their home screen) once that they can download it, and log in with the same account.
 */
export function AppStoreNotice() {
  const appStore = useAppStoreLive();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!appStore) return;
    if (
      !isAppleTouch(navigator.userAgent, navigator.maxTouchPoints) ||
      isNativeApp(navigator.userAgent)
    )
      return;
    let seen = false;
    try {
      seen = localStorage.getItem(APP_STORE_SEEN_KEY) === "1";
    } catch {
      seen = true;
    }
    if (!seen) setOpen(true);
  }, [appStore]);
  function change(o: boolean) {
    setOpen(o);
    if (!o)
      try {
        localStorage.setItem(APP_STORE_SEEN_KEY, "1");
      } catch {
        /* then it may show once more */
      }
  }
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="max-w-sm rounded-3xl" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="flex justify-center">
          <Riti size={100} expression="blij" />
        </div>
        <DialogHeader>
          <DialogTitle className="text-center">CeritaProject staat in de App Store! 🎉</DialogTitle>
          <DialogDescription className="text-center">
            Download de app en log in met <b>hetzelfde e-mailadres en wachtwoord</b>. Je verhalen,
            je diertje en je berichten staan er gewoon in. Daarna kun je het icoontje van de website
            van je beginscherm halen.
          </DialogDescription>
        </DialogHeader>
        <a
          href={APP_STORE_URL}
          target="_blank"
          rel="noreferrer"
          onClick={() => change(false)}
          className="block rounded-full bg-primary px-5 py-3 text-center font-semibold text-primary-foreground"
        >
          Download in de App Store
        </a>
        <Button variant="ghost" className="w-full rounded-full" onClick={() => change(false)}>
          Later
        </Button>
      </DialogContent>
    </Dialog>
  );
}

/** The download card at the top of the app stays away for this many days after ✕. */
const DOWNLOAD_CARD_KEY = "cerita-download-kaart";
const DOWNLOAD_CARD_DAYS = 7;

/**
 * At the top of every page for people who use CeritaProject in a phone or tablet browser or from the
 * home screen: download the app from their store (App Store on iPhone and iPad, Google Play on
 * Android) and log in with the same account. ✕ puts it away for a week. Never inside the store apps.
 * Until the iPhone app is in the App Store, iPhones and iPads see the home-screen steps instead.
 */
export function HomeScreenCard() {
  const appStore = useAppStoreLive();
  const [platform, setPlatform] = useState<"ios" | "android" | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [gone, setGone] = useState(true);
  useEffect(() => {
    const ua = navigator.userAgent;
    if (isNativeApp(ua)) return;
    const sa =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setStandalone(sa);
    const p = isAppleTouch(ua, navigator.maxTouchPoints)
      ? "ios"
      : platformOf(ua) === "android"
        ? "android"
        : null;
    setPlatform(p);
    let hidden = false;
    try {
      const at = Number(localStorage.getItem(DOWNLOAD_CARD_KEY) ?? 0);
      hidden = at > 0 && Date.now() - at < DOWNLOAD_CARD_DAYS * 86_400_000;
      // Before the App Store: the old home-screen card stays away once put away.
      if (!appStore && localStorage.getItem(CARD_KEY) === "1") hidden = true;
    } catch {
      /* no storage: show it */
    }
    setGone(hidden);
  }, [appStore]);
  if (!platform || gone) return null;
  function dismiss() {
    setGone(true);
    try {
      localStorage.setItem(DOWNLOAD_CARD_KEY, String(Date.now()));
      if (!appStore) localStorage.setItem(CARD_KEY, "1");
    } catch {
      /* then it shows again next time */
    }
  }
  if (platform === "ios" && !appStore) {
    if (standalone) return null;
    return (
      <section
        aria-label="Zet de app op je beginscherm"
        className="relative mb-4 mt-2 rounded-3xl border-2 border-primary bg-secondary p-4 text-secondary-foreground shadow-soft"
      >
        <DismissButton className="absolute right-2 top-2" onClick={dismiss} />
        <HomeScreenSteps />
      </section>
    );
  }
  const apple = platform === "ios";
  return (
    <section
      aria-label="Download de app"
      className="relative mb-4 mt-2 flex items-center gap-3 rounded-3xl border-2 border-primary bg-secondary p-3 pr-10 text-secondary-foreground shadow-soft"
    >
      <DismissButton className="absolute right-2 top-2" onClick={dismiss} />
      <span aria-hidden className="text-3xl">
        📲
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-tight">
          CeritaProject staat in {apple ? "de App Store" : "Google Play"}!
        </p>
        <p className="text-xs opacity-80">
          Log in met hetzelfde e-mailadres en wachtwoord. Alles staat er gewoon in.
        </p>
      </div>
      <a
        href={apple ? APP_STORE_URL : PLAY_URL}
        target="_blank"
        rel="noreferrer"
        className="shrink-0 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
      >
        Download
      </a>
    </section>
  );
}

/**
 * iPhone and iPad users in Safari or on the home screen (mustDownloadApp): the app is closed for them
 * and this screen asks them to download it from the App Store and log in with the same account. The
 * help numbers always stay visible. Admins and the store app never see it.
 */
export function AppleStoreGate({ isAdmin }: { isAdmin: boolean }) {
  const appStore = useAppStoreLive();
  const [must, setMust] = useState(false);
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    setInApp(isInAppBrowser(navigator.userAgent));
    setMust(
      mustDownloadApp({
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints,
        isAdmin,
        appStore,
      }),
    );
  }, [isAdmin, appStore]);
  if (!must) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-gate-title"
      className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-background p-6"
    >
      <div className="w-full max-w-sm space-y-5 text-center">
        <div className="flex justify-center">
          <Riti size={110} expression="blij" />
        </div>
        <h1 id="download-gate-title" className="font-display text-2xl font-bold text-primary">
          Download eerst de app 📲
        </h1>
        <p>
          Op een iPhone of iPad werkt CeritaProject <b>pas als je de app hebt gedownload</b> uit de
          App Store. Tot die tijd kun je hier niet in, ook niet via het icoontje op je beginscherm.
        </p>
        <p>
          De app is gratis. Log in met <b>hetzelfde e-mailadres en wachtwoord</b>: je verhalen, je
          diertje en je berichten staan er gewoon in. En in de app krijg je wél meldingen.
        </p>
        <a
          href={APP_STORE_URL}
          className="block rounded-full bg-primary px-5 py-3.5 text-lg font-semibold text-primary-foreground shadow-soft"
        >
          🍎 Download in de App Store
        </a>
        {inApp && (
          <p className="rounded-2xl border-2 border-primary p-3 text-sm">
            Werkt de knop niet? Je zit nu in de browser van een andere app. Tik rechtsboven op{" "}
            <b>•••</b> en kies <b>‘Openen in Safari’</b>, of zoek in de App Store op{" "}
            <b>CeritaProject</b>.
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          Staat het icoontje van de website nog op je beginscherm? Dat kun je daarna weghalen: houd
          het ingedrukt en tik op ‘Verwijder’.
        </p>
        <p className="rounded-2xl bg-muted p-3 text-xs">
          Zit je nu ergens mee? Bel of chat met 113 (0800-0113) of de Kindertelefoon (0800-0432, tot
          18 jaar). Bij gevaar bel je 112.
        </p>
      </div>
    </div>
  );
}
