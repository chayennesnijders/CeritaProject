import { createFileRoute } from "@tanstack/react-router";
import { SiteHero, SiteLayout, SiteSection } from "@/components/SiteLayout";
import { loginFor } from "@/lib/site";
import {
  CATEGORIES,
  ORG_RULES,
  PAY_TYPES,
  STUDIO_INTRO,
  STUDIO_TAGLINE,
  TALENT_MAX_AGE,
  TALENT_MIN_AGE,
  TALENT_RULES,
  YOUTH_GOALS,
} from "@/lib/studio";

export const Route = createFileRoute("/ceritastudio")({
  head: () => ({
    meta: [
      { title: "CeritaStudio — waar jongeren en kansen samenkomen" },
      {
        name: "description",
        content:
          "CeritaStudio verbindt jongeren van 18 tot en met 27 met organisaties en bedrijven die hun kansen willen bieden, hun stem willen horen en samen met hen willen bouwen. Alles wordt eerst gecontroleerd.",
      },
    ],
  }),
  component: StudioPage,
});

const STEPS = [
  ["📝", "Aanmelden", "Organisaties en jongeren maken een account en vullen hun profiel in."],
  ["🔍", "Controle", "CeritaStudio checkt elk profiel en elke opdracht. Zonder echte link met jongeren geen plek."],
  ["🤝", "Matchen", "Jongeren reageren of worden uitgenodigd. De organisatie ziet waarom iemand past en kiest zelf."],
  ["✅", "Samenwerken", "CeritaStudio bevestigt de match. Pas dan krijgen jullie elkaars contactgegevens."],
] as const;

function StudioPage() {
  return (
    <SiteLayout>
      <SiteHero
        emoji="✨"
        title={`CeritaStudio: ${STUDIO_TAGLINE.toLowerCase()}`}
        text={STUDIO_INTRO}
        primary={{ label: "🏢 Ik ben een organisatie", href: loginFor("studio", undefined, "org") }}
        secondary={{ label: `🙋 Ik ben jongere (${TALENT_MIN_AGE}–${TALENT_MAX_AGE})`, href: loginFor("studio", undefined, "talent") }}
      />

      <SiteSection
        title="De gouden regel 💛"
        intro="Heeft het een duidelijke link met jongeren? Dat is de eerste vraag bij elke organisatie, elke opdracht en elk profiel."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {YOUTH_GOALS.filter((g) => g.id !== "anders").map((g) => (
            <p key={g.id} className="rounded-3xl bg-card p-4 text-sm shadow-soft">
              <span aria-hidden className="mr-1">
                {g.emoji}
              </span>
              {g.label}
            </p>
          ))}
        </div>
        <p className="mt-4 max-w-2xl rounded-2xl bg-muted p-4 text-sm">
          Bedrijven, organisaties én particulieren zijn welkom, zolang de samenwerking echt iets met jongeren te maken
          heeft. Een particulier die hulp zoekt (zoals een hond uitlaten) kan een jongere een eerste betaalde werkervaring
          geven. Gewoon extra
          personeel zoeken of algemene reclame past niet. En jongeren zijn nooit goedkope arbeidskrachten: elke opdracht
          heeft een eerlijke vergoeding en duidelijke afspraken.
        </p>
      </SiteSection>

      <SiteSection title="Wat kun je er doen?">
        <div className="grid gap-3 sm:grid-cols-3">
          {CATEGORIES.map((c) => (
            <div key={c.id} className="rounded-3xl bg-card p-4 shadow-soft">
              <p className="text-2xl" aria-hidden>
                {c.emoji}
              </p>
              <h3 className="mt-1 font-bold">{c.label}</h3>
              <p className="text-sm text-muted-foreground">{c.hint}</p>
            </div>
          ))}
        </div>
      </SiteSection>

      <SiteSection
        title="Eerlijk betalen 💶"
        intro="CeritaStudio legt geen vaste prijzen op. De opdrachtgever kiest hoe er betaald wordt, en de jongere mag zelf een bedrag voorstellen."
      >
        <div className="grid gap-3 sm:grid-cols-4">
          {PAY_TYPES.filter((p) => p.id !== "combinatie").map((p) => (
            <p key={p.id} className="rounded-3xl bg-card p-4 text-sm font-semibold shadow-soft">
              {p.label}
            </p>
          ))}
        </div>
        <p className="mt-4 max-w-2xl rounded-2xl bg-muted p-4 text-sm">
          Een uurtarief is nooit lager dan het minimumuurloon voor die leeftijd. Een opdracht ligt pas vast als jullie
          allebei akkoord zijn met het bedrag, het werk, wanneer er betaald wordt en wat er gebeurt bij afzeggen.
        </p>
      </SiteSection>

      <SiteSection title="Zo werkt het">
        <ol className="grid gap-3 sm:grid-cols-4">
          {STEPS.map(([emoji, title, text], i) => (
            <li key={title} className="rounded-3xl bg-card p-4 shadow-soft">
              <p className="text-2xl" aria-hidden>
                {emoji}
              </p>
              <h3 className="mt-1 font-bold">
                {i + 1}. {title}
              </h3>
              <p className="text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </SiteSection>

      <SiteSection title="Veilig en eerlijk">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-3xl bg-card p-5 shadow-soft">
            <h3 className="font-bold">🏢 Voor organisaties</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {ORG_RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl bg-card p-5 shadow-soft">
            <h3 className="font-bold">🙋 Voor jongeren</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {TALENT_RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
              <li>Je ziet altijd vooraf welke gegevens een organisatie te zien krijgt.</li>
            </ul>
          </div>
        </div>
        <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
          CeritaStudio staat los van de CeritaProject-app voor jongeren. Organisaties komen nooit in de groepen, chats of
          profielen van die app.
        </p>
      </SiteSection>

      <SiteSection title="Doe mee">
        <div className="flex flex-wrap gap-3">
          <a
            href={loginFor("studio", undefined, "org")}
            className="rounded-full bg-primary px-5 py-3 font-semibold text-primary-foreground"
          >
            🏢 Aanmelden als organisatie
          </a>
          <a href={loginFor("studio", undefined, "talent")} className="rounded-full border-2 border-primary px-5 py-3 font-semibold">
            🙋 Aanmelden als jongere
          </a>
        </div>
      </SiteSection>
    </SiteLayout>
  );
}
