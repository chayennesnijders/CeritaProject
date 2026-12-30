import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { FREQ_GROUPS, freqTotals, type FreqRow } from "@/lib/frequency";

/**
 * Beheer → Start: how often members come, over the last 4 weeks (admin_visit_frequency, update-127 and update-128).
 * Only totals per group; never who.
 */
const KINDS = [
  { key: "alle", label: "Alle accounts", noun: "accounts" },
  { key: "jongere", label: "Jongeren", noun: "jongeren" },
  { key: "coach", label: "Coaches", noun: "coaches" },
  { key: "ouder", label: "Ouders", noun: "ouders" },
  { key: "leraar", label: "Leraren", noun: "leraren" },
] as const;
type Kind = (typeof KINDS)[number]["key"];

export function AdminFrequency() {
  const [soort, setSoort] = useState<Kind>("alle");
  const { data, error, isLoading } = useQuery({
    queryKey: ["admin-visit-frequency"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_visit_frequency" as never);
      if (error) throw error;
      return (data ?? []) as unknown as FreqRow[];
    },
  });
  const totals = freqTotals(data ?? [], soort === "alle" ? undefined : soort);
  const all = Object.values(totals).reduce((a, b) => a + b, 0);
  const measured = all - totals.nieuw;
  const max = Math.max(1, ...Object.values(totals));
  const pct = (n: number) => (measured > 0 ? Math.round((n * 100) / measured) : 0);

  return (
    <section className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
      <h2 className="text-lg">📆 Hoe vaak komen leden?</h2>
      <p className="text-xs text-muted-foreground">
        Alle accounts die vanaf 21 december zijn gemaakt. Over de laatste 4 weken: op hoeveel dagen
        iemand de app opende. Wie korter lid is, telt naar verhouding. Accounts van minder dan een
        week staan apart, die zijn nog niet te beoordelen. Alleen aantallen, nooit wie.
      </p>
      <div className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button
            key={k.key}
            type="button"
            aria-pressed={soort === k.key}
            onClick={() => setSoort(k.key)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${soort === k.key ? "bg-primary text-primary-foreground" : "bg-muted"}`}
          >
            {k.label}
          </button>
        ))}
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Even tellen…</p>
      ) : error ? (
        <p className="text-sm text-destructive">
          {/admin_visit_frequency|PGRST202/.test((error as Error).message)
            ? "Dit werkt pas nadat update-128 in Supabase is geplakt."
            : "De cijfers konden niet worden geladen."}
        </p>
      ) : (
        <ul className="space-y-2">
          {FREQ_GROUPS.map((g) => {
            const n = totals[g.key];
            const quiet = g.key === "weg" || g.key === "nieuw";
            return (
              <li key={g.key} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span>
                    <span className="font-semibold">{g.label}</span>{" "}
                    <span className="text-xs text-muted-foreground">· {g.hint}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {n}
                    {g.key !== "nieuw" && measured > 0 && (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        ({pct(n)}%)
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted" aria-hidden>
                  <div
                    className={`h-2 rounded-full ${quiet ? "bg-muted-foreground/40" : "bg-primary"}`}
                    style={{ width: `${(n / max) * 100}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {!isLoading && !error && (
        <p className="text-xs text-muted-foreground">
          {all} {KINDS.find((k) => k.key === soort)?.noun} sinds 21 december, waarvan {measured}{" "}
          lang genoeg lid om in te delen.
        </p>
      )}
    </section>
  );
}
