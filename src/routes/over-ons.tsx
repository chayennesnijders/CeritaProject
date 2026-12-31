import { createFileRoute } from "@tanstack/react-router";
import { SiteCard, SiteHero, SiteLayout, SiteSection } from "@/components/SiteLayout";
import { ORG } from "@/lib/legal";
import { ABOUT_STORY, APP_LIVE, WAITLIST_PATH } from "@/lib/site";

export const Route = createFileRoute("/over-ons")({
  head: () => ({
    meta: [
      { title: "Over ons — CeritaProject" },
      {
        name: "description",
        content:
          "Wie CeritaProject is, waar we voor staan, hoe we werken en hoe we ons geld verdienen. Eerlijk en duidelijk, voor iedereen.",
      },
    ],
  }),
  component: About,
});

function About() {
  return (
    <SiteLayout>
      <SiteHero
        emoji="💛"
        title="Wie wij zijn"
        text="CeritaProject bouwt een veilige plek voor jongeren van 13 tot 27 jaar: echte verhalen, steun van leeftijdsgenoten en coaches en hulp om goed voor jezelf te zorgen."
      />

      <SiteSection title="Ons verhaal">
        <div className="max-w-2xl space-y-3 text-lg">
          {ABOUT_STORY.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </SiteSection>

      <SiteSection title="Waar we voor staan">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SiteCard
            emoji="🛡️"
            title="Veiligheid eerst"
            text="Aparte leeftijdsgroepen, moderatie, een meldknop bij elk bericht en hulpnummers die altijd dichtbij zijn."
          />
          <SiteCard
            emoji="🙋"
            title="Jongeren denken mee"
            text="De app is gebouwd op wat jongeren zelf zeggen, onder meer uit een enquête onder 44 jongeren en de feedback van testers."
          />
          <SiteCard
            emoji="🔒"
            title="Privacy is normaal"
            text="Geen advertenties en geen verkoop van gegevens. Dagboeken en stemmingen zijn alleen van de jongere zelf."
          />
          <SiteCard
            emoji="🤝"
            title="Eerlijk over wat we zijn"
            text="CeritaProject is geen vervanging voor professionele hulp. We verwijzen altijd door naar 113, de Kindertelefoon en 112."
          />
          <SiteCard
            emoji="🌈"
            title="Iedereen welkom"
            text="Zonder oordeel, wie je ook bent en wat je ook meemaakt. Gemene woorden worden verborgen."
          />
          <SiteCard
            emoji="👀"
            title="Niemand kijkt mee"
            text="Ouders, leraren en organisaties zien nooit wat jongeren schrijven, ook niet van hun eigen kind of leerling."
          />
        </div>
      </SiteSection>

      <SiteSection title="Hoe alles werkt">
        <div className="grid gap-4 sm:grid-cols-2">
          <SiteCard
            emoji="🙋"
            title="Voor jongeren"
            text="De app is gratis. Je maakt een account en komt in je eigen leeftijdsgroep."
            to="/voor-jongeren"
          />
          <SiteCard
            emoji="👨‍👩‍👧"
            title="Voor ouders"
            text="Informatie over de app en een eigen omgeving met tips en handleidingen."
            to="/voor-ouders"
          />
          <SiteCard
            emoji="🏫"
            title="Voor scholen en organisaties"
            text="Mentorlessen en de app met een licentie. Begin met de intake van twee minuten."
            to="/intake"
          />
          <SiteCard
            emoji="💼"
            title="Werken vanuit huis"
            text="Zoek scholen en organisaties voor de lessen en verdien commissie."
            to="/klantenzoeker"
          />
        </div>
      </SiteSection>

      <SiteSection title="In de media">
        <p className="max-w-2xl">
          Lees wat er over CeritaProject is geschreven, zoals in Rodi Rijswijk.{" "}
          <a href="/in-de-media" className="font-semibold underline">
            Naar In de media
          </a>
        </p>
      </SiteSection>

      <SiteSection title="Hoe verdienen we ons geld?">
        <div className="max-w-2xl space-y-3">
          <p>
            De app is <b>gratis voor jongeren</b> en blijft zonder advertenties. We verdienen geld
            met <b>licenties voor scholen en organisaties</b>: zij krijgen de mentorlessen,
            leraar-accounts en de app voor hun jongeren.
          </p>
          <p>Zo kan CeritaProject blijven bestaan zonder dat jongeren ervoor betalen.</p>
        </div>
      </SiteSection>

      <SiteSection title="Contact">
        <div className="max-w-2xl space-y-3">
          <p>
            We zijn er online. Stuur een bericht via het contactformulier of mail naar{" "}
            <a href={`mailto:${ORG.email}`} className="font-semibold underline">
              {ORG.email}
            </a>
            .{ORG.kvk ? ` KvK ${ORG.kvk}.` : ""}
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href="/contact-ons"
              className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
            >
              Stuur een bericht
            </a>
            <a
              href={APP_LIVE ? "/#app-is-er" : WAITLIST_PATH}
              className="rounded-full border-2 border-primary px-6 py-3 font-semibold text-primary"
            >
              {APP_LIVE ? "Download de app" : "Zet je op de wachtlijst"}
            </a>
          </div>
        </div>
      </SiteSection>
    </SiteLayout>
  );
}
