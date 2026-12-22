import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { isNativeApp } from "@/lib/install";
import {
  HeroStoreLinks,
  IphoneStepsBlock,
  SiteCard,
  SiteHero,
  SiteLayout,
  SiteSection,
  StoreButtons,
} from "@/components/SiteLayout";
import { APP_LIVE, WAITLIST_PATH } from "@/lib/site";

/**
 * In the App Store / Play Store app and when opened from the home screen the website is not shown:
 * "/" goes straight to the app (login or sign-up when there is no session yet).
 */
const inNativeApp = () =>
  typeof window !== "undefined" &&
  typeof navigator !== "undefined" &&
  (isNativeApp(navigator.userAgent) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia?.("(display-mode: standalone)").matches);

export const Route = createFileRoute("/")({
  // E.g. after logging out inside the iPhone app: no website (it links to other app stores), but the app.
  beforeLoad: () => {
    if (inNativeApp()) throw redirect({ to: "/home", replace: true });
  },
  head: () => ({
    meta: [
      { title: "CeritaProject — jouw verhaal mag er zijn" },
      {
        name: "description",
        content:
          "Een veilige plek voor jongeren van 13 tot 27: echte verhalen, steun van leeftijdsgenoten en coaches. Met informatie voor ouders, scholen en organisaties en werk vanuit huis als klantenzoeker.",
      },
      { property: "og:title", content: "CeritaProject — jouw verhaal mag er zijn" },
      {
        property: "og:description",
        content:
          "Een veilige plek voor jongeren van 13 tot 27 en wat het voor ouders, scholen en organisaties betekent.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const navigate = useNavigate();
  // A full page load in the app renders on the server first; move on to the app once it runs here.
  useEffect(() => {
    if (inNativeApp()) void navigate({ to: "/home", replace: true });
  }, [navigate]);
  return (
    <SiteLayout>
      <SiteHero
        emoji="💛"
        title="Jouw verhaal mag er zijn."
        text="CeritaProject is een veilige plek voor jongeren van 13 tot 27 jaar. Lees echte verhalen van leeftijdsgenoten, deel wat jij meemaakt en ontdek dat je niet de enige bent."
        {...(APP_LIVE
          ? {}
          : { primary: { label: "Zet je op de wachtlijst", href: WAITLIST_PATH } })}
        secondary={{ label: "Wat is CeritaProject?", href: "#wat" }}
      >
        {APP_LIVE && <HeroStoreLinks />}
      </SiteHero>

      {APP_LIVE && (
        <section
          id="iphone"
          aria-labelledby="app-is-er"
          className="mt-6 flex scroll-mt-24 flex-col gap-4 rounded-[2rem] border-2 border-primary bg-secondary p-6 text-secondary-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
        >
          <div>
            <p id="app-is-er" className="text-2xl font-bold">
              🎉 De app is er!
            </p>
            <p className="mt-1">
              Gratis voor je telefoon: Android via Google Play, iPhone via je beginscherm.
            </p>
          </div>
          <StoreButtons />
          <IphoneStepsBlock />
        </section>
      )}

      <SiteSection
        title="Waar ben je naar op zoek?"
        intro="Kies wat bij jou past. Je hoeft niets te downloaden om rond te kijken."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SiteCard
            emoji="🙋"
            title="Ik ben jongere"
            text={`Wat je in de app kunt doen, hoe we het veilig houden en hoe je ${APP_LIVE ? "begint" : "op de wachtlijst komt"}. Gratis.`}
            to="/voor-jongeren"
          />
          <SiteCard
            emoji="👨‍👩‍👧"
            title="Ik ben ouder of verzorger"
            text="Wat uw kind in de app ziet, hoe we jongeren beschermen en uw eigen plek voor ouders."
            to="/voor-ouders"
          />
          <SiteCard
            emoji="🏫"
            title="Ik werk bij een school of organisatie"
            text="Lessen en materiaal voor iedereen die jongeren begeleidt. Probeer 3 lessen gratis."
            to="/voor-organisaties"
          />
          <SiteCard
            emoji="💼"
            title="Ik wil vanuit huis verdienen"
            text="Zoek scholen en organisaties voor onze lespakketten en verdien commissie, in je eigen tijd. Doe de test!"
            to="/klantenzoeker"
          />
        </div>
      </SiteSection>

      <section id="wat" className="scroll-mt-24">
        <SiteSection title="Wat is CeritaProject?">
          <div className="grid gap-4 sm:grid-cols-3">
            <SiteCard
              emoji="📖"
              title="Echte verhalen"
              text="Elke dag verhalen van jongeren over vriendschap, school, thuis en wat er in je hoofd gebeurt."
            />
            <SiteCard
              emoji="💬"
              title="Leeftijdsgenoten"
              text="Groepen per leeftijd: 13–15, 16–25 en 26–27. Jonge leden komen niet in contact met volwassenen."
            />
            <SiteCard
              emoji="🎓"
              title="Coaches"
              text="Ervaren coaches luisteren zonder oordeel. Je kunt ook anoniem een vraag stellen."
            />
            <SiteCard
              emoji="📔"
              title="Alleen van jou"
              text="Een privé dagboek, je stemmingen en een veiligheidsplan. Niemand anders leest mee."
            />
            <SiteCard
              emoji="🐾"
              title="Een eigen diertje"
              text="Dat helpt je met kleine dagelijkse taakjes en goed voor jezelf zorgen."
            />
            <SiteCard
              emoji="🛡️"
              title="Veilig"
              text="Een meldknop bij elk bericht, gemene woorden worden verborgen en beheerders kijken mee."
            />
          </div>
        </SiteSection>
      </section>

      <SiteSection title="Hoe het werkt">
        <ol className="grid gap-4 sm:grid-cols-3">
          {[
            [
              "1",
              "Maak een account",
              "Met je e-mailadres en je geboortedatum. Die bepaalt in welke leeftijdsgroep je komt.",
            ],
            [
              "2",
              "Kijk rustig rond",
              "Lees verhalen, kies je gevoel van de dag of verzorg je diertje. Niets moet.",
            ],
            [
              "3",
              "Doe mee als je wilt",
              "Klets in je groep, stel een vraag aan een coach of deel je eigen verhaal, anoniem als je wilt.",
            ],
          ].map(([n, title, text]) => (
            <li key={n} className="rounded-3xl bg-secondary p-5 text-secondary-foreground">
              <p className="font-display text-3xl font-bold" aria-hidden>
                {n}
              </p>
              <h3 className="mt-1 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-sm">{text}</p>
            </li>
          ))}
        </ol>
      </SiteSection>

      <SiteSection
        title="Nog vragen?"
        intro="Stuur ons gerust een bericht. We antwoorden zo snel mogelijk."
      >
        <a
          href="/contact-ons"
          className="inline-block rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
        >
          Stuur een bericht
        </a>
      </SiteSection>
    </SiteLayout>
  );
}
