import { useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  comparison,
  daysSince,
  figureList,
  houseCount,
  KIND_LABEL,
  KINDS,
  perFigure,
  rand,
  total,
  type Counts,
  type Kind,
} from "@/lib/village";

type VillageData = {
  residents: Counts;
  today: Counts;
  live: Counts;
  first_day: string | null;
  growth: { week: string; n: number }[];
};

const INK = "#1E1615";
const CARD = "#FDF8F2";
const PINK = "#F2A6BF";
const HOT = "#E58AA9";
const W = 1200;
const H = 760;
/** The top of the sky that is cut off, so the village gets the room. */
const SKY_CROP = 120;
const MEADOW_TOP = 330;
const PLAZA = { cx: 600, cy: 540, rx: 190, ry: 95 };
const HOUSE_COLORS = ["#F6D6C8", "#F2E3C6", "#E9D9EE", "#D9E8E1", "#F7DCE5", "#E3E3F3"];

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

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl">🏡 Ceritadorp</h2>
        <p className="text-sm text-muted-foreground">
          Elk poppetje is iemand die voor CeritaProject heeft gekozen. Wie de app nu open heeft,
          staat op het dorpsplein met een kloppend hartje. Geen namen en geen plekken: alleen
          aantallen. Beheerders tellen niet mee.
        </p>
      </div>
      {error && <p className="text-sm text-destructive">Draai eerst update-114 in Supabase.</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat big={n} label="bewoners" />
        <Stat big={nLive} label="nu op het plein" dot />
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
              Dag {days} van Ceritadorp. Gemiddeld kwam er elke{" "}
              {days >= n ? `${Math.round(days / Math.max(n, 1))} dagen` : "dag"}{" "}
              {days >= n ? "iemand" : `${(n / days).toFixed(1).replace(".", ",")} mensen`} bij.
            </p>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-3xl ring-1 ring-border">
        <Scene residents={residents} today={today} live={live} />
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
        🎓 coach · 👓 leraar · iets groter: ouder · 🎉 feestmutsje: vandaag nieuw · 💗 op het plein:
        nu in de app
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

/** Where the residents stand: a loose grid on the meadow, around the square. */
function meadowSpots(count: number) {
  const area = W * (H - MEADOW_TOP - 20) - Math.PI * (PLAZA.rx + 30) * (PLAZA.ry + 30);
  const cell = Math.max(9, Math.min(64, Math.sqrt(area / Math.max(count, 1)) * 0.92));
  const spots: { x: number; y: number }[] = [];
  for (let y = MEADOW_TOP + cell * 0.9; y < H - 6 && spots.length < count + 400; y += cell * 0.8) {
    const row = Math.round(y / cell);
    for (let x = cell / 2 + (row % 2 ? cell / 2 : 0); x < W - cell / 3; x += cell) {
      const inPlaza =
        ((x - PLAZA.cx) / (PLAZA.rx + cell * 0.6)) ** 2 +
          ((y - PLAZA.cy) / (PLAZA.ry + cell * 0.9)) ** 2 <
        1;
      if (!inPlaza) spots.push({ x, y });
    }
  }
  // Fill from the square outwards, so a small village gathers around the middle.
  spots.sort(
    (a, b) =>
      Math.hypot(a.x - PLAZA.cx, (a.y - PLAZA.cy) * 1.8) -
      Math.hypot(b.x - PLAZA.cx, (b.y - PLAZA.cy) * 1.8),
  );
  return { spots: spots.slice(0, count), size: cell * 1.05 };
}

function Scene({ residents, today, live }: { residents: Counts; today: Counts; live: Counts }) {
  // People who are live leave their spot on the meadow and walk on the square.
  const atHome = useMemo(() => {
    const c: Counts = {};
    for (const k of KINDS) c[k] = Math.max(0, (residents[k] ?? 0) - (live[k] ?? 0));
    return c;
  }, [residents, live]);
  const per = perFigure(total(residents));
  const home = useMemo(() => figureList(atHome, today), [atHome, today]);
  const walkers = useMemo(() => {
    const out: Kind[] = [];
    for (const k of KINDS)
      for (let i = 0; i < Math.min(60, Math.ceil((live[k] ?? 0) / per)); i++) out.push(k);
    return out.slice(0, 60);
  }, [live, per]);
  const { spots, size } = useMemo(() => meadowSpots(home.length), [home.length]);
  const placed = home
    .map((f, i) => ({ ...f, ...(spots[i] ?? { x: -100, y: -100 }), i }))
    .sort((a, b) => a.y - b.y);
  const houses = houseCount(total(residents));

  return (
    <svg
      viewBox={`0 ${SKY_CROP} ${W} ${H - SKY_CROP}`}
      className="block w-full"
      role="img"
      aria-label={`Ceritadorp met ${total(residents)} bewoners, van wie ${total(live)} nu op het plein`}
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBE3EC" />
          <stop offset="1" stopColor="#F7EDE1" />
        </linearGradient>
        <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#DDEBCF" />
          <stop offset="1" stopColor="#CFE3BE" />
        </linearGradient>
        <filter id="vglow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <rect width={W} height={H} fill="url(#sky)" />
      <circle cx={1060} cy={175} r={40} fill="#FFE6A8" opacity={0.9} />
      <Clouds />
      <path
        d={`M0 ${MEADOW_TOP - 40} Q 300 ${MEADOW_TOP - 90} 600 ${MEADOW_TOP - 50} T 1200 ${MEADOW_TOP - 60} V ${H} H 0 Z`}
        fill="#E6F0D8"
      />
      <rect y={MEADOW_TOP - 10} width={W} height={H - MEADOW_TOP + 10} fill="url(#grass)" />
      <Houses count={houses} />
      {/* The square with a heart fountain. */}
      <ellipse {...PLAZA} fill="#F1E2CF" stroke="#E2CDB4" strokeWidth={4} />
      <ellipse
        cx={PLAZA.cx}
        cy={PLAZA.cy - 4}
        rx={46}
        ry={20}
        fill="#CFE3F2"
        stroke={INK}
        strokeWidth={3}
      />
      <path
        d={heartPath(20)}
        transform={`translate(${PLAZA.cx} ${PLAZA.cy - 34})`}
        fill={PINK}
        stroke={INK}
        strokeWidth={3}
      />
      {placed.map((f) => (
        <g key={f.i} transform={`translate(${f.x + (rand(f.i) - 0.5) * size * 0.25} ${f.y})`}>
          <Figure kind={f.kind} isNew={f.isNew} size={size * (f.kind === "ouder" ? 1.15 : 1)} />
        </g>
      ))}
      <Walkers kinds={walkers} />
    </svg>
  );
}

const heartPath = (s: number) =>
  `M0 ${0.35 * s} C ${-1.1 * s} ${-0.35 * s} ${-0.45 * s} ${-1.05 * s} 0 ${-0.45 * s} C ${0.45 * s} ${-1.05 * s} ${1.1 * s} ${-0.35 * s} 0 ${0.35 * s} Z`;

function Clouds() {
  return (
    <g fill="#FFFFFF" opacity={0.8}>
      {[
        [180, 170, 0.9],
        [520, 150, 0.7],
        [820, 190, 0.9],
      ].map(([x, y, s]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <ellipse cx={0} cy={0} rx={50} ry={20} />
          <ellipse cx={-28} cy={6} rx={30} ry={16} />
          <ellipse cx={30} cy={4} rx={34} ry={18} />
        </g>
      ))}
    </g>
  );
}

/** Houses along the back; more come as the village grows. */
function Houses({ count }: { count: number }) {
  const rows = count > 20 ? 2 : 1;
  const perRow = Math.ceil(count / rows);
  const items = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const s = (rows === 2 ? (row === 0 ? 0.62 : 0.8) : 0.9) * (0.85 + rand(i, 3) * 0.3);
    const x = ((col + 0.5) / perRow) * W + (rand(i, 4) - 0.5) * 20;
    const y = MEADOW_TOP - (rows === 2 && row === 0 ? 46 : 0) - 8;
    items.push({
      i,
      x,
      y,
      s,
      color: HOUSE_COLORS[i % HOUSE_COLORS.length]!,
      tree: rand(i, 5) > 0.55,
    });
  }
  return (
    <g>
      {items.map((h) => (
        <g key={h.i} transform={`translate(${h.x} ${h.y}) scale(${h.s})`}>
          {h.tree && (
            <g transform="translate(46 0)">
              <rect x={-4} y={-30} width={8} height={30} fill="#B89A7E" />
              <circle cx={0} cy={-42} r={20} fill="#BFD9A8" stroke={INK} strokeWidth={3} />
            </g>
          )}
          <rect
            x={-28}
            y={-48}
            width={56}
            height={48}
            rx={6}
            fill={h.color}
            stroke={INK}
            strokeWidth={3}
          />
          <path
            d="M -36 -44 L 0 -76 L 36 -44 Z"
            fill={HOT}
            stroke={INK}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <rect
            x={-8}
            y={-24}
            width={16}
            height={24}
            rx={6}
            fill={CARD}
            stroke={INK}
            strokeWidth={3}
          />
          <rect
            x={-22}
            y={-38}
            width={10}
            height={10}
            rx={2}
            fill="#FFE6A8"
            stroke={INK}
            strokeWidth={2}
          />
          <rect
            x={12}
            y={-38}
            width={10}
            height={10}
            rx={2}
            fill="#FFE6A8"
            stroke={INK}
            strokeWidth={2}
          />
        </g>
      ))}
    </g>
  );
}

/**
 * One resident in the style of the CeritaProject figures: a soft round body with a heart.
 * At home they doze (eyes closed, soft heart); on the square WalkerFigure is awake.
 */
function Figure({ kind, isNew, size }: { kind: Kind; isNew?: boolean; size: number }) {
  const s = size / 100; // drawn 100 units tall, feet at 0
  return (
    <g transform={`scale(${s})`}>
      <path d="M -6 -36 L -9 0" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      <path d="M 6 -36 L 9 0" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      <rect
        x={-18}
        y={-80}
        width={36}
        height={50}
        rx={18}
        fill={kind === "overig" ? "#EFE7DD" : CARD}
        stroke={INK}
        strokeWidth={4}
      />
      <path
        d={heartPath(8)}
        transform="translate(2 -58)"
        fill={PINK}
        opacity={0.65}
        stroke={INK}
        strokeWidth={2}
      />
      <circle cx={0} cy={-98} r={19} fill={CARD} stroke={INK} strokeWidth={4} />
      <path
        d="M -5 -100 q 3 2.5 6 0 M 5 -100 q 3 2.5 6 0"
        stroke={INK}
        strokeWidth={2.2}
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M 0 -92 Q 3 -90 6 -92"
        stroke={INK}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
      />
      {kind === "coach" && (
        <g transform="translate(0 -116)">
          <path d="M -20 0 L 0 -8 L 20 0 L 0 8 Z" fill={INK} />
          <rect x={-9} y={0} width={18} height={6} fill={INK} />
          <path d="M 16 1 L 18 12" stroke="#FFE6A8" strokeWidth={2.5} />
        </g>
      )}
      {kind === "leraar" && (
        <g stroke={INK} strokeWidth={2} fill="none">
          <circle cx={-3} cy={-101} r={5.5} />
          <circle cx={10} cy={-101} r={5.5} />
          <path d="M 2.5 -101 h 2" />
        </g>
      )}
      {isNew && (
        <g transform="translate(0 -114)">
          <path
            d="M -11 2 L 1 -22 L 12 2 Z"
            fill={PINK}
            stroke={INK}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <circle cx={1} cy={-23} r={4} fill="#FFE6A8" stroke={INK} strokeWidth={2} />
        </g>
      )}
    </g>
  );
}

/** Live residents walking around the square, with a beating, glowing heart and now and then a hello. */
function Walkers({ kinds }: { kinds: Kind[] }) {
  const refs = useRef<(SVGGElement | null)[]>([]);
  const hearts = useRef<(SVGGElement | null)[]>([]);
  const size = kinds.length > 30 ? 38 : 48;

  useEffect(() => {
    let frame = 0;
    const tick = (now: number) => {
      const t = now / 1000;
      kinds.forEach((_, i) => {
        const g = refs.current[i];
        if (!g) return;
        const speed = 0.12 + rand(i, 1) * 0.12;
        const r = 0.55 + rand(i, 2) * 0.4;
        const a = rand(i, 6) * Math.PI * 2 + t * speed * (i % 2 ? 1 : -1);
        const wobble = Math.sin(t * 0.7 + i) * 0.12;
        const x = PLAZA.cx + Math.cos(a) * PLAZA.rx * 0.82 * (r + wobble);
        const y = PLAZA.cy + 22 + Math.sin(a) * PLAZA.ry * 0.62 * (r + wobble);
        const dir = -Math.sin(a) * (i % 2 ? 1 : -1) >= 0 ? 1 : -1;
        const bob = -Math.abs(Math.sin(t * 6 + i)) * 3;
        g.setAttribute("transform", `translate(${x} ${y + bob})`);
        g.firstElementChild?.setAttribute("transform", `scale(${dir} 1)`);
        // Every few seconds one of them says hello.
        const step = t * 9 + i;
        const leg = Math.sin(Math.sin(step) * 0.5) * 34;
        const legs = g.querySelectorAll("[data-leg]");
        legs[0]?.setAttribute("d", `M -6 -36 L ${-6 + leg} 0`);
        legs[1]?.setAttribute("d", `M 6 -36 L ${6 - leg} 0`);
        const beat = Math.max(0, Math.sin(t * 7 + i)) ** 4;
        g.querySelectorAll("[data-heart]").forEach((h) =>
          h.setAttribute("transform", `translate(2 -58) scale(${1 + beat * 0.22})`),
        );
        const hello = hearts.current[i];
        if (hello) hello.setAttribute("opacity", Math.sin(t * 0.5 + i * 1.7) > 0.93 ? "1" : "0");
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [kinds]);

  return (
    <g>
      {kinds.map((k, i) => (
        <g
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <g>
            <WalkerFigure kind={k} size={size} />
          </g>
          <g
            ref={(el) => {
              hearts.current[i] = el;
            }}
            opacity={0}
          >
            <rect
              x={-2}
              y={-size * 1.55}
              width={40}
              height={20}
              rx={10}
              fill={CARD}
              stroke={INK}
              strokeWidth={2}
            />
            <text
              x={18}
              y={-size * 1.55 + 14}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill={INK}
            >
              hoi!
            </text>
          </g>
        </g>
      ))}
    </g>
  );
}

/** A figure on the square; Walkers moves its legs and heart (data-leg, data-heart). */
function WalkerFigure({ kind, size }: { kind: Kind; size: number }) {
  const s = size / 100;
  return (
    <g transform={`scale(${s})`}>
      <path data-leg d="M -6 -36 L -6 0" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      <path data-leg d="M 6 -36 L 6 0" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      <rect
        x={-18}
        y={-80}
        width={36}
        height={50}
        rx={18}
        fill={kind === "overig" ? "#EFE7DD" : CARD}
        stroke={INK}
        strokeWidth={4}
      />
      <path
        data-heart
        d={heartPath(20)}
        transform="translate(2 -58)"
        fill={PINK}
        opacity={0.7}
        filter="url(#vglow)"
      />
      <path
        data-heart
        d={heartPath(11)}
        transform="translate(2 -58)"
        fill={HOT}
        stroke={INK}
        strokeWidth={2}
      />
      <circle cx={0} cy={-98} r={19} fill={CARD} stroke={INK} strokeWidth={4} />
      <circle cx={-2} cy={-101} r={2.6} fill={INK} />
      <circle cx={8} cy={-101} r={2.6} fill={INK} />
      <path
        d="M -3 -92 Q 3 -85 10 -92"
        stroke={INK}
        strokeWidth={2.5}
        fill="none"
        strokeLinecap="round"
      />
      {kind === "coach" && (
        <g transform="translate(0 -116)">
          <path d="M -20 0 L 0 -8 L 20 0 L 0 8 Z" fill={INK} />
          <rect x={-9} y={0} width={18} height={6} fill={INK} />
        </g>
      )}
      {kind === "leraar" && (
        <g stroke={INK} strokeWidth={2} fill="none">
          <circle cx={-3} cy={-101} r={5.5} />
          <circle cx={10} cy={-101} r={5.5} />
        </g>
      )}
    </g>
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
