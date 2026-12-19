import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { controlNumbers } from "@/lib/studio";
import { StudioAdmin, useStudioAdminData, type StudioView } from "@/components/StudioAdmin";
import { LessonsAdmin } from "@/components/LessonsAdmin";
import { PartnersAdmin } from "@/components/PartnersAdmin";
import { IntakesAdmin } from "@/components/IntakesAdmin";
import { TrialsAdmin } from "@/components/TrialsAdmin";
import { AssignmentsAdmin } from "@/components/AssignmentsAdmin";

type Screen = StudioView | "lessen" | "klantenzoekers" | "intakes" | "proeflessen" | "verkoopopdrachten";

export const Route = createFileRoute("/studio-beheer")({
  ssr: false,
  head: () => ({ meta: [{ title: "Beheer — CeritaStudio" }] }),
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/studio-aanmelden", search: { inloggen: true, terug: location.href } as never });
  },
  component: StudioBeheer,
});

const MARKET: [StudioView, string, string][] = [
  ["controle", "🔍", "Te controleren"],
  ["organisaties", "🏢", "Organisaties"],
  ["jongeren", "🙋", "Jongeren"],
  ["opdrachten", "📋", "Opdrachten"],
  ["matches", "🤝", "Matches"],
  ["meldingen", "🚩", "Meldingen"],
  ["instellingen", "⚙️", "Instellingen"],
];
const LESSONS: [Screen, string, string][] = [
  ["lessen", "📚", "Lessen & scholen"],
  ["klantenzoekers", "💼", "Klantenzoekers"],
  ["intakes", "📝", "Intakes scholen"],
  ["proeflessen", "🎁", "Proeflessen"],
  ["verkoopopdrachten", "📨", "Verkoopopdrachten"],
];

/**
 * CeritaStudio's own Beheer (/studio-beheer), separate from CeritaProject's Beheer: the marketplace's
 * control centre and the CeritaStudio Lessen parts, each on its own screen. Admins only.
 */
function StudioBeheer() {
  const { data: me } = useMe();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [screen, setScreen] = useState<Screen | null>(null);
  const label = [...MARKET, ...LESSONS].find(([id]) => id === screen);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <button type="button" onClick={() => setScreen(null)} className="flex items-center gap-2 font-display text-lg font-bold">
            <span aria-hidden className="grid size-9 place-items-center rounded-xl bg-primary text-lg text-primary-foreground">
              ✨
            </span>
            <span>CeritaStudio · Beheer</span>
          </button>
          <button
            type="button"
            className="ml-auto rounded-full border border-input px-3 py-1.5 text-sm"
            onClick={async () => {
              await qc.cancelQueries();
              qc.clear();
              await supabase.auth.signOut();
              nav({ to: "/ceritastudio", replace: true });
            }}
          >
            Uitloggen
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-4">
        {!me ? (
          <p className="text-sm text-muted-foreground">Laden…</p>
        ) : !me.isAdmin ? (
          <div className="mt-8 space-y-2 rounded-3xl bg-card p-6 text-center shadow-soft">
            <p className="text-3xl">🔒</p>
            <p>Dit is het beheer van CeritaStudio. Alleen de beheerder kan hier komen.</p>
            <Link to="/studio" className="font-semibold text-primary underline">
              Naar mijn CeritaStudio
            </Link>
          </div>
        ) : screen ? (
          <div className="space-y-3">
            <button type="button" onClick={() => setScreen(null)} className="text-sm font-semibold text-primary">
              ← Terug naar het overzicht
            </button>
            <h1 className="text-xl font-bold">
              {label?.[1]} {label?.[2]}
            </h1>
            {screen === "lessen" ? (
              <LessonsAdmin />
            ) : screen === "klantenzoekers" ? (
              <PartnersAdmin />
            ) : screen === "intakes" ? (
              <IntakesAdmin />
            ) : screen === "proeflessen" ? (
              <TrialsAdmin />
            ) : screen === "verkoopopdrachten" ? (
              <AssignmentsAdmin />
            ) : (
              <StudioAdmin only={screen} />
            )}
          </div>
        ) : (
          <Overview go={setScreen} />
        )}
      </main>
    </div>
  );
}

function Overview({ go }: { go: (s: Screen) => void }) {
  const { data } = useStudioAdminData();
  const n = data ? controlNumbers(data) : null;
  const openReports = data ? data.reports.filter((r) => r.status === "nieuw").length : 0;
  const badge: Partial<Record<Screen, number>> = n
    ? { controle: n.aanvragen + n.profielen, matches: n.bevestigen, meldingen: openReports }
    : {};
  const tile = (id: Screen, emoji: string, text: string) => (
    <button
      key={id}
      type="button"
      onClick={() => go(id)}
      className="relative rounded-3xl bg-card p-4 text-left shadow-soft active:scale-95"
    >
      <span className="block text-3xl" aria-hidden>
        {emoji}
      </span>
      <span className="mt-1 block font-semibold">{text}</span>
      {badge[id] ? (
        <span className="absolute right-3 top-3 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
          {badge[id]}
        </span>
      ) : null}
    </button>
  );
  return (
    <div className="space-y-5">
      {n && (
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {(
            [
              ["Nieuwe aanvragen", n.aanvragen],
              ["Te beoordelen profielen", n.profielen],
              ["Actieve opdrachten", n.actief],
              ["Afgeronde matches", n.afgerond],
            ] as const
          ).map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-card p-3 shadow-soft">
              <p className="font-display text-2xl">{v}</p>
              <p className="text-[11px] font-semibold text-muted-foreground">{l}</p>
            </div>
          ))}
        </div>
      )}
      <section>
        <h2 className="mb-2 text-lg font-bold">✨ Marktplaats</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{MARKET.map(([id, e, t]) => tile(id, e, t))}</div>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-bold">📚 CeritaStudio Lessen</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{LESSONS.map(([id, e, t]) => tile(id, e, t))}</div>
      </section>
    </div>
  );
}
