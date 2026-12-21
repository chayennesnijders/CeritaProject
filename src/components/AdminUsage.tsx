import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  AGE_LABEL,
  SOORT_LABEL,
  isLittleUsed,
  rankFeatures,
  topUses,
  type UsageStats,
} from "@/lib/usage";

const dayName = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("nl-NL", { weekday: "short", day: "numeric" });

/**
 * Beheer → Start: who was active in the last 7 or 30 days and which parts of the app get used.
 * Private parts (diary, mood, Buddy and so on) only show a total, never next to a name.
 */
export function AdminUsage() {
  const [days, setDays] = useState(7);
  const [showPeople, setShowPeople] = useState(false);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["usage-stats", days],
    refetchInterval: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("usage_stats" as never, { _days: days } as never);
      if (error) throw error;
      return data as unknown as UsageStats;
    },
  });

  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg">📈 Gebruik</h2>
        <div className="flex rounded-full bg-muted p-0.5 text-xs font-semibold">
          {[7, 30].map((n) => (
            <button
              key={n}
              onClick={() => setDays(n)}
              className={`rounded-full px-3 py-1 ${days === n ? "bg-background shadow-soft" : "text-muted-foreground"}`}
            >
              {n} dagen
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Cijfers ophalen…</p>
      ) : isError || !data ? (
        <p className="text-sm text-muted-foreground">
          Dit overzicht is er nog niet. Plak update-96 in Supabase → SQL Editor en klik Run.
        </p>
      ) : (
        <UsageBody
          data={data}
          showPeople={showPeople}
          onTogglePeople={() => setShowPeople((v) => !v)}
        />
      )}
    </section>
  );
}

function UsageBody({
  data,
  showPeople,
  onTogglePeople,
}: {
  data: UsageStats;
  showPeople: boolean;
  onTogglePeople: () => void;
}) {
  const features = rankFeatures(data.features);
  const maxUsers = Math.max(1, ...features.map((f) => f.users));
  const maxDay = Math.max(1, ...data.per_dag.map((d) => d.n));
  const little = features.filter((f) => isLittleUsed(f, data.active));
  const sinceReset = new Date(data.since).getTime() > Date.now() - data.days * 86400000 + 60_000;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-3xl font-bold leading-none">
          {data.active}
          <span className="ml-1 text-base font-semibold">actief</span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {Object.entries(data.per_soort)
            .map(([s, n]) => `${n} ${SOORT_LABEL[s] ?? s}`)
            .join(" · ") || "Nog niemand"}
          {sinceReset &&
            ` · sinds ${new Date(data.since).toLocaleDateString("nl-NL", { day: "numeric", month: "long" })} (op nul gezet)`}
        </p>
      </div>

      {data.per_dag.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-semibold text-muted-foreground">Actief per dag</p>
          <div className="flex h-20 items-end gap-1">
            {data.per_dag.map((d) => (
              <div key={d.day} className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
                <span className="text-[10px] font-semibold">{d.n}</span>
                <div
                  className="w-full rounded-t bg-primary"
                  style={{ height: `${Math.max(4, (d.n / maxDay) * 48)}px` }}
                />
                {data.per_dag.length <= 10 && (
                  <span className="truncate text-[9px] text-muted-foreground">
                    {dayName(d.day)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="mb-1 text-xs font-semibold text-muted-foreground">
          Wat wordt gebruikt (aantal leden · hoe vaak)
        </p>
        <ul className="space-y-1.5">
          {features.map((f) => (
            <li key={f.key} className="text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">
                  {f.emoji} {f.label}
                  {f.private && (
                    <span
                      className="ml-1 text-[10px] text-muted-foreground"
                      title="Alleen als totaal"
                    >
                      🔒
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  <b className="text-foreground">{f.users}</b> · {f.actions}×
                </span>
              </div>
              <div className="mt-0.5 h-1.5 rounded-full bg-muted">
                <div
                  className={`h-1.5 rounded-full ${isLittleUsed(f, data.active) ? "bg-muted-foreground/40" : "bg-primary"}`}
                  style={{ width: `${(f.users / maxUsers) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-muted-foreground">
          🔒 Privé-onderdelen tellen alleen als totaal en staan nooit bij een naam.
        </p>
      </div>

      {little.length > 0 && (
        <div className="rounded-2xl bg-muted p-3 text-sm">
          <p className="font-semibold">💤 Weinig gebruikt</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {little.map((f) => `${f.emoji} ${f.label}`).join(" · ")}
          </p>
        </div>
      )}

      <div>
        <button
          onClick={onTogglePeople}
          className="w-full rounded-full border px-3 py-2 text-sm font-semibold"
        >
          {showPeople
            ? "Verberg wie er actief was"
            : `👀 Wie was er actief (${data.people.length})`}
        </button>
        {showPeople && (
          <ul className="mt-2 divide-y">
            {data.people.map((p) => (
              <li key={p.id} className="py-2 text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate font-semibold">{p.name || "Zonder naam"}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {p.dagen} {p.dagen === 1 ? "dag" : "dagen"}
                    {p.laatst && ` · ${dayName(p.laatst)}`}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {SOORT_LABEL[p.soort] ?? p.soort}
                  {p.age_group && AGE_LABEL[p.age_group] && ` · ${AGE_LABEL[p.age_group]}`}
                  {topUses(p, data.features).length > 0 &&
                    " · " +
                      topUses(p, data.features)
                        .map((u) => `${u.emoji} ${u.n}`)
                        .join("  ")}
                </p>
              </li>
            ))}
            {data.people.length === 0 && (
              <li className="py-2 text-sm text-muted-foreground">Nog niemand in deze periode.</li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
