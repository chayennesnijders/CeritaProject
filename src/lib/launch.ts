/** One item on the "ready to go live?" list in Beheer. ok: true = done, false = still to do, null = check yourself. */
export type LaunchCheck = {
  id: string;
  group: "Techniek" | "Database" | "Inhoud" | "Zelf regelen";
  label: string;
  ok: boolean | null;
  required: boolean;
  how: string;
};

/** What the server can see (only yes/no, never the keys themselves). */
export type ServerChecks = {
  serviceRole: boolean;
  firebaseServer: boolean;
  /** Names of push settings that are missing or wrong (never values). */
  pushProblems?: string[];
  where?: {
    env: string | null;
    project: string | null;
    branch: string | null;
    firebaseNames: string[];
  };
  resend: boolean;
  emailHook: boolean;
  stripeLive: boolean;
  openai: boolean;
  anthropic: boolean;
  updates: Record<string, boolean>;
  playlists: number;
  articles: number;
  upcomingEvents: number;
};
/** What the browser can see. */
export type ClientChecks = {
  firebaseClient: boolean;
  stripeLiveClient: boolean;
  host: string;
  kvk: boolean;
};

export const LIVE_HOST = "app.ceritaproject.nl";

/** Database updates to paste in Supabase, each with something the app can look for. */
export const DB_UPDATES = [
  { id: "18-21", label: "Updates 18 t/m 21 (spelletjes, eigen groepen)" },
  { id: "22", label: "Update 22 (reacties, peilingen, complimenten)" },
  { id: "23-24", label: "Updates 23 en 24 (muziek)" },
  { id: "25", label: "Update 25 (veiligheidsplan, vragen, agenda)" },
  { id: "47", label: "Update 47 (CeritaBuddy)" },
  { id: "48", label: "Update 48 (lessen voor leraren)" },
  { id: "49", label: "Update 49 (ouderomgeving)" },
  { id: "50", label: "Update 50 (ouderhoek voor jonge ouders)" },
  { id: "51", label: "Update 51 (extra veiligheid, handleidingen)" },
  { id: "52", label: "Update 52 (check-in bij handleidingen)" },
  { id: "53", label: "Update 53 (beheer ouderportaal)" },
  { id: "54", label: "Update 54 (fotobank voor verhalen)" },
  { id: "55", label: "Update 55 (leeftijd van het kind bij ouders)" },
  { id: "56", label: "Update 56 (testlijst voor testers)" },
  { id: "57", label: "Update 57 (dagelijks seintje voor je diertje)" },
  { id: "58", label: "Update 58 (kleuren voor je diertje)" },
  { id: "59", label: "Update 59 (eigen level per diertje)" },
  { id: "60", label: "Update 60 (wachtlijst voor ouders)" },
  { id: "61", label: "Update 61 (lid omzetten naar ouder)" },
  { id: "62", label: "Update 62 (leraar-accounts)" },
  { id: "63", label: "Update 63 (lessen per groep voor leraren)" },
  { id: "64", label: "Update 64 (wachttijd privéchat voor nieuwe accounts)" },
  { id: "65", label: "Update 65 (testvragen voor leraren)" },
  { id: "66", label: "Update 66 (ambassadeursportaal)" },
  { id: "67", label: "Update 67 (Hall of Fame)" },
  { id: "68", label: "Update 68 (ambassadeurs offline: foto’s)" },
  { id: "69", label: "Update 69 (een jaar ambassadeursopdrachten)" },
  { id: "70", label: "Update 70 (3 punten per aanmelding)" },
  { id: "71", label: "Update 71 (punten voor actieve weken en nieuwe ambassadeurs)" },
  { id: "72", label: "Update 72 (1 punt per challenge)" },
  { id: "73", label: "Update 73 (ambassadeursbeloningen voor het diertje)" },
  { id: "74", label: "Update 74 (verzorgen telt per diertje)" },
  { id: "75", label: "Update 75 (Riti voor de eerste 500 op de wachtlijst)" },
  { id: "77", label: "Update 77 (Riti open bij de lancering, accounts tellen mee)" },
  { id: "78", label: "Update 78 (scheldwoordenfilter uitgebreid)" },
  { id: "79", label: "Update 79 (impactcijfers op nul zetten)" },
  { id: "80", label: "Update 80 (een persoon melden)" },
  { id: "81", label: "Update 81 (klantenzoekers)" },
  { id: "82", label: "Update 82 (klantenzoekers: CeritaStudio, test en WhatsApp)" },
  { id: "83", label: "Update 83 (intake voor scholen)" },
  { id: "84", label: "Update 84 (geen komma vóór en/of in de teksten)" },
  { id: "85", label: "Update 85 (maximaal aantal docenten per schoolcode)" },
  { id: "86-88", label: "Updates 86 t/m 88 (lespakketten verkopen: commissie en twee markten)" },
  { id: "89", label: "Update 89 (proeflessen met e-mail)" },
  { id: "90", label: "Update 90 (opdrachten voor klantenzoekers)" },
  { id: "91", label: "Update 91 (opdrachten slimmer)" },
  { id: "92", label: "Update 92 (verkoopschool)" },
  { id: "93", label: "Update 93 (CeritaStudio)" },
  { id: "94", label: "Update 94 (CeritaStudio-afspraken)" },
] as const;

/** "The app runs in Vercel project X (Production) and sees these Firebase names: …" */
function whereText(w: ServerChecks["where"]) {
  if (!w) return "";
  const env =
    w.env === "production" ? "Production" : w.env === "preview" ? "Preview" : (w.env ?? "?");
  const names = w.firebaseNames.length ? w.firebaseNames.join(", ") : "geen enkele";
  return ` De app draait in Vercel-project ${w.project ?? "?"} (omgeving: ${env}${w.branch ? `, branch ${w.branch}` : ""}) en ziet deze Firebase-namen: ${names}. Staan je sleutels in een ander project of alleen bij een andere omgeving? Zet ze dan hier.`;
}

export function launchChecks(s: ServerChecks, c: ClientChecks): LaunchCheck[] {
  return [
    {
      id: "domein",
      group: "Techniek",
      label: `De app draait op ${LIVE_HOST}`,
      ok: c.host === LIVE_HOST,
      required: true,
      how: `Open de app via https://${LIVE_HOST}.`,
    },
    {
      id: "server",
      group: "Techniek",
      label: "Supabase-sleutel voor de server",
      ok: s.serviceRole,
      required: true,
      how: "Vercel → Settings → Environment Variables: SUPABASE_SERVICE_ROLE_KEY.",
    },
    {
      id: "push",
      group: "Techniek",
      label: "Pushmeldingen (Firebase)",
      ok: s.firebaseServer && c.firebaseClient,
      required: true,
      how: s.pushProblems?.length
        ? `Dit klopt nog niet in Vercel: ${s.pushProblems.join("; ")}.${whereText(s.where)}`
        : "Zet de 4 VITE_FIREBASE_-sleutels en FIREBASE_SERVICE_ACCOUNT in Vercel en doe een Redeploy.",
    },
    {
      id: "mail",
      group: "Techniek",
      label: "E-mails (Resend)",
      ok: s.resend && s.emailHook,
      required: true,
      how: "Zet RESEND_API_KEY, EMAIL_FROM en SEND_EMAIL_HOOK_SECRET in Vercel en zet de Send Email Hook aan in Supabase.",
    },
    {
      id: "stripe",
      group: "Techniek",
      label: "Echte betalingen in de shop (Stripe live)",
      ok: s.stripeLive && c.stripeLiveClient,
      required: true,
      how: "Zet de live-sleutels (pk_live_… en sk_live_…) in Vercel. Nu staat de shop nog in testmodus.",
    },
    {
      id: "ai",
      group: "Techniek",
      label: "Spraak naar tekst en hulp bij meldingen (OpenAI)",
      ok: s.openai,
      required: false,
      how: "Zet OPENAI_API_KEY in Vercel. Zonder werkt de rest gewoon.",
    },
    {
      id: "buddy-ai",
      group: "Techniek",
      label: "CeritaBuddy, de AI-gesprekspartner (Claude)",
      ok: s.anthropic,
      required: false,
      how: "Maak een API-sleutel op platform.claude.com en zet die als ANTHROPIC_API_KEY in Vercel. Zet daar ook een maandlimiet.",
    },
    ...DB_UPDATES.map((u) => ({
      id: `db-${u.id}`,
      group: "Database" as const,
      label: u.label,
      ok: s.updates[u.id] ?? false,
      required: true,
      how: "Plak de update in Supabase → SQL Editor → Run, in volgorde.",
    })),
    {
      id: "artikelen",
      group: "Inhoud",
      label: `Verhalen en artikelen (${s.articles})`,
      ok: s.articles >= 5,
      required: true,
      how: "Zet minstens 5 verhalen of artikelen klaar bij Ontdekken.",
    },
    {
      id: "playlists",
      group: "Inhoud",
      label: `Playlists bij Muziek (${s.playlists})`,
      ok: s.playlists >= 1,
      required: false,
      how: "Voeg een playlist toe bij Beheer → Muziek.",
    },
    {
      id: "agenda",
      group: "Inhoud",
      label: `Geplande meetups (${s.upcomingEvents})`,
      ok: s.upcomingEvents >= 1,
      required: false,
      how: "Plan een eerste meetup bij Beheer → Agenda.",
    },
    {
      id: "kvk",
      group: "Zelf regelen",
      label: "KvK-nummer in de voorwaarden",
      ok: c.kvk,
      required: false,
      how: "Stuur het KvK-nummer, dan zet ik het erin.",
    },
    {
      id: "test",
      group: "Zelf regelen",
      label: "Getest met een paar echte jongeren",
      ok: null,
      required: false,
      how: "Laat 3–5 jongeren een week meedoen en vraag wat ze ervan vinden.",
    },
    {
      id: "stores",
      group: "Zelf regelen",
      label: "App Store / Google Play",
      ok: null,
      required: false,
      how: "Niet nodig om live te gaan: de app werkt al via de browser en op het beginscherm.",
    },
  ];
}

/** Ready when every required item is done. */
export function launchStatus(checks: LaunchCheck[]) {
  const required = checks.filter((c) => c.required);
  const done = required.filter((c) => c.ok === true).length;
  return { ready: done === required.length, done, total: required.length };
}
