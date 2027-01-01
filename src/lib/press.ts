/**
 * /in-de-media: articles about CeritaProject. Add the newest one to PRESS; the page sorts by date.
 * Only a short summary in our own words and a link: the article itself belongs to the medium.
 */

export type PressItem = {
  outlet: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  url: string;
  summary: string;
  quote?: string;
};

export const PRESS: readonly PressItem[] = [
  {
    outlet: "Feelgood Radio",
    title: "Oud-Rijswijkse Chayenne bouwt app voor jongeren die zich alleen voelen",
    date: "2026-12-31",
    url: "https://nieuws.feelgoodradio.nl/oud-rijswijkse-chayenne-bouwt-app-voor-jongeren-die-zich-alleen-voelen/",
    summary:
      "Over CeritaProject als plek voor jongeren die zich alleen, onbegrepen of niet gehoord voelen, en waarom Chayenne de app is gaan bouwen. Het nieuws kwam ook op tv, op het scherm van Feelgood Radio.",
  },
  {
    outlet: "Rodi Rijswijk",
    title: "Chayenne bouwt veilige ontmoetingsplek voor jongeren",
    date: "2026-12-30",
    url: "https://www.rodi.nl/rijswijk/nieuws/125451/chayenne-bouwt-veilige-ontmoetingsplek-voor-jongeren",
    summary:
      "Over hoe CeritaProject begon met een oproep op TikTok en een WhatsAppgroep, waarom het een eigen app werd en de droom van ontmoetingsplekken in buurthuizen.",
    quote:
      "Daarom wilde ik iets creëren wat ik zelf niet heb gekregen: een veilige ruimte waar je jezelf kunt zijn.",
  },
];

/** Newest first. */
export const pressNewestFirst = (items: readonly PressItem[] = PRESS) =>
  [...items].sort((a, b) => b.date.localeCompare(a.date));

/** 30-12-2026 → "30 december 2026". */
export function pressDate(iso: string) {
  const [y = 0, m = 1, d = 1] = iso.split("-").map(Number);
  const months = [
    "januari",
    "februari",
    "maart",
    "april",
    "mei",
    "juni",
    "juli",
    "augustus",
    "september",
    "oktober",
    "november",
    "december",
  ];
  return `${d} ${months[m - 1]} ${y}`;
}
