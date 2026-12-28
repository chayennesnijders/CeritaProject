import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { sendSurveyMails } from "@/lib/survey.functions";
import {
  SURVEY_KIND_LABEL,
  avgLabel,
  isSurveyKind,
  surveyStats,
  type SurveyRow,
} from "@/lib/survey";

type Stats = {
  people: number;
  mailed: number;
  to_send: number;
  mailed_by_kind: Record<string, number>;
  rows: SurveyRow[];
};

/**
 * Beheer → Enquête (update-120): send the one-week survey by hand (an example to yourself first)
 * and read the answers. Only totals and texts, never who wrote what.
 */
export function SurveyAdmin() {
  const qc = useQueryClient();
  const send = useServerFn(sendSurveyMails);
  const [busy, setBusy] = useState<"test" | "all" | null>(null);
  const [sure, setSure] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [filter, setFilter] = useState<number | null>(null);
  const { data, error } = useQuery({
    queryKey: ["admin-survey"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_survey_stats" as never);
      if (error) throw error;
      return data as unknown as Stats;
    },
  });

  async function test() {
    setBusy("test");
    try {
      const r = await send({ data: { test: true } });
      toast.success(
        `Twee voorbeelden verstuurd naar ${r.to} (jongeren en ouders). Kijk ook in je spam.`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Versturen lukte niet.");
    } finally {
      setBusy(null);
    }
  }
  async function all() {
    setSure(false);
    setBusy("all");
    let total = 0;
    try {
      for (let round = 0; round < 200; round++) {
        const r = await send({ data: {} });
        total += r.sent;
        setProgress(`${total} verstuurd, nog ${r.left} te gaan…`);
        if (!r.left || !r.sent) break;
      }
      toast.success(`Klaar: ${total} mails verstuurd.`);
    } catch (e) {
      toast.error(
        `${e instanceof Error ? e.message : "Versturen lukte niet."} (${total} waren al verstuurd.)`,
      );
    } finally {
      setBusy(null);
      setProgress(null);
      void qc.invalidateQueries({ queryKey: ["admin-survey"] });
    }
  }

  if (error)
    return (
      <p className="rounded-2xl bg-muted p-4 text-sm">
        ⭐ Plak eerst update-120 in Supabase → SQL Editor en klik Run.
      </p>
    );
  if (!data) return <p className="text-sm text-muted-foreground">Even laden…</p>;

  const s = surveyStats(data.rows);
  const top = Math.max(1, ...s.dist.map((d) => d.count));
  const rate = data.mailed ? Math.round((s.count / data.mailed) * 100) : 0;
  const shown = data.rows.filter((r) => filter === null || r.stars === filter);

  return (
    <div className="space-y-5">
      <section className="space-y-3 rounded-3xl border-2 border-primary bg-secondary p-5 text-sm text-secondary-foreground">
        <h2 className="text-lg">⭐ Enquête: "Een week CeritaProject"</h2>
        <p className="text-xs">
          Een kort verhaaltje over de eerste 7 dagen en drie vragen: hoeveel sterren, wat vinden ze
          ervan en wat kan beter. Gaat naar iedereen met een account (jongeren, coaches, ouders en
          leraren; geen beheerders, klantenzoekers of CeritaStudio). Niemand krijgt hem twee keer en
          er gaat niets vanzelf. Stuur eerst een voorbeeld naar jezelf.
        </p>
        <p className="text-xs font-semibold">
          {data.to_send} nog te versturen · {data.mailed} verstuurd
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="rounded-full"
            disabled={!!busy}
            onClick={() => void test()}
          >
            {busy === "test" ? "Bezig…" : "📨 Eerst een voorbeeld naar mij"}
          </Button>
          {data.to_send > 0 && !sure && (
            <Button className="rounded-full" disabled={!!busy} onClick={() => setSure(true)}>
              Versturen naar {data.to_send} accounts
            </Button>
          )}
        </div>
        {sure && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-card p-3 text-card-foreground">
            <span className="flex-1">
              Weet je het zeker? {data.to_send} mensen krijgen nu de enquête.
            </span>
            <Button size="sm" className="rounded-full" onClick={() => void all()}>
              Ja, versturen
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="rounded-full"
              onClick={() => setSure(false)}
            >
              Nee
            </Button>
          </div>
        )}
        {progress && <p className="text-xs">{progress}</p>}
      </section>

      <section className="grid grid-cols-3 gap-2">
        <Tile big={avgLabel(s.avg)} small="gemiddeld ⭐" />
        <Tile big={String(s.count)} small="antwoorden" />
        <Tile big={data.mailed ? `${rate}%` : "–"} small="deed mee" />
      </section>

      <section className="space-y-2 rounded-3xl bg-card p-5 shadow-soft">
        <h3 className="font-semibold">Sterren</h3>
        <ul className="space-y-1.5">
          {s.dist.map((d) => (
            <li key={d.stars}>
              <button
                type="button"
                onClick={() => setFilter(filter === d.stars ? null : d.stars)}
                aria-pressed={filter === d.stars}
                title={`${d.count} keer ${d.stars} ${d.stars === 1 ? "ster" : "sterren"}`}
                className={`flex w-full items-center gap-2 rounded-xl p-1 text-left text-sm ${filter === d.stars ? "bg-muted" : ""}`}
              >
                <span className="w-24 shrink-0 tracking-tighter">{"⭐".repeat(d.stars)}</span>
                <span className="relative h-4 flex-1 overflow-hidden rounded bg-muted">
                  <span
                    className="absolute inset-y-0 left-0 rounded-r bg-primary"
                    style={{ width: `${(d.count / top) * 100}%` }}
                  />
                </span>
                <span className="w-8 shrink-0 text-right tabular-nums">{d.count}</span>
              </button>
            </li>
          ))}
        </ul>
        {s.byKind.length > 1 && (
          <table className="mt-2 w-full text-sm">
            <caption className="sr-only">Gemiddelde per soort account</caption>
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="font-normal">Wie</th>
                <th className="text-right font-normal">Antwoorden</th>
                <th className="text-right font-normal">Gemiddeld</th>
              </tr>
            </thead>
            <tbody>
              {s.byKind.map((k) => (
                <tr key={k.kind}>
                  <td>{k.label}</td>
                  <td className="text-right tabular-nums">
                    {k.count}
                    <span className="text-xs text-muted-foreground">
                      {" "}
                      / {data.mailed_by_kind[k.kind] ?? 0}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">⭐ {avgLabel(k.avg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-semibold">
            Antwoorden{filter ? ` met ${filter} ${filter === 1 ? "ster" : "sterren"}` : ""} (
            {shown.length})
          </h3>
          {filter && (
            <button className="text-xs underline" onClick={() => setFilter(null)}>
              Alles tonen
            </button>
          )}
        </div>
        {shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nog geen antwoorden.</p>
        ) : (
          shown.map((r, i) => (
            <article key={i} className="space-y-2 rounded-2xl bg-card p-4 text-sm shadow-soft">
              <p className="flex justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {"⭐".repeat(r.stars)} ·{" "}
                  {isSurveyKind(r.kind) ? SURVEY_KIND_LABEL[r.kind] : r.kind}
                </span>
                <span>{new Date(r.created_at).toLocaleDateString("nl-NL")}</span>
              </p>
              {r.liked && (
                <p className="whitespace-pre-wrap break-words">
                  <span className="font-semibold">Vindt ervan: </span>
                  {r.liked}
                </p>
              )}
              {r.better && (
                <p className="whitespace-pre-wrap break-words">
                  <span className="font-semibold">Kan beter: </span>
                  {r.better}
                </p>
              )}
              {!r.liked && !r.better && (
                <p className="text-xs text-muted-foreground">Alleen sterren gegeven.</p>
              )}
            </article>
          ))
        )}
        <p className="text-[11px] text-muted-foreground">Nooit wie, alleen wat.</p>
      </section>
    </div>
  );
}

function Tile({ big, small }: { big: string; small: string }) {
  return (
    <div className="rounded-2xl bg-card p-3 text-center shadow-soft">
      <p className="font-display text-2xl tabular-nums">{big}</p>
      <p className="text-xs text-muted-foreground">{small}</p>
    </div>
  );
}
