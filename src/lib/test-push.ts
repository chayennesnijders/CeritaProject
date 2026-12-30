/**
 * "Stuur mij een testmelding" in Profiel → Meldingen: the server sends one push to each device of the
 * member and says per device whether Apple or Google took it. This turns that into one plain sentence.
 */

export type TestDevice = { kind: "iphone" | "web"; ok: boolean; reason: string };

export const TEST_PUSH = {
  title: "Testmelding 🔔",
  body: "Als je dit ziet, werken je meldingen.",
  link: "/profiel",
  tag: "testmelding",
} as const;

export function testPushSummary(r: { devices: TestDevice[]; quiet: boolean; setUp: boolean }) {
  if (!r.setUp) return "Meldingen zijn op de server nog niet ingesteld. Laat het team dit weten.";
  if (r.devices.length === 0)
    return "Er staat geen apparaat bij je account. Tik op 'Pushmeldingen aanzetten' en kies Sta toe.";
  const ok = r.devices.filter((d) => d.ok).length;
  const quiet = r.quiet
    ? " Let op: je stille uren staan nu aan, dan krijg je gewone meldingen niet."
    : "";
  if (ok === r.devices.length)
    return `Verstuurd naar ${ok === 1 ? "je apparaat" : `${ok} apparaten`}. Zie je niets? Kijk in Instellingen van je telefoon → Meldingen → CeritaProject en zet Focus of Niet storen uit.${quiet}`;
  const failed = r.devices
    .filter((d) => !d.ok)
    .map((d) => `${d.kind === "iphone" ? "iPhone" : "browser"}: ${d.reason || "onbekend"}`);
  return `${ok} van de ${r.devices.length} apparaten gelukt. Niet gelukt: ${failed.join("; ")}. Open de app opnieuw en tik op 'Pushmeldingen aanzetten'.${quiet}`;
}
