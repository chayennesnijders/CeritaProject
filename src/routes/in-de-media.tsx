import { createFileRoute } from "@tanstack/react-router";
import { SiteHero, SiteLayout, SiteSection } from "@/components/SiteLayout";
import { ORG } from "@/lib/legal";
import { pressDate, pressNewestFirst } from "@/lib/press";

export const Route = createFileRoute("/in-de-media")({
  head: () => ({
    meta: [
      { title: "In de media — CeritaProject" },
      {
        name: "description",
        content: "Artikelen over CeritaProject, de veilige app voor jongeren van 13 tot 27 jaar.",
      },
    ],
  }),
  component: InTheMedia,
});

function InTheMedia() {
  const items = pressNewestFirst();
  return (
    <SiteLayout>
      <SiteHero emoji="📰" title="In de media" text="Wat er over CeritaProject is geschreven." />

      <SiteSection title="Artikelen">
        <ul className="max-w-2xl space-y-4">
          {items.map((m) => (
            <li key={m.url} className="rounded-3xl bg-card p-5 shadow-soft">
              <p className="text-sm text-muted-foreground">
                {m.outlet} · <time dateTime={m.date}>{pressDate(m.date)}</time>
              </p>
              <h3 className="mt-1 text-xl font-bold">{m.title}</h3>
              <p className="mt-2">{m.summary}</p>
              {m.quote && (
                <blockquote className="mt-3 border-l-4 border-primary pl-3 italic">
                  “{m.quote}”
                </blockquote>
              )}
              <a
                href={m.url}
                className="mt-4 inline-block rounded-full bg-primary px-5 py-2 font-semibold text-primary-foreground"
              >
                Lees het artikel bij {m.outlet}
              </a>
            </li>
          ))}
        </ul>
      </SiteSection>

      <SiteSection title="Voor journalisten">
        <div className="max-w-2xl space-y-3">
          <p>
            Wil je schrijven over CeritaProject? Mail naar{" "}
            <a href={`mailto:${ORG.email}`} className="font-semibold underline">
              {ORG.email}
            </a>{" "}
            of stuur een bericht via het{" "}
            <a href="/contact-ons" className="font-semibold underline">
              contactformulier
            </a>
            .
          </p>
          <p className="text-sm text-muted-foreground">
            De verhalen en gegevens van jongeren in de app delen we nooit, ook niet anoniem voor een
            artikel.
          </p>
        </div>
      </SiteSection>
    </SiteLayout>
  );
}
