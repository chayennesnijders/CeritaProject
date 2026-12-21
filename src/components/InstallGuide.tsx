import { useEffect, useState } from "react";
import { Riti } from "@/components/Riti";
import { Button } from "@/components/ui/button";
import { HomeScreenSteps, StoreButtons } from "@/components/SiteLayout";
import { APP_STORE_URL } from "@/lib/site";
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
  isNativeApp,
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

/**
 * At the top of every page for iPhone and iPad users in the browser, as long as the app is not in the
 * App Store: how to put CeritaProject on the home screen, straight away. It disappears once they open
 * it from the home screen, or when they put it away with the ✕.
 */
export function HomeScreenCard() {
  const appStore = useAppStoreLive();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone || isNativeApp(navigator.userAgent)) return;
    if (!isAppleTouch(navigator.userAgent, navigator.maxTouchPoints)) return;
    let gone = false;
    try {
      gone = localStorage.getItem(CARD_KEY) === "1";
    } catch {
      /* no storage: show it */
    }
    setShow(!gone);
  }, []);
  if (!show || appStore) return null;
  return (
    <section
      aria-label="Zet de app op je beginscherm"
      className="relative mb-4 mt-2 rounded-3xl border-2 border-primary bg-secondary p-4 text-secondary-foreground shadow-soft"
    >
      <DismissButton
        className="absolute right-2 top-2"
        onClick={() => {
          setShow(false);
          try {
            localStorage.setItem(CARD_KEY, "1");
          } catch {
            /* then it shows again next time */
          }
        }}
      />
      <HomeScreenSteps />
    </section>
  );
}
