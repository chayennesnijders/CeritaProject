/**
 * The globe in Beheer (update-114). Only a rough spot (rounded to ~10 km) and the province go into
 * the database, taken from Vercel's network headers; never an IP address, street, city or account.
 */
export type GeoSpot = { country: string; region: string | null; lat: number; lng: number };

const PROVINCES: Record<string, string> = {
  DR: "Drenthe",
  FL: "Flevoland",
  FR: "Friesland",
  GE: "Gelderland",
  GR: "Groningen",
  LI: "Limburg",
  NB: "Noord-Brabant",
  NH: "Noord-Holland",
  OV: "Overijssel",
  UT: "Utrecht",
  ZE: "Zeeland",
  ZH: "Zuid-Holland",
};
const COUNTRIES: Record<string, string> = {
  NL: "Nederland",
  BE: "België",
  DE: "Duitsland",
  GB: "Verenigd Koninkrijk",
  FR: "Frankrijk",
  ES: "Spanje",
  SR: "Suriname",
  CW: "Curaçao",
  AW: "Aruba",
  TR: "Turkije",
  MA: "Marokko",
  US: "Verenigde Staten",
};

/** Rounds to one decimal (about 10 km), so a dot never points at a street or a house. */
export const roundCoord = (n: number) => Math.round(n * 10) / 10;

/** The spot from Vercel's headers, or null outside Vercel or when something is missing. */
export function spotFromHeaders(get: (name: string) => string | null | undefined): GeoSpot | null {
  const country = (get("x-vercel-ip-country") ?? "").toUpperCase();
  const lat = Number(get("x-vercel-ip-latitude"));
  const lng = Number(get("x-vercel-ip-longitude"));
  if (!/^[A-Z]{2}$/.test(country) || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  const region = (get("x-vercel-ip-country-region") ?? "").toUpperCase();
  return {
    country,
    region: /^[A-Z0-9]{1,3}$/.test(region) ? region : null,
    lat: roundCoord(lat),
    lng: roundCoord(lng),
  };
}

/** "Noord-Holland" for Dutch spots, otherwise the country ("België"). */
export function placeLabel(country: string, region: string | null | undefined): string {
  if (country === "NL") return (region && PROVINCES[region]) || "Nederland";
  return COUNTRIES[country] ?? country;
}

/** Totals per place, biggest first. */
export function byPlace<T extends { country: string; region: string | null; n: number }>(
  rows: readonly T[],
): { place: string; n: number }[] {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = placeLabel(r.country, r.region);
    m.set(k, (m.get(k) ?? 0) + r.n);
  }
  return [...m]
    .map(([place, n]) => ({ place, n }))
    .sort((a, b) => b.n - a.n || a.place.localeCompare(b.place));
}

/** The globe's rotation that puts a spot in front (cobe's phi and theta). */
export function anglesFor(lat: number, lng: number): [number, number] {
  return [Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2), (lat * Math.PI) / 180];
}

/** Dot size grows slowly with the number of people, so one big city doesn't cover the map. */
export const dotSize = (n: number, live = false) =>
  Math.min(live ? 0.09 : 0.07, (live ? 0.035 : 0.025) + Math.log2(Math.max(1, n)) * 0.01);

/** A random id per app session (no account); kept in sessionStorage by the caller. */
export const LIVE_SESSION_KEY = "cerita-live-session";
/** How often the app says "I'm here" while it is open and visible. */
export const LIVE_PING_MS = 60_000;
