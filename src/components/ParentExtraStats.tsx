import { useQuery } from "@tanstack/react-query";
import { looseDb } from "@/lib/loose-db";
import { ALL_LESSONS, TRACKS } from "@/lib/parent-lessons";
import { PLUS_ANSWERS, PLUS_PRICES, PLUS_WISHES } from "@/lib/parent-plus";

type Extra = {
  lessons: Record<string, number>;
  lesson_people: number;
  thuis_people_7_days: number;
  thuis_messages_7_days: number;
  thuis_people_total: number;
  observations_7_days: number;
  premium: Record<string, number>;
  price: Record<string, number>;
  wishes: Record<string, number>;
};

/**
 * Beheer → Ouderportaal: lessons, Cerita Thuis, observations and the Plus test. Only totals from
 * parent_extra_stats(); never who did what, never conversation content.
 */
export function ParentExtraStats() {
  const { data, isError } = useQuery({
    queryKey: ["parent-extra-stats"],
    queryFn: async () => {
      const { data, error } = await looseDb.rpc("parent_extra_stats");
      if (error) throw error;
      return data as Extra;
    },
  });
  if (isError)
    return (
      <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
        Voor de cijfers over lessen, Cerita Thuis en Plus: plak update-106 in Supabase → SQL Editor
        en klik Run.
      </p>
    );
  if (!data) return null;
  const plusTotal = PLUS_ANSWERS.reduce((n, a) => n + (data.premium[a.id] ?? 0), 0);
  const lessonsDone = Object.values(data.lessons).reduce((a, b) => a + b, 0);
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-2">
        {[
          [data.thuis_people_7_days, "Cerita Thuis", "ouders afgelopen 7 dagen"],
          [data.thuis_messages_7_days, "Berichten", "aan Cerita Thuis, 7 dagen"],
          [lessonsDone, "Lessen gedaan", `door ${data.lesson_people} ouders`],
          [data.observations_7_days, "Observaties", "genoteerd, 7 dagen"],
        ].map(([n, label, sub]) => (
          <div key={label as string} className="rounded-3xl bg-card p-4 shadow-soft">
            <p className="text-3xl font-bold">{n as number}</p>
            <p className="text-sm font-semibold">{label as string}</p>
            <p className="text-xs text-muted-foreground">{sub as string}</p>
          </div>
        ))}
      </section>

      <section className="space-y-2 rounded-3xl bg-card p-5 shadow-soft">
        <h3 className="font-semibold">📚 Lessen in de bibliotheek</h3>
        {TRACKS.map((t) => (
          <div key={t.id} className="text-sm">
            <p className="font-semibold">
              {t.emoji} {t.title}
            </p>
            <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
              {t.lessons.map((l) => (
                <li key={l.id} className="flex justify-between gap-2">
                  <span className="truncate">{l.title}</span>
                  <span className="shrink-0 font-semibold text-foreground">
                    {data.lessons[l.id] ?? 0}× gedaan
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          {ALL_LESSONS.length} lessen in totaal. Antwoorden op de reflectievragen zijn alleen voor
          de ouder.
        </p>
      </section>

      <section className="space-y-2 rounded-3xl bg-card p-5 shadow-soft">
        <h3 className="font-semibold">✨ Interesse in CeritaProject Plus</h3>
        {plusTotal === 0 ? (
          <p className="text-sm text-muted-foreground">Nog geen antwoorden.</p>
        ) : (
          <>
            <p className="text-sm">
              {PLUS_ANSWERS.map((a) => `${a.label}: ${data.premium[a.id] ?? 0}`).join(" · ")}
            </p>
            <p className="text-sm">
              <b>Waard per maand:</b>{" "}
              {PLUS_PRICES.map((p) => `${p.label} ${data.price[p.id] ?? 0}`).join(" · ")}
            </p>
            <ul className="space-y-0.5 text-xs">
              {[...PLUS_WISHES]
                .sort((a, b) => (data.wishes[b.id] ?? 0) - (data.wishes[a.id] ?? 0))
                .map((w) => (
                  <li key={w.id} className="flex justify-between gap-2">
                    <span>{w.label}</span>
                    <span className="font-semibold">{data.wishes[w.id] ?? 0}</span>
                  </li>
                ))}
            </ul>
          </>
        )}
        <p className="text-xs text-muted-foreground">
          Alleen totalen. Er is nog niets te koop en niets op slot.
        </p>
      </section>
      <p className="rounded-2xl bg-secondary p-3 text-xs text-secondary-foreground">
        🔒 Gesprekken met Cerita Thuis, observaties en reflecties zijn alleen voor de ouder. Ook
        beheerders kunnen ze niet lezen.
      </p>
    </div>
  );
}
