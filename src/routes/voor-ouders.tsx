import { createFileRoute } from "@tanstack/react-router";
import { SiteCard, SiteHero, SiteLayout, SiteSection } from "@/components/SiteLayout";
import { loginFor } from "@/lib/site";

export const Route = createFileRoute("/voor-ouders")({
  head: () => ({
    meta: [
      { title: "Voor ouders en verzorgers — CeritaProject" },
      {
        name: "description",
        content:
          "Wat uw kind in CeritaProject ziet, hoe we jongeren beschermen, en een eigen plek voor ouders en verzorgers.",
      },
    ],
  }),
  component: ForParents,
});

function ForParents() {
  return (
    <SiteLayout>
      <SiteHero
        emoji="👨‍👩‍👧"
        title="Voor ouders en verzorgers"
        text="Wilt u weten wat CeritaProject is, voordat uw kind meedoet? Of zoekt u zelf steun bij het opvoeden van een tiener? Hier leest u alles."
        primary={{ label: "Maak een ouder-account", href: loginFor("ouder") }}
        secondary={{ label: "Alles over veiligheid en privacy", href: "/ouders" }}
      />

      <SiteSection title="Wat uw kind in de app doet">
        <div className="grid gap-4 sm:grid-cols-3">
          <SiteCard
            emoji="📖"
            title="Verhalen lezen en delen"
            text="Echte verhalen van leeftijdsgenoten. Zware onderwerpen zijn pas te zien vanaf 16 jaar."
          />
          <SiteCard
            emoji="💬"
            title="Contact met leeftijdsgenoten"
            text="Alleen binnen de eigen leeftijdsgroep. Jongeren van 13–15 komen niet in contact met volwassenen."
          />
          <SiteCard
            emoji="🌱"
            title="Goed voor zichzelf zorgen"
            text="Een privé dagboek, stemmingen, rustmomenten en hulpnummers die altijd dichtbij zijn."
          />
        </div>
      </SiteSection>

      <SiteSection title="Hoe we jongeren beschermen">
        <ul className="max-w-2xl list-inside list-disc space-y-2">
          <li>
            Aparte leeftijdsgroepen, en een wachttijd voordat nieuwe accounts jongeren onder de 18
            kunnen benaderen.
          </li>
          <li>
            Een waarschuwing als iemand vraagt om een telefoonnummer, foto's, een adres of een
            afspraak.
          </li>
          <li>
            Beheerders lezen meldingen, verbergen berichten en kunnen iemand een time-out geven.
          </li>
          <li>
            Schrijft een jongere iets zorgwekkends, dan ziet een beheerder dat en krijgt de jongere
            meteen hulpnummers.
          </li>
          <li>Geen advertenties, en we verkopen geen gegevens.</li>
        </ul>
      </SiteSection>

      <SiteSection
        title="Een eigen plek voor u"
        intro="Met een ouder-account krijgt u een eigen omgeving. U ziet niets van de jongeren, ook niet van uw eigen kind. Zo blijft het voor hen een veilige plek."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <SiteCard
            emoji="💡"
            title="Elke dag een tip"
            text="Passend bij de leeftijd van uw kind, om te laten merken dat u er bent."
          />
          <SiteCard
            emoji="🗺️"
            title="Handleidingen"
            text="Oefen een moeilijk gesprek, bijvoorbeeld als u zich zorgen maakt over uw kind. Alleen u ziet uw antwoorden."
          />
          <SiteCard
            emoji="📔"
            title="Uw eigen dagboek"
            text="Voor uzelf, want opvoeden is ook voor ouders soms zwaar."
          />
        </div>
        <a
          href={loginFor("ouder")}
          className="mt-5 inline-block rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
        >
          Maak een ouder-account
        </a>
      </SiteSection>

      <SiteSection
        title="Vragen?"
        intro="Wilt u iets weten, of wilt u dat we het account van uw kind verwijderen? Stuur ons een bericht."
      >
        <a
          href="/contact-ons?soort=ouder"
          className="inline-block rounded-full border-2 border-primary px-6 py-3 font-semibold text-primary"
        >
          Stuur een bericht
        </a>
      </SiteSection>
    </SiteLayout>
  );
}
