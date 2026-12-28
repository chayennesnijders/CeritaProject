import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SurveyDialog } from "@/components/SurveyPopup";
import { useServerFn } from "@tanstack/react-start";
import { notifySurvey } from "@/lib/push.functions";
import {
  SURVEY_KIND_LABEL,
  avgLabel,
  isSurveyKind,
  surveyStats,
  type SurveyRow,
} from "@/lib/survey";

type Stats = {
  live: boolean;
  live_since: string | null;
  pushed_at?: string | null;
  people: number;
  people_by_kind: Record<string, number>;
  rows: SurveyRow[];
};

/**
 * Beheer → Enquête (update-121): look at the pop-up first, switch it on for everyone and read the
 * answers. Only totals and texts, never who wrote what.
 */
export function SurveyAdmin() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [surePush, setSurePush] = useState(false);
  const push = useServerFn(notifySurvey);
  const [preview, setPreview] = useState<"jongere" | "ouder" | null>(null);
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

  async function setLive(live: boolean) {
    setSure(false);
    setBusy(true);
    const { error } = await supabase.rpc(
      "admin_set_survey_live" as never,
      { _live: live } as never,
    );
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success(live ? "De enquête staat nu in de app 🎉" : "De enquête is uitgezet.");
    void qc.invalidateQueries({ queryKey: ["admin-survey"] });
  }

  async function sendPush() {
    setSurePush(false);
    setBusy(true);
    try {
      const r = await push();
      toast.success(
        `Melding verstuurd naar ${r.people} van de ${r.targets} mensen. De rest heeft geen meldingen aan of zit in zijn stille uren.`,
        { duration: 8000 },
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Versturen lukte niet.");
    } finally {
      setBusy(false);
      void qc.invalidateQueries({ queryKey: ["admin-survey"] });
    }
  }

  if (error)
    return (
      <p className="rounded-2xl bg-muted p-4 text-sm">
        ⭐ Plak eerst update-121 in Supabase → SQL Editor en klik Run.
      </p>
    );
  if (!data) return <p className="text-sm text-muted-foreground">Even laden…</p>;

  const s = surveyStats(data.rows);
  const top = Math.max(1, ...s.dist.map((d) => d.count));
  const rate = data.people ? Math.round((s.count / data.people) * 100) : 0;
  const shown = data.rows.filter((r) => filter === null || r.stars === filter);

  return (
    <div className="space-y-5">
      <section className="space-y-3 rounded-3xl border-2 border-primary bg-secondary p-5 text-sm text-secondary-foreground">
        <h2 className="text-lg">⭐ Enquête: "Een week CeritaProject"</h2>
        <p className="text-xs">
          Een pop-up in de app met een kort verhaaltje over de eerste 7 dagen en drie vragen:
          hoeveel sterren, wat vinden ze ervan en wat kan beter. Voor iedereen met een account
          (jongeren, coaches, ouders en leraren; geen beheerders, klantenzoekers of CeritaStudio).
          Wie antwoordt, ziet hem niet meer. Met "Later" komt hij een dag later terug.
        </p>
        <p className="text-xs font-semibold">
          {data.live
            ? `🟢 Staat aan${data.live_since ? ` sinds ${new Date(data.live_since).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}`
            : "⚪ Staat uit: nog niemand ziet hem"}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => setPreview("jongere")}>
            👀 Bekijk als jongere
          </Button>
          <Button variant="outline" className="rounded-full" onClick={() => setPreview("ouder")}>
            👀 Bekijk als ouder
          </Button>
          {data.live ? (
            <Button
              variant="ghost"
              className="rounded-full"
              disabled={busy}
              onClick={() => void setLive(false)}
            >
              Uitzetten
            </Button>
          ) : (
            !sure && (
              <Button className="rounded-full" disabled={busy} onClick={() => setSure(true)}>
                Zet aan voor iedereen
              </Button>
            )
          )}
        </div>
        {sure && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-card p-3 text-card-foreground">
            <span className="flex-1">
              Weet je het zeker? {data.people} mensen krijgen de enquête de volgende keer dat ze de
              app openen.
            </span>
            <Button size="sm" className="rounded-full" onClick={() => void setLive(true)}>
              Ja, zet aan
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
        {data.live && (
          <div className="space-y-2 rounded-2xl bg-card p-3 text-card-foreground">
            <p className="text-xs font-semibold">🔔 Pushmelding</p>
            {data.pushed_at ? (
              <p className="text-xs text-muted-foreground">
                Verstuurd op{" "}
                {new Date(data.pushed_at).toLocaleString("nl-NL", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                . Hij gaat maar één keer.
              </p>
            ) : surePush ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="flex-1">
                  Iedereen die nog niet antwoordde krijgt nu één melding: "Hoe vond jij je eerste
                  week? 💗". Dit kan maar één keer. Zeker weten?
                </span>
                <Button size="sm" className="rounded-full" onClick={() => void sendPush()}>
                  Ja, versturen
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  onClick={() => setSurePush(false)}
                >
                  Nee
                </Button>
              </div>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  Eén melding naar wie nog niet antwoordde, zodat ze de app openen. Wie in zijn
                  stille uren zit, krijgt hem niet. Stuur hem dus overdag.
                </p>
                <Button
                  size="sm"
                  className="rounded-full"
                  disabled={busy}
                  onClick={() => setSurePush(true)}
                >
                  🔔 Stuur iedereen een melding
                </Button>
              </>
            )}
          </div>
        )}
        <SurveyDialog
          kind={preview ?? "jongere"}
          open={!!preview}
          preview
          onClose={() => setPreview(null)}
        />
      </section>

      <section className="grid grid-cols-3 gap-2">
        <Tile big={avgLabel(s.avg)} small="gemiddeld ⭐" />
        <Tile big={String(s.count)} small="antwoorden" />
        <Tile big={data.people ? `${rate}%` : "–"} small={`deed mee (van ${data.people})`} />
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
                      / {data.people_by_kind[k.kind] ?? 0}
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
