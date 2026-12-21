import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { TRACK_FROM, type AccountsSince as Counts } from "@/lib/usage";

const fromLabel = new Date(`${TRACK_FROM}T12:00:00`).toLocaleDateString("nl-NL", {
  day: "numeric",
  month: "long",
});

/** Beheer → Start: accounts made and members who logged in (opened the app) since TRACK_FROM. Only numbers. */
export function AccountsSince() {
  const { data, isError } = useQuery({
    queryKey: ["accounts-since", TRACK_FROM],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "accounts_since" as never,
        { _from: TRACK_FROM } as never,
      );
      if (error) throw error;
      return data as unknown as Counts;
    },
  });

  if (isError) {
    return (
      <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
        Plak update-99 in Supabase → SQL Editor en klik Run om te zien hoeveel accounts er vanaf{" "}
        {fromLabel} zijn gemaakt en ingelogd.
      </p>
    );
  }

  const tiles = [
    { n: data?.gemaakt, label: "accounts gemaakt", sub: `vandaag +${data?.gemaakt_vandaag ?? 0}` },
    { n: data?.ingelogd, label: "ingelogd", sub: `vandaag ${data?.ingelogd_vandaag ?? 0}` },
  ];
  return (
    <section className="space-y-2 rounded-3xl bg-card p-4 shadow-soft">
      <h2 className="text-lg">🚀 Vanaf {fromLabel}</h2>
      <div className="grid grid-cols-2 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl bg-muted p-3">
            <p className="text-3xl font-bold leading-none">{t.n ?? "…"}</p>
            <p className="mt-1 text-sm font-semibold">{t.label}</p>
            <p className="text-xs text-muted-foreground">{t.sub}</p>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Ingelogd = de app geopend. Jij en andere beheerders tellen niet mee.
      </p>
    </section>
  );
}
