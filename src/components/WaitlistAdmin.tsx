import { heardCounts } from "@/lib/heard-from";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PIONEER_PLACES } from "@/lib/pet";
import { Button } from "@/components/ui/button";

/**
 * Beheer → Overzicht: the Riti switch and where people know CeritaProject from. The waitlist numbers
 * and mail statistics are gone; the data and server functions stay.
 */
export function WaitlistAdmin() {
  return (
    <section className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
      <h2 className="text-lg">📝 Aanmeldingen</h2>
      <PioneerSwitch />
      <HeardFromStats />
    </section>
  );
}

/**
 * Riti for the first 500 young people (waitlist and existing accounts, update-77): open it once everyone
 * has heard the app is online. Until then pioneers see that their place is waiting.
 */
function PioneerSwitch() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["pioneer-settings"],
    queryFn: async () => {
      const [s, left] = await Promise.all([
        supabase.from("pioneer_settings").select("open").maybeSingle(),
        supabase.rpc("pioneer_places_left"),
      ]);
      if (s.error) return null; // update-77 not run yet
      return { open: !!s.data?.open, left: left.data ?? null };
    },
  });
  if (!data) return null;
  const toggle = async () => {
    const { error } = await supabase.rpc("set_pioneers_open", { _open: !data.open });
    toast[error ? "error" : "success"](
      error ? error.message : !data.open ? "Riti staat open 🧸" : "Riti staat weer dicht",
    );
    void qc.invalidateQueries({ queryKey: ["pioneer-settings"] });
    void qc.invalidateQueries({ queryKey: ["exclusive-unlocks"] });
  };
  const taken = data.left === null ? null : PIONEER_PLACES - data.left;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-secondary p-3 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          🧸 Riti voor de eerste {PIONEER_PLACES} {data.open ? "· open" : "· nog dicht"}
        </p>
        <p className="text-xs text-muted-foreground">
          {taken !== null &&
            `${taken} van de ${PIONEER_PLACES} plekken bezet (wachtlijst en accounts samen). `}
          Zet dit open als iedereen gemaild is dat de app online staat.
        </p>
      </div>
      <Button
        size="sm"
        className="rounded-full"
        variant={data.open ? "outline" : "default"}
        onClick={() => void toggle()}
      >
        {data.open ? "Weer dicht" : "Riti openzetten"}
      </Button>
    </div>
  );
}

/**
 * The launch mail ("De app is er!") straight from here through Resend: first an example to yourself,
 * then per group, one mail per address in batches; sent rows are marked mailed, so nobody gets it twice.
 */
/** "Waar ken je CeritaProject van?" (update-116): totals per choice, never who. */
export function HeardFromStats() {
  const { data, error } = useQuery({
    queryKey: ["admin-heard-stats"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_heard_stats" as never);
      if (error) throw error;
      return data as unknown as {
        waitlist: Record<string, number>;
        accounts: Record<string, number>;
        other?: { text: string; n: number }[];
        details?: Record<string, { text: string; n: number }[]>;
      };
    },
  });
  if (error)
    return (
      <p className="rounded-2xl bg-muted p-3 text-xs">
        📣 Draai update-116 in Supabase om te zien waar mensen CeritaProject van kennen.
      </p>
    );
  if (!data) return null;
  const both: Record<string, number> = { ...data.waitlist };
  for (const [k, n] of Object.entries(data.accounts)) both[k] = (both[k] ?? 0) + n;
  const { total, rows } = heardCounts(both);
  const top = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="space-y-2 rounded-2xl border-2 border-primary bg-card p-3 text-sm">
      <p className="font-semibold">📣 Waar kennen ze CeritaProject van? ({total})</p>
      {total === 0 ? (
        <p className="text-xs text-muted-foreground">
          Nog geen antwoorden. Iedereen die zich vanaf nu aanmeldt (wachtlijst of account) kiest het
          hier.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.id} className="relative overflow-hidden rounded-xl px-3 py-1.5">
              <span
                className="absolute inset-y-0 left-0 rounded-xl bg-primary/15"
                style={{ width: `${(r.count / top) * 100}%` }}
                aria-hidden
              />
              <span className="relative flex items-baseline justify-between gap-3">
                <span className="whitespace-nowrap">
                  {r.emoji} {r.label}
                </span>
                <span className="whitespace-nowrap tabular-nums">
                  {r.count}{" "}
                  <span className="text-muted-foreground">
                    ({Math.round((r.count / Math.max(total, 1)) * 100)}%)
                  </span>
                </span>
              </span>
              <span className="relative block text-[11px] text-muted-foreground">
                wachtlijst {data.waitlist[r.id] ?? 0} · account {data.accounts[r.id] ?? 0}
              </span>
              {(() => {
                // Before update-136 only the "Anders" answers come back, as data.other.
                const answers =
                  data.details?.[r.id] ?? (r.id === "anders" ? (data.other ?? []) : []);
                return answers.length > 0 ? (
                  <ul className="relative mt-1.5 space-y-0.5 border-l-2 border-primary/40 pl-2 text-xs">
                    {answers.map((o) => (
                      <li key={o.text} className="flex justify-between gap-3">
                        <span className="break-words">"{o.text}"</span>
                        <span className="tabular-nums text-muted-foreground">{o.n}×</span>
                      </li>
                    ))}
                  </ul>
                ) : null;
              })()}
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-muted-foreground">Alleen aantallen, nooit wie.</p>
    </div>
  );
}
