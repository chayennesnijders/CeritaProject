import { useMemo } from "react";
import { Village3D } from "@/components/Village3D";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  comparison,
  daysSince,
  KIND_LABEL,
  KINDS,
  perFigure,
  total,
  villageFigures,
  type Counts,
} from "@/lib/village";

type VillageData = {
  residents: Counts;
  today: Counts;
  live: Counts;
  first_day: string | null;
  growth: { week: string; n: number }[];
};

const PINK = "#F2A6BF";
const HOT = "#E58AA9";

/** Beheer → Ceritadorp: every account is a little figure; who has the app open stands on the square. */
export function Village() {
  const { data, error } = useQuery({
    queryKey: ["admin-village"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_village" as never);
      if (error) throw error;
      return data as unknown as VillageData;
    },
  });

  const residents = data?.residents ?? {};
  const today = data?.today ?? {};
  const live = data?.live ?? {};
  const n = total(residents);
  const nLive = total(live);
  const nToday = total(today);
  const days = daysSince(data?.first_day ?? null, new Date());
  const { reached, next } = comparison(n);
  const figures = useMemo(() => villageFigures(residents, today, live), [residents, today, live]);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl">🏡 Ceritadorp</h2>
        <p className="text-sm text-muted-foreground">
          Elk poppetje is iemand die voor CeritaProject heeft gekozen. Je dorp ligt in een groot bos
          en bij elke 10 bewoners komt er een nieuwe plek bij: een school, een zwembad, een markt en
          nog veel meer. Swipe om door het bos te lopen. Wie de app nu open heeft, loopt rond met
          een kloppend hartje. Geen namen en geen plekken: alleen aantallen. Beheerders tellen niet
          mee.
        </p>
      </div>
      {error && <p className="text-sm text-destructive">Draai eerst update-114 in Supabase.</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat big={n} label="bewoners" />
        <Stat big={nLive} label="nu in de app" dot />
        <Stat big={nToday} label="nieuw vandaag" />
      </div>

      {n > 0 && (
        <div className="rounded-3xl bg-[#FBE3EC] p-4 text-center text-[#1E1615]">
          {reached ? (
            <p className="text-lg font-semibold">Jouw dorp is al groter dan {reached} 🎉</p>
          ) : (
            <p className="text-lg font-semibold">Ceritadorp is begonnen 🌱</p>
          )}
          {next && (
            <p className="text-sm opacity-75">
              Op weg naar {next.text}: nog {next.n - n} {next.n - n === 1 ? "bewoner" : "bewoners"}.
            </p>
          )}
          {days > 0 && (
            <p className="mt-1 text-sm opacity-75">
              Dag {days} van Ceritadorp. {paceText(n, days)}
            </p>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-3xl ring-1 ring-border">
        <Village3D figures={figures} residents={n} />
      </div>
      {perFigure(n) > 1 && (
        <p className="text-xs text-muted-foreground">
          Het dorp is zo groot dat één poppetje nu voor {perFigure(n)} mensen staat.
        </p>
      )}

      <div className="flex flex-wrap gap-2 text-sm">
        {KINDS.filter((k) => (residents[k] ?? 0) > 0).map((k) => (
          <span key={k} className="rounded-full bg-muted px-3 py-1">
            {KIND_LABEL[k]}: <b>{residents[k]}</b>
            {(live[k] ?? 0) > 0 && <span className="text-muted-foreground"> · {live[k]} live</span>}
          </span>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        🎓 coach · 👓 leraar · iets groter: ouder · 🎉 feestmutsje: vandaag nieuw · 💗 hartje: nu in
        de app
      </p>

      {data?.growth && data.growth.length > 1 && <Growth points={data.growth} />}
    </section>
  );
}

function Stat({ big, label, dot }: { big: number; label: string; dot?: boolean }) {
  return (
    <div className="rounded-3xl bg-card p-4 text-center ring-1 ring-border">
      <p className="flex items-center justify-center gap-2 text-4xl font-bold tabular-nums">
        {dot && (
          <span className="relative flex size-3">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#E58AA9] opacity-75" />
            <span className="relative inline-flex size-3 rounded-full bg-[#E58AA9]" />
          </span>
        )}
        {big}
      </p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

/** The village's growth week by week (totals only). */
function Growth({ points }: { points: { week: string; n: number }[] }) {
  const w = 600;
  const h = 160;
  const pad = { l: 8, r: 8, t: 24, b: 22 };
  const max = Math.max(...points.map((p) => p.n), 1);
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (w - pad.l - pad.r);
  const y = (n: number) => h - pad.b - (n / max) * (h - pad.t - pad.b);
  const line = points.map((p, i) => `${i ? "L" : "M"} ${x(i)} ${y(p.n)}`).join(" ");
  const area = `${line} L ${x(points.length - 1)} ${h - pad.b} L ${x(0)} ${h - pad.b} Z`;
  const label = (d: string) =>
    new Date(`${d}T12:00:00Z`).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return (
    <div className="rounded-3xl bg-card p-4 ring-1 ring-border">
      <h3 className="text-sm font-semibold">Zo groeide Ceritadorp</h3>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="mt-2 w-full"
        role="img"
        aria-label={`Van ${first.n} naar ${last.n} bewoners`}
      >
        <path d={area} fill={PINK} opacity={0.25} />
        <path d={line} fill="none" stroke={HOT} strokeWidth={2} strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={p.week} cx={x(i)} cy={y(p.n)} r={i === points.length - 1 ? 4 : 0} fill={HOT}>
            <title>
              Week van {label(p.week)}: {p.n} bewoners
            </title>
          </circle>
        ))}
        {points.map((p, i) => (
          <rect
            key={`hit-${p.week}`}
            x={x(i) - 6}
            y={pad.t}
            width={12}
            height={h - pad.t - pad.b}
            fill="transparent"
          >
            <title>
              Week van {label(p.week)}: {p.n} bewoners
            </title>
          </rect>
        ))}
        <text
          x={x(points.length - 1)}
          y={y(last.n) - 9}
          textAnchor="end"
          fontSize={13}
          fontWeight={700}
          fill="currentColor"
        >
          {last.n}
        </text>
        <text x={pad.l} y={h - 5} fontSize={11} fill="currentColor" opacity={0.6}>
          {label(first.week)}
        </text>
        <text
          x={w - pad.r}
          y={h - 5}
          fontSize={11}
          textAnchor="end"
          fill="currentColor"
          opacity={0.6}
        >
          nu
        </text>
      </svg>
    </div>
  );
}

/** "Gemiddeld kwam er elke dag 2,5 mensen bij" or "elke 3 dagen iemand". */
function paceText(n: number, days: number): string {
  if (n <= 0 || days <= 0) return "";
  if (n > days)
    return `Gemiddeld kwamen er elke dag ${(n / days).toFixed(1).replace(".", ",")} mensen bij.`;
  const every = Math.round(days / n);
  return every <= 1
    ? "Gemiddeld kwam er elke dag iemand bij."
    : `Gemiddeld kwam er elke ${every} dagen iemand bij.`;
}
