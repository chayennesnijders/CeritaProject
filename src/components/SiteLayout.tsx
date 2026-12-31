import { Link } from "@tanstack/react-router";
import { HELP_LINES, ORG } from "@/lib/legal";
import { useEffect, useState } from "react";
import { INSTALL_STEPS, isInAppBrowser, isNativeApp, platformOf } from "@/lib/install";
import { useAppStoreLive } from "@/lib/use-app-store";
import { SiteVisitCounter } from "@/components/SiteVisitCounter";
import {
  APP_STORE_URL,
  APP_URL,
  PLAY_URL,
  SITE_NAV,
  STUDIO_LOGIN,
  STUDIO_NAV,
  storeLinks,
} from "@/lib/site";

/**
 * The public website (ceritaproject.nl): one calm layout for everyone, readable without an account.
 * Accessible on purpose: a skip link, real headings and landmarks, big tap targets, a menu that works
 * without JavaScript, and colours with enough contrast.
 */
export function SiteLayout({
  children,
  brand = "project",
}: {
  children: React.ReactNode;
  brand?: "project" | "studio";
}) {
  const studio = brand === "studio";
  const nav: readonly { to: string; emoji: string; label: string }[] = studio
    ? STUDIO_NAV
    : SITE_NAV;
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteVisitCounter site={brand} />
      <InAppBrowserNotice />
      <a
        href="#inhoud"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Naar de inhoud
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link
            to={studio ? "/ceritastudio" : "/"}
            className="flex items-center gap-2 font-display text-lg font-bold"
            aria-label={
              studio ? "CeritaStudio, naar de startpagina" : "CeritaProject, naar de startpagina"
            }
          >
            {studio ? (
              <span
                aria-hidden
                className="grid size-9 place-items-center rounded-xl bg-primary text-lg text-primary-foreground"
              >
                ✨
              </span>
            ) : (
              <img src="/cerita-logo.webp" alt="" className="size-9 rounded-xl" />
            )}
            <span>{studio ? "CeritaStudio" : "CeritaProject"}</span>
          </Link>
          <nav aria-label="Hoofdmenu" className="ml-auto hidden items-center gap-1 md:flex">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="rounded-full px-3 py-2 text-sm font-semibold hover:bg-muted"
                activeProps={{ className: "bg-muted", "aria-current": "page" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          {/* No login button on the CeritaProject website: people download the app or put it on their
              home screen. Teachers, klantenzoekers and the team reach app.ceritaproject.nl/auth through
              their own links. CeritaStudio keeps its own login. */}
          {studio && (
            <a
              href={STUDIO_LOGIN}
              className="ml-auto rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground md:ml-2"
            >
              Inloggen
            </a>
          )}
          {/* <details> opens and closes without JavaScript, and screen readers announce it as a toggle. */}
          <details className={`relative md:hidden ${studio ? "" : "ml-auto"}`}>
            <summary className="grid size-11 cursor-pointer list-none place-items-center rounded-full border border-input [&::-webkit-details-marker]:hidden">
              <span aria-hidden>☰</span>
              <span className="sr-only">Menu</span>
            </summary>
            <nav
              aria-label="Menu"
              className="absolute right-0 top-12 w-64 space-y-1 rounded-2xl border border-border bg-card p-2 shadow-soft"
            >
              {nav.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  className="block rounded-xl px-3 py-3 font-semibold hover:bg-muted"
                >
                  {n.emoji} {n.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </header>
      <main id="inhoud" className="mx-auto max-w-5xl px-4 pb-16">
        {children}
      </main>
      <footer className="border-t border-border bg-muted/40">
        <div className="mx-auto grid max-w-5xl gap-6 px-4 py-10 text-sm sm:grid-cols-3">
          <div>
            <p className="font-display font-bold">{studio ? "CeritaStudio" : "CeritaProject"}</p>
            <p className="mt-2 text-muted-foreground">
              {studio
                ? "Waar jongeren en kansen samenkomen. Een onderdeel van CeritaProject."
                : "Een veilige plek voor jongeren van 13 tot 27 jaar. Gratis en zonder advertenties."}
            </p>
            {ORG.kvk && <p className="mt-2 text-muted-foreground">KvK {ORG.kvk}</p>}
          </div>
          <nav aria-label="Meer informatie">
            <p className="font-semibold">Meer informatie</p>
            <ul className="mt-2 space-y-1">
              {(
                [
                  ["/lessen", "Lessen voor leraren"],
                  ["/schoolpakket", "Schoolpakket"],
                  ["/in-de-media", "In de media"],
                  ["/huisregels", "Huisregels"],
                  ["/privacy", "Privacy"],
                  ["/voorwaarden", "Voorwaarden"],
                  ["/contact-ons", "Contact"],
                ] as const
              ).map(([to, label]) => (
                <li key={to}>
                  <Link to={to} className="underline-offset-2 hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="font-semibold">Heb je nu hulp nodig?</p>
            <ul className="mt-2 space-y-1">
              {HELP_LINES.slice(0, 3).map((h) => (
                <li key={h.name}>
                  <a href={h.href} className="font-semibold underline-offset-2 hover:underline">
                    {h.name}
                  </a>{" "}
                  <span className="text-muted-foreground">· {h.what}</span>
                </li>
              ))}
            </ul>
            <Link to="/hulp" className="mt-2 inline-block underline">
              Alle hulplijnen
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** A big, plain section heading with an optional intro line. */
export function SiteSection({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12">
      <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
      {intro && <p className="mt-2 max-w-2xl text-muted-foreground">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** The top of each page: a heading, a short line and up to two buttons. */
export function SiteHero({
  emoji,
  title,
  text,
  primary,
  secondary,
  children,
}: {
  emoji: string;
  title: string;
  text: string;
  primary?: { label: string; href: string };
  secondary?: { label: string; href: string };
  children?: React.ReactNode;
}) {
  return (
    <section className="mt-6 rounded-[2rem] bg-warm px-6 py-10 text-blush sm:px-10 sm:py-14">
      <p className="text-4xl" aria-hidden>
        {emoji}
      </p>
      <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg opacity-90">{text}</p>
      {children}
      {(primary || secondary) && (
        <div className="mt-6 flex flex-wrap gap-3">
          {primary && (
            <a
              href={primary.href}
              className="rounded-full bg-secondary px-6 py-3 font-semibold text-secondary-foreground"
            >
              {primary.label}
            </a>
          )}
          {secondary && (
            <a
              href={secondary.href}
              className="rounded-full border-2 border-current px-6 py-3 font-semibold"
            >
              {secondary.label}
            </a>
          )}
        </div>
      )}
    </section>
  );
}

/** A card with an emoji, a title and a line of text; a link when `to` is given. */
export function SiteCard({
  emoji,
  title,
  text,
  to,
}: {
  emoji: string;
  title: string;
  text: string;
  to?: string;
}) {
  const inner = (
    <>
      <p className="text-3xl" aria-hidden>
        {emoji}
      </p>
      <h3 className="mt-2 text-lg font-bold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {to && <p className="mt-3 text-sm font-semibold text-primary">Lees meer →</p>}
    </>
  );
  return to ? (
    <a
      href={to}
      className="block rounded-3xl border border-border bg-card p-5 shadow-soft transition hover:-translate-y-0.5"
    >
      {inner}
    </a>
  ) : (
    <div className="rounded-3xl border border-border bg-card p-5 shadow-soft">{inner}</div>
  );
}

/**
 * "De app is er!": the button for the store of this phone (App Store or Google Play), both on a
 * computer, none inside the app itself or when it is installed from the home screen. Until the iPhone
 * app is public in the App Store (Apple's lookup, useAppStoreLive), iPhones get the steps to put the
 * web app on their home screen instead, and computers show Google Play with a line for iPhones.
 */
export function StoreButtons({ className = "" }: { className?: string }) {
  const appStore = useAppStoreLive();
  const [platform, setPlatform] = useState<"ios" | "android" | "other">("other");
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const standalone =
      typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches;
    setHidden(isNativeApp(navigator.userAgent) || standalone);
    setPlatform(platformOf(navigator.userAgent));
  }, []);
  if (hidden) return null;
  const links = storeLinks({ platform, native: false, appStore });
  if (platform === "ios" && !appStore) return <HomeScreenSteps className={className} />;
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {links.map((l) => (
        <a
          key={l.id}
          href={l.href}
          className="flex items-center gap-3 rounded-2xl bg-ink px-5 py-3 text-ink-foreground shadow-soft transition hover:-translate-y-0.5"
        >
          {l.id === "apple" ? (
            <svg aria-hidden viewBox="0 0 24 24" className="size-7 fill-current">
              <path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.02-1.5-2.62-1.7-3.19-1.72-1.36-.14-2.65.8-3.34.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.39 6.62 1.11 8.79.73 1.06 1.6 2.25 2.75 2.2 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.71.71 2.88.69 1.19-.02 1.94-1.08 2.66-2.14.84-1.23 1.19-2.42 1.21-2.48-.03-.01-2.32-.89-2.32-3.55zM14.2 6.13c.61-.74 1.02-1.76.91-2.78-.88.04-1.94.59-2.57 1.32-.56.65-1.06 1.7-.93 2.7.98.08 1.98-.5 2.59-1.24z" />
            </svg>
          ) : (
            <svg aria-hidden viewBox="0 0 24 24" className="size-7 fill-current">
              <path d="M3.6 2.3c-.2.2-.3.6-.3 1v17.4c0 .4.1.8.3 1l9.7-9.7L3.6 2.3zm10.6 10.6 2.7 2.7-11.6 6.7 8.9-9.4zm0-1.8L5.3 1.7l11.6 6.7-2.7 2.7zm3.8 1 3 1.7c.8.5.8 1.3 0 1.8l-3.1 1.8-3-3 3.1-2.3z" />
            </svg>
          )}
          <span className="leading-tight">
            <span className="block text-[11px] opacity-80">
              {l.id === "apple" ? "Download in de" : "Ontdek het op"}
            </span>
            <span className="block text-lg font-bold">
              {l.id === "apple" ? "App Store" : "Google Play"}
            </span>
          </span>
        </a>
      ))}
      {platform === "other" && !appStore && (
        <p className="w-full text-sm opacity-80">
          🍎 iPhone? De app komt binnenkort in de App Store. Tot die tijd open je{" "}
          <b>app.ceritaproject.nl</b> in Safari en zet je hem op je beginscherm.
        </p>
      )}
    </div>
  );
}

/**
 * Two big buttons for the top of the home page: Google Play, and for iPhone the App Store once it is
 * there, until then the home-screen steps further down the page (#iphone). Hidden inside the store
 * apps and a home-screen install, where the visitor already has the app.
 */
export function HeroStoreLinks() {
  const appStore = useAppStoreLive();
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const standalone =
      typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches;
    setHidden(isNativeApp(navigator.userAgent) || standalone);
  }, []);
  if (hidden) return null;
  const pill =
    "flex items-center gap-2 rounded-full bg-secondary px-5 py-3 font-semibold text-secondary-foreground";
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      <a href={PLAY_URL} className={pill}>
        <span aria-hidden>🤖</span> Android: Google Play
      </a>
      <a href={appStore ? APP_STORE_URL : "/#iphone"} className={pill}>
        <span aria-hidden>🍎</span> iPhone{appStore ? ": App Store" : ": zo zet je hem erop"}
      </a>
    </div>
  );
}

/**
 * Target of the hero's iPhone button (#iphone) on other devices: the home-screen steps with a title.
 * On an iPhone StoreButtons already shows them, and once the app is in the App Store nothing is needed.
 */
export function IphoneStepsBlock() {
  const appStore = useAppStoreLive();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const standalone =
      typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches;
    setShow(
      platformOf(navigator.userAgent) !== "ios" && !isNativeApp(navigator.userAgent) && !standalone,
    );
  }, []);
  if (!show || appStore) return null;
  return (
    <div className="mt-4 w-full rounded-2xl bg-background/60 p-4">
      <HomeScreenSteps />
    </div>
  );
}

/**
 * For iPhones while the app is not in the App Store: put the web app on the home screen, then it
 * opens like an app. Shown straight away, no extra tap.
 */
export function HomeScreenSteps({ className = "" }: { className?: string }) {
  const [onApp, setOnApp] = useState(true);
  useEffect(() => setOnApp(window.location.host === new URL(APP_URL).host), []);
  return (
    <div className={`w-full max-w-md space-y-3 text-left ${className}`}>
      <p className="font-semibold">🍎 Zo zet je CeritaProject op je iPhone</p>
      <p className="text-sm opacity-80">
        De app komt binnenkort in de App Store. Tot die tijd zet je hem zo op je beginscherm: hij
        werkt dan als een gewone app, met hetzelfde account.
      </p>
      <ol className="space-y-2">
        {INSTALL_STEPS.ios.map((s, i) => (
          <li
            key={i}
            className="flex items-start gap-3 rounded-2xl bg-card p-3 text-sm text-foreground shadow-soft"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-base text-primary-foreground">
              {s.emoji}
            </span>
            <span className="pt-1">
              <strong>Stap {i + 1}.</strong> {s.text}
            </span>
          </li>
        ))}
        <li className="flex items-start gap-3 rounded-2xl bg-card p-3 text-sm text-foreground shadow-soft">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-base text-primary-foreground">
            📲
          </span>
          <span className="pt-1">
            <strong>Stap {INSTALL_STEPS.ios.length + 1}.</strong> Open CeritaProject via het
            icoontje en tik op ‘Account maken’. Heb je al een account? Dan log je gewoon in.
          </span>
        </li>
      </ol>
      {!onApp && (
        <a
          href={APP_URL}
          className="inline-block rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-foreground"
        >
          Open app.ceritaproject.nl
        </a>
      )}
    </div>
  );
}

/**
 * In the TikTok, Instagram, Facebook or Snapchat browser the store buttons are blocked ("Actie kan niet
 * worden voltooid"). Then a bar at the top explains how to open the page in Safari or Chrome.
 */
function InAppBrowserNotice() {
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(true);
  useEffect(() => {
    setShow(isInAppBrowser(navigator.userAgent));
    setIos(platformOf(navigator.userAgent) !== "android");
  }, []);
  if (!show) return null;
  return (
    <div role="note" className="bg-primary px-4 py-3 text-sm text-primary-foreground">
      <p className="mx-auto max-w-5xl">
        <b>Werkt de downloadknop niet?</b> Tik rechtsboven op <b>•••</b> en kies{" "}
        <b>{ios ? "‘Openen in Safari’" : "‘Openen in browser’"}</b>. Of zoek in de{" "}
        {ios ? "App Store" : "Play Store"} op <b>CeritaProject</b>.
      </p>
    </div>
  );
}
