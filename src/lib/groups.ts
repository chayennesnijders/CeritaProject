export type GroupBand = "junior" | "senior" | "adult";

type BandOpts = {
  ageGroup?: GroupBand | null | undefined;
  isAdmin?: boolean | undefined;
  showAll?: boolean | undefined;
  /** A coach an admin put in every group (coaches.in_all_groups, update-126). */
  allBands?: boolean | undefined;
};

/**
 * Een lid ziet alleen de groepen van zijn of haar eigen leeftijdsgroep.
 * Beheerders mogen alle groepen zien, maar pas als ze dat zelf expliciet kiezen.
 */
export function visibleGroups<T extends { age_group: string }>(
  groups: T[],
  opts: BandOpts = {},
): T[] {
  if (opts.isAdmin && opts.showAll) return groups;
  if (opts.allBands) return groups;
  if (!opts.ageGroup) return [];
  return groups.filter((g) => g.age_group === opts.ageGroup);
}

/** Groepen die buiten de eigen leeftijdsgroep vallen (voor de beheer-knop). */
export function otherBandGroups<T extends { age_group: string }>(
  groups: T[],
  opts: { ageGroup?: GroupBand | null | undefined } = {},
): T[] {
  if (!opts.ageGroup) return groups;
  return groups.filter((g) => g.age_group !== opts.ageGroup);
}

export const BAND_ORDER: GroupBand[] = ["junior", "senior", "adult"];

/** Groepeert groepen op leeftijdsgroep in vaste volgorde; lege groepen vallen weg. */
export function groupsByBand<T extends { age_group: string }>(groups: T[]) {
  return BAND_ORDER.map((band) => ({
    band,
    groups: groups.filter((g) => g.age_group === band),
  })).filter((x) => x.groups.length > 0);
}

export type Mentionable = { user_id: string; display_name: string; username?: string | null };

/** Vindt @vermeldingen in een bericht en koppelt ze aan groepsleden (op gebruikersnaam of naam). */
/** At most this many people get a notification per message, so tagging the whole group isn't spam. */
export const MAX_MENTION_PUSHES = 3;
/** Who gets a notification for a message's @mentions: not the writer, and only the first few. */
export function mentionPushTargets(mentions: string[] | null | undefined, authorId: string) {
  return (mentions ?? []).filter((u) => u !== authorId).slice(0, MAX_MENTION_PUSHES);
}

/**
 * Who gets a push for an ordinary group message: only members who switched on 'Meldingen voor alle
 * berichten' themselves (group_prefs.notify_all, update-104), never the writer, nobody who muted the
 * group and nobody who already gets a reply or @mention push for this message.
 */
export function followPushTargets(
  prefs: { user_id: string; notify_all: boolean; muted: boolean }[],
  members: string[],
  authorId: string,
  alreadyPushed: string[],
) {
  const inGroup = new Set(members);
  const skip = new Set([authorId, ...alreadyPushed]);
  return prefs
    .filter((p) => p.notify_all && !p.muted && inGroup.has(p.user_id) && !skip.has(p.user_id))
    .map((p) => p.user_id);
}

export function parseMentions(body: string, members: Mentionable[]): string[] {
  const found = new Set<string>();
  for (const m of body.matchAll(/@([A-Za-z0-9_.-]+)/g)) {
    const token = m[1]!.toLowerCase();
    const hit = members.find(
      (mem) =>
        mem.username?.toLowerCase() === token ||
        mem.display_name.toLowerCase().replace(/\s+/g, "") === token,
    );
    if (hit) found.add(hit.user_id);
  }
  return [...found];
}

/** Splitst een bericht in stukjes tekst en @vermeldingen, zodat de app ze kan inkleuren. */
export function splitMentions(body: string): { text: string; mention: boolean }[] {
  const parts: { text: string; mention: boolean }[] = [];
  let last = 0;
  for (const m of body.matchAll(/@([A-Za-z0-9_.-]+)/g)) {
    const i = m.index;
    if (i > last) parts.push({ text: body.slice(last, i), mention: false });
    parts.push({ text: m[0], mention: true });
    last = i + m[0].length;
  }
  if (last < body.length) parts.push({ text: body.slice(last), mention: false });
  return parts;
}

/** Emojis a member can pick for a group they make. */
export const GROUP_EMOJIS = [
  "💬",
  "🎮",
  "🎨",
  "🎵",
  "📚",
  "⚽",
  "🐶",
  "🌱",
  "🍕",
  "🎬",
  "✨",
  "💜",
] as const;
/** The same limits as the create_group function in the database. */
export const MAX_OWN_GROUPS = 3;

/** What is wrong with a new group's name or description, or null when it is fine. */
export function groupFormError(name: string, description: string) {
  const n = name.trim();
  if (n.length < 3) return "Kies een naam van minstens 3 tekens.";
  if (n.length > 40) return "De naam mag maximaal 40 tekens zijn.";
  if (description.trim().length > 140) return "De omschrijving mag maximaal 140 tekens zijn.";
  if (isMeetupGroup(n, description)) return GROUP_MEET_MESSAGE;
  return null;
}

/** Community list filters (Tessa's idea): all groups, only those with unread messages, or the member's own. */
export type GroupFilter = "alle" | "ongelezen" | "mijn";
export const GROUP_FILTERS: { id: GroupFilter; label: string }[] = [
  { id: "alle", label: "Alle" },
  { id: "ongelezen", label: "Ongelezen" },
  { id: "mijn", label: "Mijn groepen" },
];
export const GROUP_FILTER_KEY = "cerita-groepen-filter";
export const isGroupFilter = (v: unknown): v is GroupFilter =>
  GROUP_FILTERS.some((f) => f.id === v);

/**
 * Filters and searches the list. Search looks at name and description, ignoring case and accents.
 * "Ongelezen" puts the groups with the most unread messages first; otherwise the order stays.
 */
export function filterGroupList<
  T extends { id: string; name: string; description?: string | null },
>(
  groups: T[],
  opts: { filter: GroupFilter; query: string; unread: Record<string, number>; mine: Set<string> },
): T[] {
  const plain = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const q = plain(opts.query.trim());
  let out = groups.filter((g) => !q || plain(`${g.name} ${g.description ?? ""}`).includes(q));
  if (opts.filter === "mijn") out = out.filter((g) => opts.mine.has(g.id));
  if (opts.filter === "ongelezen")
    out = out
      .filter((g) => (opts.unread[g.id] ?? 0) > 0)
      .sort((a, b) => (opts.unread[b.id] ?? 0) - (opts.unread[a.id] ?? 0));
  return out;
}

/**
 * Groups members made disappear after a week without any message (update-139, sweep_quiet_groups,
 * run every 15 minutes). The groups the team made always stay.
 */
export const QUIET_GROUP_DAYS = 7;

/** Whether a member's group has been quiet long enough to go (mirrors sweep_quiet_groups). */
export function isQuietGroup(
  g: { created_at: string; last_post_at: string | null; byTeam: boolean },
  now: number,
): boolean {
  if (g.byTeam) return false;
  const last = Math.max(Date.parse(g.created_at), g.last_post_at ? Date.parse(g.last_post_at) : 0);
  return now - last > QUIET_GROUP_DAYS * 86_400_000;
}

/**
 * Member groups are never for meeting up in real life or for one town or region (update-140):
 * strangers from the app would meet outside the team's sight. Meeting up only goes through
 * CeritaProject's own activities. guard_group_name in the database uses the same words.
 */
export const GROUP_MEET_WORDS = [
  "meet up",
  "meeten",
  "afspreken",
  "afspreek",
  "afspraak",
  "afspraakje",
  "ontmoeten",
  "ontmoeting",
  "ontmoetingen",
  "irl",
  "in het echt",
  "in real life",
  "samenkomen",
  "daten",
  "dates",
];
export const GROUP_PLACE_WORDS = [
  "amsterdam",
  "rotterdam",
  "den haag",
  "gravenhage",
  "utrecht",
  "eindhoven",
  "groningen",
  "tilburg",
  "almere",
  "breda",
  "nijmegen",
  "apeldoorn",
  "haarlem",
  "arnhem",
  "enschede",
  "amersfoort",
  "zaanstad",
  "zaandam",
  "haarlemmermeer",
  "hoofddorp",
  "den bosch",
  "hertogenbosch",
  "zwolle",
  "zoetermeer",
  "leiden",
  "maastricht",
  "dordrecht",
  "ede",
  "alphen",
  "leeuwarden",
  "alkmaar",
  "emmen",
  "delft",
  "venlo",
  "deventer",
  "sittard",
  "helmond",
  "oss",
  "amstelveen",
  "hilversum",
  "heerlen",
  "spijkenisse",
  "hengelo",
  "purmerend",
  "schiedam",
  "lelystad",
  "roosendaal",
  "leidschendam",
  "gouda",
  "vlaardingen",
  "hoorn",
  "almelo",
  "assen",
  "velsen",
  "ijmuiden",
  "capelle",
  "veenendaal",
  "katwijk",
  "zeist",
  "nieuwegein",
  "rijswijk",
  "westland",
  "den helder",
  "middelburg",
  "vlissingen",
  "harderwijk",
  "bergen op zoom",
  "roermond",
  "kampen",
  "heerhugowaard",
  "beverwijk",
  "woerden",
  "barneveld",
  "weert",
  "terneuzen",

  "friesland",
  "drenthe",
  "overijssel",
  "gelderland",
  "flevoland",
  "noord holland",
  "zuid holland",
  "zeeland",
  "brabant",
  "limburg",
  "randstad",
];
export const GROUP_MEET_MESSAGE =
  "Groepen om in het echt af te spreken of voor één plaats of regio kunnen niet. Afspreken kan alleen via de activiteiten van CeritaProject.";
const groupWordPattern = (words: readonly string[]) =>
  new RegExp(`(^|[^a-z0-9])(${words.map((w) => w.replace(/ /g, "[ -]*")).join("|")})($|[^a-z0-9])`);
const MEET_RE = groupWordPattern([...GROUP_MEET_WORDS, ...GROUP_PLACE_WORDS]);

/** Whether a group"s name or description is about meeting up or about one place. */
export function isMeetupGroup(name: string, description = ""): boolean {
  const plain = `${name} ${description}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return MEET_RE.test(plain);
}
