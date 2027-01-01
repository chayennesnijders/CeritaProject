import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DEVICE_LABEL } from "@/lib/install";
import { coverageTotals, percent, type PushCoverageRow } from "@/lib/push-ask";

/**
 * Beheer → Start (update-124): per kind of device how many members can get notifications. Only
 * totals, never who. Shows where it goes wrong (usually iPhones in the browser).
 */
export function AdminPushCoverage() {
  const { data, isError } = useQuery({
    queryKey: ["admin-push-coverage"],
    refetchInterval: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_push_coverage" as never);
      if (error) throw error;
      return (data ?? []) as unknown as PushCoverageRow[];
    },
  });
  if (isError)
    return (
      <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
        🔔 Wil je zien wie meldingen aan heeft per soort telefoon? Plak update-124 in Supabase → SQL
        Editor en klik Run.
      </p>
    );
  if (!data) return null;
  const t = coverageTotals(data);
  const iphoneBrowser = data.find((r) => r.platform === "iphone-browser");
  return (
    <section className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg">🔔 Meldingen aan</h2>
        <span className="text-sm text-muted-foreground">
          {t.withPush} van {t.people} ({t.rate}%)
        </span>
      </div>
      <ul className="space-y-2">
        {data.map((r) => {
          const p = percent(r.with_push, r.people);
          return (
            <li key={r.platform} className="space-y-1 text-sm">
              <div className="flex justify-between gap-2">
                <span>{DEVICE_LABEL[r.platform] ?? r.platform}</span>
                <span className="tabular-nums text-muted-foreground">
                  {r.with_push} / {r.people} · {p}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${p}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      {iphoneBrowser && iphoneBrowser.people > 0 && (
        <p className="text-xs text-muted-foreground">
          🍎 {iphoneBrowser.people} mensen openden CeritaProject het laatst in Safari op een iPhone.
          Sinds 30 december kunnen iPhone-gebruikers in Safari of op het beginscherm er niet meer in:
          ze zien alleen een scherm dat ze eerst de app moeten downloaden. Zodra ze de app openen,
          tellen ze hier mee als iPhone-app.
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">
        Telt het soort telefoon dat iemand het laatst gebruikte. Jij en andere beheerders tellen
        niet mee.
      </p>
    </section>
  );
}
