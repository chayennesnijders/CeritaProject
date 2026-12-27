/**
 * Ceritadorp in Beheer (update-114): every account is a little figure in a village; figures of
 * people who have the app open come to the square. No location and no names: only totals per kind.
 */
export const KINDS = ["jongere", "ouder", "coach", "leraar", "overig"] as const;
export type Kind = (typeof KINDS)[number];
export type Counts = Partial<Record<Kind, number>>;

export const KIND_LABEL: Record<Kind, string> = {
  jongere: "Jongeren",
  ouder: "Ouders",
  coach: "Coaches",
  leraar: "Leraren",
  overig: "Overig",
};

/** A random id per app session (never the account); kept in sessionStorage by the app. */
export const LIVE_SESSION_KEY = "cerita-live-session";
/** How often the app says "I'm here" while it is open and visible. */
export const LIVE_PING_MS = 60_000;
/** Above this many residents one figure stands for several people, so the page stays quick. */
export const MAX_FIGURES = 250;

export const total = (c: Counts | undefined) => KINDS.reduce((t, k) => t + (c?.[k] ?? 0), 0);

/** How many people one figure stands for. */
export const perFigure = (residents: number) => Math.max(1, Math.ceil(residents / MAX_FIGURES));

/** The figures to draw, in a fixed order per kind (so nobody jumps around between refreshes). */
export function figureList(
  residents: Counts,
  today: Counts,
  per = perFigure(total(residents)),
): { kind: Kind; isNew: boolean }[] {
  const out: { kind: Kind; isNew: boolean }[] = [];
  for (const k of KINDS) {
    const n = Math.ceil((residents[k] ?? 0) / per);
    const fresh = Math.min(n, Math.ceil((today[k] ?? 0) / per));
    for (let i = 0; i < n; i++) out.push({ kind: k, isNew: i >= n - fresh });
  }
  return out;
}

/**
 * Everyone in the village: residents at home (today's new ones marked) and the live ones, who
 * leave home for the square. One figure per person until the village gets very big.
 */
export function villageFigures(
  residents: Counts,
  today: Counts,
  live: Counts,
): { kind: Kind; isNew: boolean; live: boolean }[] {
  const per = perFigure(total(residents));
  const home: Counts = {};
  for (const k of KINDS) home[k] = Math.max(0, (residents[k] ?? 0) - (live[k] ?? 0));
  const out = figureList(home, today, per).map((f) => ({ ...f, live: false }));
  for (const k of KINDS) {
    const n = Math.min(
      Math.ceil((live[k] ?? 0) / per),
      Math.ceil((residents[k] ?? live[k] ?? 0) / per),
    );
    for (let i = 0; i < n; i++) out.push({ kind: k, isNew: false, live: true });
  }
  return out;
}

/** Houses grow with the village: one house per 4 residents, at least 3 and at most 40. */
export const houseCount = (residents: number) =>
  Math.max(3, Math.min(40, Math.ceil(residents / 4)));

/** Real-life comparisons, so a number feels like people. */
const COMPARISONS: { n: number; text: string }[] = [
  { n: 10, text: "een gezellige verjaardag" },
  { n: 28, text: "een volle schoolklas" },
  { n: 50, text: "een schoolbus vol" },
  { n: 100, text: "een uitverkochte collegezaal" },
  { n: 250, text: "een vol vliegtuig" },
  { n: 500, text: "een hele basisschool" },
  { n: 1000, text: "een grote middelbare school" },
  { n: 2500, text: "een volle concertzaal" },
  { n: 5000, text: "een klein Nederlands dorp" },
  { n: 15000, text: "een volle Ziggo Dome" },
  { n: 55000, text: "een uitverkochte Johan Cruijff ArenA" },
];

/** What the village is already bigger than, and the next thing it grows towards. */
export function comparison(n: number): {
  reached: string | null;
  next: { text: string; n: number } | null;
} {
  const reached = [...COMPARISONS].reverse().find((c) => n >= c.n) ?? null;
  const next = COMPARISONS.find((c) => n < c.n) ?? null;
  return { reached: reached?.text ?? null, next };
}

/** Whole days since the first resident (1 on the first day). */
export function daysSince(firstDay: string | null, today: Date): number {
  if (!firstDay) return 0;
  const start = Date.parse(`${firstDay}T00:00:00Z`);
  const now = Date.parse(
    `${today.toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" })}T00:00:00Z`,
  );
  return Math.max(1, Math.round((now - start) / 86_400_000) + 1);
}

/** A small deterministic random number per figure (stable layout without storing anything). */
export function rand(i: number, salt = 0): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Every 10 residents a new part of the forest opens up. */
export const RESIDENTS_PER_ZONE = 10;
export const ZONES = [
  { id: "plein", name: "Het plein", emoji: "⛲" },
  { id: "woonwijk", name: "De woonwijk", emoji: "🏡" },
  { id: "school", name: "De school", emoji: "🏫" },
  { id: "speeltuin", name: "De speeltuin", emoji: "🛝" },
  { id: "zwembad", name: "Het zwembad", emoji: "🏊" },
  { id: "markt", name: "De markt", emoji: "🍎" },
  { id: "sportveld", name: "Het sportveld", emoji: "⚽" },
  { id: "meer", name: "Het meertje", emoji: "🦆" },
  { id: "bieb", name: "De bibliotheek", emoji: "📚" },
  { id: "terras", name: "Het ijsterras", emoji: "🍦" },
  { id: "muziek", name: "De muziektent", emoji: "🎵" },
  { id: "moestuin", name: "De moestuin", emoji: "🥕" },
  { id: "kampvuur", name: "Het kampvuur", emoji: "🔥" },
] as const;
export type ZoneId = (typeof ZONES)[number]["id"];

/** The zone at place i; after the list runs out new neighbourhoods keep coming. */
export function zoneAt(i: number): { id: ZoneId; name: string; emoji: string } {
  if (i < ZONES.length) return ZONES[i]!;
  const extra = ["woonwijk", "speeltuin", "terras", "markt", "meer"] as const;
  const id = extra[(i - ZONES.length) % extra.length]!;
  const base = ZONES.find((z) => z.id === id)!;
  return {
    id,
    name: `${base.name} ${Math.floor((i - ZONES.length) / extra.length) + 2}`,
    emoji: base.emoji,
  };
}

/** How many zones are open (at least the square) and how many residents until the next one. */
export function zonePlan(residents: number): {
  open: number;
  next: { name: string; emoji: string; remaining: number };
} {
  const n = Math.max(0, Math.floor(residents));
  const open = 1 + Math.floor(n / RESIDENTS_PER_ZONE);
  const z = zoneAt(open);
  return {
    open,
    next: {
      name: z.name,
      emoji: z.emoji,
      remaining: RESIDENTS_PER_ZONE - (n % RESIDENTS_PER_ZONE),
    },
  };
}

/** Where zone i lies in the forest: a winding trail, four zones per row. */
export const ZONE_GAP = 16;
export function zonePos(i: number): { x: number; z: number } {
  const row = Math.floor(i / 4);
  const col = i % 4;
  const c = row % 2 ? 3 - col : col;
  return { x: c * ZONE_GAP, z: 0 - row * ZONE_GAP };
}
