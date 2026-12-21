import { createFileRoute } from "@tanstack/react-router";
import { SiteCard, SiteHero, SiteLayout, SiteSection } from "@/components/SiteLayout";
import { loginFor } from "@/lib/site";
import { normalizeRefCode } from "@/lib/partner";
import {
  AUDIENCES,
  FREE_TRIAL_COUNT,
  SALES_BRAND,
  audienceById,
  audienceFaq,
  audiencePackages,
  intakeHref,
  lessonsHref,
  type Audience,
  type AudienceId,
} from "@/lib/sales-page";

/**
 * The central sales page for the lesson packages, sold as CeritaStudio: one entrance per audience
 * (scholen, jongerenorganisaties, professionals, jeugdzorg en welzijn), each on its own screen (?voor=…). Klantenzoekers share it with
 * their code (?code=…), which the intake buttons carry along. Content in src/lib/sales-page.ts.
 */
export const Route = createFileRoute("/voor-organisaties")({
  validateSearch: (s: Record<string, unknown>): { voor?: AudienceId; code?: string } => {
    const out: { voor?: AudienceId; code?: string } = {};
    const a = audienceById(typeof s["voor"] === "string" ? s["voor"] : null);
    if (a) out.voor = a.id;
    const code = typeof s["code"] === "string" ? normalizeRefCode(s["code"]) : null;
    if (code) out.code = code;
    return out;
  },
  head: () => ({
    meta: [
      { title: "CeritaStudio — lessen die aansluiten bij de leefwereld van jongeren" },
      {
        name: "description",
        content:
          "Actueel, interactief lesmateriaal voor scholen, jongerenorganisaties, jeugdzorg en professionals die jongeren begeleiden. Probeer drie lessen gratis.",
      },
    ],
  }),
  component: ForOrganisations,
});

const href = (voor?: AudienceId, code?: string) => {
  const q = new URLSearchParams();
  if (voor) q.set("voor", voor);
  if (code) q.set("code", code);
  const s = q.toString();
  return `/voor-organisaties${s ? `?${s}` : ""}`;
};

function ForOrganisations() {
  const { voor, code } = Route.useSearch();
  const audience = audienceById(voor);
  return (
    <SiteLayout>
      {audience ? <AudienceScreen a={audience} code={code} /> : <Entrances code={code} />}
    </SiteLayout>
  );
}

/** The start screen: the promise, four big entrances and the free trial lessons. Nothing else to read. */
function Entrances({ code }: { code?: string | undefined }) {
  return (
    <>
      <SiteHero
        emoji="📚"
        title={SALES_BRAND.name}
        text={`${SALES_BRAND.tagline} ${SALES_BRAND.intro}`}
        primary={{ label: `Probeer ${FREE_TRIAL_COUNT} lessen gratis`, href: lessonsHref(code) }}
        secondary={{ label: "Doe de intake (2 minuten)", href: intakeHref(code) }}
      />
      <SiteSection title={`Voor wie is ${SALES_BRAND.name}?`}>
        <div className="grid gap-4 sm:grid-cols-2">
          {AUDIENCES.map((a) => (
            <a
              key={a.id}
              href={href(a.id, code)}
              className="flex items-start gap-4 rounded-3xl border-2 border-border bg-card p-5 shadow-soft transition hover:border-primary focus-visible:border-primary"
            >
              <span className="text-4xl" aria-hidden>
                {a.emoji}
              </span>
              <span>
                <span className="block text-xl font-bold">{a.label}</span>
                <span className="block font-semibold text-primary">{a.focus}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{a.short}</span>
              </span>
            </a>
          ))}
        </div>
      </SiteSection>
      <SiteSection title="Eerst ervaren, dan beslissen.">
        <div className="max-w-2xl rounded-3xl bg-secondary p-5 text-secondary-foreground">
          <p className="text-lg">
            {FREE_TRIAL_COUNT} gratis proeflessen, zonder aankoopverplichting.
          </p>
          <a
            href={lessonsHref(code)}
            className="mt-3 inline-block rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
          >
            Bekijk de proeflessen
          </a>
        </div>
      </SiteSection>
      <SiteSection title="Heeft u al een code?">
        <a
          href={loginFor("leraar")}
          className="inline-block rounded-full border-2 border-primary px-6 py-3 font-semibold"
        >
          Maak een account
        </a>
      </SiteSection>
    </>
  );
}

/** One audience on its own screen: what they get, the packages, how it works and their questions. */
function AudienceScreen({ a, code }: { a: Audience; code?: string | undefined }) {
  const others = AUDIENCES.filter((x) => x.id !== a.id);
  return (
    <>
      <nav aria-label="Ingangen" className="mt-4 flex flex-wrap gap-2 text-sm">
        <a href={href(undefined, code)} className="rounded-full border border-input px-3 py-1.5">
          ← Alle ingangen
        </a>
        {others.map((o) => (
          <a
            key={o.id}
            href={href(o.id, code)}
            className="rounded-full border border-input px-3 py-1.5"
          >
            {o.emoji} {o.label}
          </a>
        ))}
      </nav>
      <SiteHero
        emoji={a.emoji}
        title={a.title}
        text={a.text}
        primary={{ label: "Doe de intake (2 minuten)", href: intakeHref(code) }}
        secondary={{ label: `Probeer ${FREE_TRIAL_COUNT} lessen gratis`, href: lessonsHref(code) }}
      />
      {a.note && <p className="mt-4 max-w-2xl rounded-2xl bg-muted p-4 text-sm">ℹ️ {a.note}</p>}

      <SiteSection title="Wat u krijgt">
        <div className="grid gap-4 sm:grid-cols-3">
          {a.gets.map((g) => (
            <SiteCard key={g.title} emoji={g.emoji} title={g.title} text={g.text} />
          ))}
        </div>
      </SiteSection>

      <SiteSection
        title="Welk pakket past?"
        intro="Het pakket hangt af van hoeveel mensen ermee werken. Zo betaalt u nooit voor plekken die u niet gebruikt. De prijs bespreken we samen."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {audiencePackages(a).map((p) => (
            <div key={p.id} className="rounded-3xl bg-secondary p-5 text-secondary-foreground">
              <p className="text-3xl" aria-hidden>
                {p.emoji}
              </p>
              <h3 className="mt-1 text-lg font-bold">{p.name}</h3>
              <p className="mt-1 text-sm">{p.who}</p>
            </div>
          ))}
        </div>
      </SiteSection>

      <SiteSection title="Hoe het werkt">
        <ol className="grid gap-4 sm:grid-cols-3">
          {a.steps.map(([title, text], i) => (
            <li key={title} className="rounded-3xl bg-card p-5 shadow-soft">
              <p className="font-display text-3xl font-bold" aria-hidden>
                {i + 1}
              </p>
              <h3 className="mt-1 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-sm">{text}</p>
            </li>
          ))}
        </ol>
      </SiteSection>

      <SiteSection title="Vragen">
        <div className="max-w-2xl space-y-2">
          {audienceFaq(a)
            .filter((f) => !f.a.includes("Noem zelf geen prijs"))
            .map((f) => (
              <details key={f.q} className="rounded-3xl bg-card p-4 shadow-soft">
                <summary className="cursor-pointer font-semibold">{f.q}</summary>
                <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
              </details>
            ))}
          <details className="rounded-3xl bg-card p-4 shadow-soft">
            <summary className="cursor-pointer font-semibold">Wat kost het?</summary>
            <p className="mt-2 text-sm text-muted-foreground">
              Dat hangt af van het pakket en hoeveel mensen meedoen. Na de intake krijgt u een
              voorstel, zonder verplichtingen.
            </p>
          </details>
        </div>
        <a href="/organisaties" className="mt-4 inline-block underline">
          Meer over veiligheid, privacy en ons onderzoek onder jongeren
        </a>
      </SiteSection>

      <SiteSection title="Zin om te beginnen?">
        <div className="flex flex-wrap gap-3">
          <a
            href={intakeHref(code)}
            className="inline-block rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
          >
            Doe de intake (2 minuten)
          </a>
          <a
            href={loginFor("leraar")}
            className="inline-block rounded-full border-2 border-primary px-6 py-3 font-semibold"
          >
            Ik heb al een code
          </a>
        </div>
      </SiteSection>
    </>
  );
}
