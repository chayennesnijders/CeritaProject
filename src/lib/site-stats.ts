/**
 * Website visitors (update-110): the public pages count themselves without cookies, IP addresses or
 * accounts. These pure helpers decide what is counted and how it is shown in Beheer → Website.
 */

export const NO_COUNT_KEY = "cerita-niet-tellen";
export const VISIT_KEY = "cerita-bezoek";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp/i;

/** Robots, link previews and automated browsers are not visitors. */
export function isBot(userAgent: string, webdriver = false): boolean {
  return webdriver || BOT.test(userAgent);
}

/** Where a visit came from: ?bron=, then utm_source, then the other website's name, else direct. */
export function visitSource(search: string, referrer: string, ownHost: string): string {
  const q = new URLSearchParams(search);
  const tagged = (q.get("bron") || q.get("utm_source") || "").trim().toLowerCase();
  if (tagged) return tagged.slice(0, 40);
  if (!referrer) return "direct";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "").replace(/^m\./, "");
    const own = ownHost.replace(/^www\./, "");
    if (!host || host === own || host.endsWith(".ceritaproject.nl") || host === "ceritaproject.nl")
      return "direct";
    if (/(^|\.)google\./.test(host)) return "google";
    if (/(^|\.)(instagram|l\.instagram)\.com$/.test(host)) return "instagram";
    if (/(^|\.)tiktok\.com$/.test(host)) return "tiktok";
    if (/(^|\.)(facebook|fb)\.com$|^l\.facebook\.com$/.test(host)) return "facebook";
    if (/(^|\.)linkedin\.com$|^lnkd\.in$/.test(host)) return "linkedin";
    if (/(^|\.)bing\.com$/.test(host)) return "bing";
    return host.slice(0, 40);
  } catch {
    return "direct";
  }
}

/** Only the path, never a query string or anything typed in it. */
export function cleanPath(pathname: string): string {
  const p = pathname.split(/[?#]/)[0] || "/";
  const trimmed = p.length > 1 ? p.replace(/\/+$/, "") : p;
  return trimmed.slice(0, 80) || "/";
}

export type DayCount = { day: string; visits: number; views: number };

/** Every day of the period, also days without visitors, so the chart has no gaps. */
export function fillDays(rows: readonly DayCount[], days: number, today: string): DayCount[] {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const end = Date.parse(`${today}T12:00:00Z`);
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(end - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return byDay.get(day) ?? { day, visits: 0, views: 0 };
  });
}

/** Friendly names for page paths in Beheer. */
export const PAGE_LABEL: Record<string, string> = {
  "/": "Startpagina",
  "/voor-jongeren": "Voor jongeren",
  "/voor-ouders": "Voor ouders",
  "/voor-organisaties": "Voor organisaties",
  "/over-ons": "Over ons",
  "/in-de-media": "In de media",
  "/intake": "Intake scholen",
  "/klantenzoeker": "Klantenzoeker worden",
  "/wachtlijst": "Wachtlijst",
  "/ceritastudio": "CeritaStudio",
  "/studio-aanmelden": "CeritaStudio aanmelden",
  "/auth": "Inloggen",
};
