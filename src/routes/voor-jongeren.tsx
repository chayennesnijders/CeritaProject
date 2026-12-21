import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/install";
import { SiteCard, SiteHero, SiteLayout, SiteSection, StoreButtons } from "@/components/SiteLayout";
import { HELP_LINES } from "@/lib/legal";
import { loginFor, APP_LIVE, WAITLIST_PATH } from "@/lib/site";

export const Route = createFileRoute("/voor-jongeren")({
  head: () => ({
    meta: [
      { title: "Voor jongeren — CeritaProject" },
      {
        name: "description",
        content:
          "Wat je in CeritaProject kunt doen, hoe we het veilig houden en hoe je begint. Voor jongeren van 13 tot 27, gratis.",
      },
    ],
  }),
  component: ForYoungPeople,
});

function ForYoungPeople() {
  // Inside the App Store / Play Store app no links to other app stores (Apple does not allow that).
  const [native, setNative] = useState(false);
  useEffect(() => setNative(isNativeApp(navigator.userAgent)), []);
  return (
    <SiteLayout>
      <SiteHero
        emoji="🙋"
        title="Een plek waar je jezelf mag zijn"
        text={`CeritaProject is een app voor jongeren van 13 tot 27 jaar. Lees verhalen die je herkent, praat met leeftijdsgenoten of houd gewoon je eigen dagboek bij. Gratis en zonder advertenties. ${APP_LIVE ? "De app is er: doe meteen mee!" : "De app komt er bijna aan: zet je nu op de wachtlijst!"}`}
        primary={
          APP_LIVE
            ? { label: "Maak een account", href: loginFor("jongere") }
            : { label: "Zet je op de wachtlijst", href: WAITLIST_PATH }
        }
      />

      <SiteSection title="Wat kun je doen?">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SiteCard
            emoji="📖"
            title="Verhalen lezen"
            text="Van jongeren zoals jij, over vriendschap, school, thuis, verlies en twijfel. Elke dag een verhaal van de dag."
          />
          <SiteCard
            emoji="✍️"
            title="Je eigen verhaal delen"
            text="Als je wilt en anoniem als je dat fijner vindt."
          />
          <SiteCard
            emoji="💬"
            title="Kletsen in je groep"
            text="Met leeftijdsgenoten, met peilingen, stickers en spelletjes zoals vier op een rij."
          />
          <SiteCard
            emoji="🎓"
            title="Een coach spreken"
            text="Chat met een coach of stel anoniem een vraag. Niemand ziet van wie de vraag komt."
          />
          <SiteCard
            emoji="🌱"
            title="Goed voor jezelf zorgen"
            text="Dagboek, stemmingskalender, veiligheidsplan, rustmomenten en een brief aan jezelf voor later."
          />
          <SiteCard
            emoji="🐾"
            title="Je eigen diertje"
            text="Verzorg het elke dag en vink samen je taakjes af."
          />
        </div>
      </SiteSection>

      <SiteSection title="Zo houden we het veilig">
        <ul className="max-w-2xl list-inside list-disc space-y-2">
          <li>Je komt in een groep met leeftijdsgenoten: 13–15, 16–25 of 26–27 jaar.</li>
          <li>
            Een privéchat begint pas als jij een verzoek accepteert. Je kunt iemand altijd blokkeren
            of melden.
          </li>
          <li>Gemene woorden worden automatisch verborgen en beheerders lezen elke melding.</li>
          <li>
            Vraagt iemand om je nummer, foto's of een afspraak? Dan krijg je een waarschuwing.
          </li>
          <li>Je dagboek, stemmingen en veiligheidsplan zijn alleen van jou.</li>
        </ul>
      </SiteSection>

      <SiteSection title="Hoe begin je?">
        {APP_LIVE ? (
          <>
            <StoreButtons className="mb-5" />
            <ol className="max-w-2xl list-inside list-decimal space-y-2">
              {!native && (
                <li>
                  Download de app gratis in Google Play. Heb je een iPhone? Zet hem op je
                  beginscherm (zie hierboven).
                </li>
              )}
              <li>Maak een account met je e-mailadres en je echte geboortedatum.</li>
              <li>
                Bevestig je e-mailadres met de link in de mail. Ben je jonger dan 16? Dan vragen we
                of je ouders ervan weten.
              </li>
            </ol>
            <a
              href={loginFor("jongere")}
              className="mt-5 inline-block rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
            >
              Maak een account
            </a>
          </>
        ) : (
          <>
            <ol className="max-w-2xl list-inside list-decimal space-y-2">
              <li>Zet je op de wachtlijst. Dat duurt maar even.</li>
              <li>Zodra de app er is, krijg je als een van de eersten bericht.</li>
              <li>Dan download je de app gratis en maak je je account.</li>
            </ol>
            <a
              href={WAITLIST_PATH}
              className="mt-5 inline-block rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
            >
              Zet je op de wachtlijst
            </a>
          </>
        )}
      </SiteSection>

      <SiteSection
        title="Heb je nu meteen hulp nodig?"
        intro="CeritaProject is geen vervanging voor professionele hulp. Bel of chat met:"
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {HELP_LINES.map((h) => (
            <li key={h.name}>
              <a href={h.href} className="block rounded-2xl border border-border bg-card p-4">
                <span className="font-bold">{h.name}</span>
                <span className="block text-sm text-muted-foreground">{h.what}</span>
              </a>
            </li>
          ))}
        </ul>
      </SiteSection>
    </SiteLayout>
  );
}
