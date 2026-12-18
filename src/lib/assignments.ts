/**
 * Opdrachten (update-90): schools choose how they want to get to know us, klantenzoekers set their
 * sales preferences, and the database invites at most 3 passing klantenzoekers per assignment. Generic:
 * an assignment carries a brand, and only klantenzoekers with that brand in their preferences get it.
 */

/** Ways to get in touch, the same list for schools (intake) and klantenzoekers (preferences). */
export const CONTACT_WAYS = [
  { id: "chat", emoji: "💬", label: "Chat of WhatsApp" },
  { id: "telefoon", emoji: "📞", label: "Telefonisch" },
  { id: "video", emoji: "🎥", label: "Videogesprek" },
  { id: "bezoek", emoji: "🏫", label: "Bezoek op locatie" },
  { id: "email", emoji: "✉️", label: "E-mail met uitleg" },
] as const;
export type ContactWayId = (typeof CONTACT_WAYS)[number]["id"];
export const isContactWay = (w: string): w is ContactWayId => CONTACT_WAYS.some((c) => c.id === w);
export const wayLabel = (w: string) => {
  const c = CONTACT_WAYS.find((x) => x.id === w);
  return c ? `${c.emoji} ${c.label}` : w;
};

/** Do these ways need a phone number? Everything except e-mail does. */
export const needsPhone = (ways: readonly string[]) => ways.some((w) => w !== "email");

/**
 * The old single choice (school_intakes.preferred: mail, whatsapp or bellen) for Beheer → Intakes,
 * from the chosen ways: e-mail only → mail, chat → whatsapp, otherwise a call.
 */
export function preferredFromWays(ways: readonly string[]): "mail" | "whatsapp" | "bellen" {
  if (ways.length === 0 || ways.every((w) => w === "email")) return "mail";
  if (ways.includes("chat") && !ways.includes("telefoon") && !ways.includes("video") && !ways.includes("bezoek"))
    return "whatsapp";
  return "bellen";
}

export const PROVINCES = [
  "Drenthe",
  "Flevoland",
  "Friesland",
  "Gelderland",
  "Groningen",
  "Limburg",
  "Noord-Brabant",
  "Noord-Holland",
  "Overijssel",
  "Utrecht",
  "Zeeland",
  "Zuid-Holland",
] as const;

export const REACH = {
  regio: { emoji: "📍", label: "Alleen mijn eigen regio" },
  nl: { emoji: "🇳🇱", label: "Heel Nederland" },
  afstand: { emoji: "💻", label: "Alleen op afstand" },
} as const;
export type Reach = keyof typeof REACH;
export const isReach = (r: string): r is Reach => r in REACH;

/** Maximum open assignments at the same time; null is no maximum. */
export const CAPACITY = [
  { value: 2, label: "Maximaal 2 tegelijk" },
  { value: 5, label: "Maximaal 5 tegelijk" },
  { value: 10, label: "Maximaal 10 tegelijk" },
  { value: null, label: "Geen maximum" },
] as const;

export type Prefs = {
  ways: string[];
  reach: string;
  province: string | null;
  capacity: number | null;
  brands: string[];
};

/** Why the preferences cannot be saved yet, or null. */
export function prefsProblem(p: Prefs): string | null {
  if (!p.ways.length || !p.ways.every(isContactWay)) return "Kies minstens één manier van contact.";
  if (!isReach(p.reach)) return "Kies waar je opdrachten wilt krijgen.";
  if (p.reach === "regio" && !(PROVINCES as readonly string[]).includes(p.province ?? ""))
    return "Kies je provincie.";
  if (p.reach === "afstand" && p.ways.every((w) => w === "bezoek"))
    return "Op afstand werken kan niet met alleen ‘Bezoek op locatie’. Kies nog een manier.";
  if (!p.brands.length) return "Kies minstens één merk.";
  return null;
}

/**
 * Would this klantenzoeker be invited? The same rules as _match_assignment in the database: same brand,
 * a shared contact way (remote-only never counts a visit), the right region and still room.
 */
export function fitsAssignment(
  a: { brand: string; contact_ways: string[]; province: string | null },
  p: Prefs,
  openAssignments: number,
) {
  const ways = p.reach === "afstand" ? p.ways.filter((w) => w !== "bezoek") : p.ways;
  return (
    p.brands.includes(a.brand) &&
    ways.some((w) => a.contact_ways.includes(w)) &&
    (p.reach !== "regio" || (!!p.province && p.province === a.province)) &&
    (p.capacity == null || openAssignments < p.capacity)
  );
}

export const ASSIGNMENT_STATUS = {
  open: { emoji: "🆕", label: "Zoekt een klantenzoeker" },
  toegewezen: { emoji: "🤝", label: "Aangenomen" },
  gesloten: { emoji: "🔒", label: "Gesloten" },
} as const;
export const assignmentStatus = (s: string) =>
  ASSIGNMENT_STATUS[s as keyof typeof ASSIGNMENT_STATUS] ?? ASSIGNMENT_STATUS.open;

export const INVITE_STATUS = {
  uitgenodigd: "⏳ Uitgenodigd",
  geaccepteerd: "✅ Aangenomen",
  afgewezen: "🙅 Niet voor mij",
  vervallen: "⌛ Vervallen",
} as const;
export const inviteStatus = (s: string) => INVITE_STATUS[s as keyof typeof INVITE_STATUS] ?? s;
