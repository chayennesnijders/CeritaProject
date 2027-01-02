import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { DEVICE_LABEL, type DeviceKind } from "@/lib/install";
import { fillDays, NO_COUNT_KEY, PAGE_LABEL, type DayCount } from "@/lib/site-stats";

type Named = { name: string; visits: number; views?: number };
type Stats = {
  today: { visits: number; views: number };
  total: { visits: number; views: number };
  days: DayCount[];
  pages: Named[];
  sources: Named[];
  devices: Named[];
  waitlist: number;
};

const PERIODS = [7, 30, 90] as const;
const SITES = [
  { id: null, label: "Alles" },
  { id: "project", label: "CeritaProject" },
  { id: "studio", label: "CeritaStudio" },
] as const;

const nlToday = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
const shortDay = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });

/** Beheer → Website: visitors of the public website, counted without cookies (update-110). */
export function WebsiteStats() {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [site, setSite] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [noCount, setNoCount] = useState(() => {
    try {
      return localStorage.getItem(NO_COUNT_KEY) === "1";
    } catch {
      return false;
    }
  });
  const { data, error, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin-site-stats", days, site],
    // One retry, then show what went wrong instead of "Even laden…" for a long time.
    retry: 1,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "admin_site_stats" as never,
        { _days: days, _site: site } as never,
      );
      if (error) throw error;
      return data as unknown as Stats;
    },
  });

  function toggleNoCount() {
    const next = !noCount;
    try {
      if (next) localStorage.setItem(NO_COUNT_KEY, "1");
      else localStorage.removeItem(NO_COUNT_KEY);
    } catch {
      /* ignore */
    }
    setNoCount(next);
  }

  const series = data ? fillDays(data.days, days, nlToday()) : [];
  const max = Math.max(1, ...series.map((d) => d.visits));
  const conversion =
    data && data.total.visits > 0 ? Math.round((data.waitlist / data.total.visits) * 1000) / 10 : 0;

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
        <div>
          <h2 className="text-lg">🌐 Website</h2>
          <p className="text-sm text-muted-foreground">
            Bezoekers van ceritaproject.nl (tot 2027 ook van ceritastudio.nl). Geteld zonder cookies,
            IP-adressen of accounts: je ziet alleen aantallen, nooit wie het was.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <Button
              key={p}
              size="sm"
              variant={days === p ? "default" : "outline"}
              className="rounded-full"
              onClick={() => setDays(p)}
            >
              {p} dagen
            </Button>
          ))}
          <span className="mx-1 w-px self-stretch bg-border" />
          {SITES.map((s) => (
            <Button
              key={s.label}
              size="sm"
              variant={site === s.id ? "default" : "outline"}
              className="rounded-full"
              onClick={() => setSite(s.id)}
            >
              {s.label}
            </Button>
          ))}
        </div>
      </section>

      {error && (
        <div className="space-y-2 rounded-2xl bg-destructive/10 p-3 text-sm">
          <p>
            De cijfers laden niet.{" "}
            {/timeout|canceling statement/i.test(String((error as { message?: string }).message))
              ? "Het tellen duurde te lang. Draai update-125 in Supabase, dan gaat het veel sneller."
              : "Draai update-110 en update-125 in Supabase."}
          </p>
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            Opnieuw proberen
          </Button>
        </div>
      )}
      {isLoading && <p className="text-sm text-muted-foreground">Even laden…</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Tile label="Bezoeken vandaag" value={data.today.visits} />
            <Tile label={`Bezoeken (${days} dagen)`} value={data.total.visits} />
            <Tile label="Pagina's bekeken" value={data.total.views} />
            <Tile
              label="Aanmeldingen wachtlijst"
              value={data.waitlist}
              note={data.total.visits ? `${conversion}% van de bezoeken` : undefined}
            />
          </div>

          <section className="space-y-2 rounded-3xl bg-card p-5 shadow-soft">
            <div className="flex items-baseline justify-between">
              <h3 className="font-semibold">Bezoeken per dag</h3>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {hover != null
                  ? `${shortDay(series[hover]!.day)}: ${series[hover]!.visits} bezoeken · ${series[hover]!.views} pagina's`
                  : `Hoogste dag: ${max === 1 && !series.some((d) => d.visits) ? 0 : max}`}
              </p>
            </div>
            <div
              className="flex h-40 items-end gap-[2px] border-b border-border"
              onMouseLeave={() => setHover(null)}
              role="img"
              aria-label={`Bezoeken per dag over ${days} dagen, in totaal ${data.total.visits}`}
            >
              {series.map((d, i) => (
                <button
                  key={d.day}
                  type="button"
                  className="group flex h-full flex-1 items-end"
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onClick={() => setHover(i)}
                  aria-label={`${shortDay(d.day)}: ${d.visits} bezoeken`}
                >
                  <span
                    className={`w-full rounded-t-[4px] ${hover === i ? "bg-primary" : "bg-primary/70 group-hover:bg-primary"}`}
                    style={{ height: d.visits ? `${Math.max(3, (d.visits / max) * 100)}%` : "0" }}
                  />
                </button>
              ))}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{series[0] && shortDay(series[0].day)}</span>
              <span>vandaag</span>
            </div>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <RankList
              title="Meest bekeken pagina's"
              unit="weergaven"
              rows={data.pages.map((p) => ({
                name: PAGE_LABEL[p.name] ?? p.name,
                visits: p.views ?? p.visits,
              }))}
            />
            <RankList
              title="Waar bezoekers vandaan komen"
              unit="bezoeken"
              rows={data.sources.map((s) => ({
                name: s.name === "direct" ? "Direct of onbekend" : s.name,
                visits: s.visits,
              }))}
            />
            <RankList
              title="Apparaten"
              unit="bezoeken"
              rows={data.devices.map((d) => ({
                name: DEVICE_LABEL[d.name as DeviceKind] ?? d.name,
                visits: d.visits,
              }))}
            />
            <section className="space-y-2 rounded-3xl bg-card p-5 shadow-soft">
              <h3 className="font-semibold">Je eigen bezoeken</h3>
              <p className="text-sm text-muted-foreground">
                Kijk je zelf vaak op de website? Zet tellen uit op dit apparaat, dan kloppen de
                cijfers beter. Doe dit op elke telefoon en computer die je gebruikt.
              </p>
              <Button
                variant={noCount ? "default" : "outline"}
                className="rounded-full"
                onClick={toggleNoCount}
              >
                {noCount ? "✓ Dit apparaat telt niet mee" : "Dit apparaat niet meetellen"}
              </Button>
            </section>
          </div>
          <p className="text-xs text-muted-foreground">
            Tip: deel links met <code>?bron=tiktok</code>, <code>?bron=instagram</code> of{" "}
            <code>?bron=flyer</code> erachter, dan zie je hierboven precies wat werkt.
          </p>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: number; note?: string | undefined }) {
  return (
    <div className="rounded-3xl bg-card p-4 shadow-soft">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold tabular-nums">{value.toLocaleString("nl-NL")}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

function RankList({ title, unit, rows }: { title: string; unit: string; rows: Named[] }) {
  const top = Math.max(1, ...rows.map((r) => r.visits));
  return (
    <section className="space-y-2 rounded-3xl bg-card p-5 shadow-soft">
      <h3 className="font-semibold">{title}</h3>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Nog niets geteld.</p>}
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li key={r.name} className="relative overflow-hidden rounded-xl px-3 py-1.5 text-sm">
            <span
              className="absolute inset-y-0 left-0 rounded-xl bg-primary/15"
              style={{ width: `${(r.visits / top) * 100}%` }}
              aria-hidden
            />
            <span className="relative flex justify-between gap-3">
              <span className="truncate">{r.name}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground" title={unit}>
                {r.visits.toLocaleString("nl-NL")}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
