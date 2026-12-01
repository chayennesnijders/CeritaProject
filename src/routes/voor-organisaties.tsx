import { createFileRoute } from "@tanstack/react-router";
import { SiteCard, SiteHero, SiteLayout, SiteSection } from "@/components/SiteLayout";
import { loginFor } from "@/lib/site";

export const Route = createFileRoute("/voor-organisaties")({
  head: () => ({
    meta: [
      { title: "Voor scholen en organisaties — CeritaProject" },
      {
        name: "description",
        content:
          "Mentorlessen over mentaal welzijn, leraar-accounts en een veilige app voor jongeren. Met een licentie voor uw school of organisatie.",
      },
    ],
  }),
  component: ForOrganisations,
});

function ForOrganisations() {
  return (
    <SiteLayout>
      <SiteHero
        emoji="🏫"
        title="Voor scholen en organisaties"
        text="Werkt u met jongeren, op school, bij een gemeente, in het jongerenwerk of de hulpverlening? Met een licentie geeft u uw jongeren lessen over mentaal welzijn en een veilige plek om op terug te vallen."
        primary={{ label: "Vraag een kennismaking aan", href: "/contact-ons?soort=organisatie" }}
        secondary={{ label: "Bekijk de lessen", href: "/lessen" }}
      />

      <SiteSection title="Wat u krijgt met een licentie">
        <div className="grid gap-4 sm:grid-cols-3">
          <SiteCard
            emoji="🧑‍🏫"
            title="Mentorlessen"
            text="Klaar om te geven: dia's met aantekeningen, een handleiding en werkbladen, over gevoelens, pesten, zelfvertrouwen en meer."
          />
          <SiteCard
            emoji="🎓"
            title="Leraar-accounts"
            text="Elke leraar logt in met de schoolcode en ziet de lessen voor zijn of haar klassen, met een dagelijkse tip."
          />
          <SiteCard
            emoji="📱"
            title="De app voor jongeren"
            text="Een veilige plek met verhalen, coaches en hulpnummers, in hun eigen leeftijdsgroep. Leraren zien niets van wat jongeren schrijven."
          />
        </div>
      </SiteSection>

      <SiteSection title="Hoe het werkt">
        <ol className="grid gap-4 sm:grid-cols-3">
          {[
            [
              "1",
              "Kennismaking",
              "Een gesprek van ongeveer twintig minuten, online of op locatie. We laten de lessen en de app zien.",
            ],
            [
              "2",
              "Een licentie op maat",
              "Afhankelijk van het aantal leerlingen of jongeren. De prijs bespreken we in het gesprek.",
            ],
            [
              "3",
              "Aan de slag",
              "U krijgt een schoolcode. Leraren maken daarmee een account en kunnen meteen beginnen.",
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

      <SiteSection title="Veiligheid en privacy">
        <ul className="max-w-2xl list-inside list-disc space-y-2">
          <li>
            Aparte leeftijdsgroepen (13–15, 16–25, 26–27), moderatie door beheerders en een meldknop
            bij elk bericht.
          </li>
          <li>
            Zorgsignalen worden direct zichtbaar voor een beheerder; jongeren krijgen meteen
            hulpnummers.
          </li>
          <li>
            Leraren en organisaties zien nooit wat jongeren schrijven. Dagboeken en stemmingen zijn
            privé.
          </li>
          <li>Geen advertenties en geen verkoop van gegevens.</li>
        </ul>
        <a href="/organisaties" className="mt-4 inline-block underline">
          Meer over veiligheid, privacy en ons onderzoek onder jongeren
        </a>
      </SiteSection>

      <SiteSection title="Heeft uw school al een code?">
        <a
          href={loginFor("leraar")}
          className="inline-block rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
        >
          Maak een leraar-account
        </a>
      </SiteSection>
    </SiteLayout>
  );
}
