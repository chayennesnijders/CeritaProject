import { z } from "zod";

export const reportActionSchema = z
  .object({
    reportId: z.string().uuid(),
    action: z.enum(["answer", "reject", "hide"]),
    response: z.string().trim().max(2000),
  })
  .refine((value) => value.action !== "answer" || value.response.length > 0, {
    message: "Schrijf eerst een antwoord",
    path: ["response"],
  });
/**
 * A ready message to whoever wrote a reported message, to edit before sending. It never names the
 * reporter. Asking for contact outside the app gets its own, clearer text.
 */
export function senderTemplate(reason: string | null | undefined): string {
  const r = (reason ?? "").toLowerCase();
  const end = "\n\nGroetjes, het CeritaProject-team";
  if (/nummer|foto|afspre|whatsapp|snap|insta|geen leeftijdsgenoot/.test(r))
    return `Hoi! Je vroeg in een bericht om contact buiten de app, zoals een nummer, WhatsApp, foto's of afspreken. Dat mag niet in CeritaProject, ook niet als het goed bedoeld is. Zo blijft het hier veilig voor iedereen. Gebeurt het nog een keer, dan krijg je een time-out.${end}`;
  if (/gemeen|pest|scheld|beledig|kwets/.test(r))
    return `Hoi! Iemand vond een bericht van jou gemeen of kwetsend. We willen dat iedereen zich hier welkom voelt. Wil je voortaan wat liever schrijven? Gebeurt het nog een keer, dan krijg je een time-out.${end}`;
  return `Hoi! Iemand heeft een bericht van jou gemeld. We willen dat iedereen zich hier veilig en welkom voelt. Wil je daar extra op letten?${end}`;
}

/** "Lid gemeld in groep Faalangst: Remco · Reden: …" → "Faalangst" (reports about a person in a group). */
export function reportGroupName(reason: string | null | undefined): string | null {
  const m = /^Lid gemeld in groep (.+?): /.exec(reason ?? "");
  return m?.[1]?.trim() || null;
}

/** How often a member was reported (rejected reports not counted), warned and given a time-out. */
export type ModerationCount = { reports: number; warnings: number; timeouts: number };

/** "3 meldingen · 1 waarschuwing · 1 time-out", and whether it deserves a closer look (update-137). */
export function moderationSummary(c: ModerationCount | null | undefined) {
  if (!c) return null;
  const part = (n: number, one: string, more: string) =>
    n > 0 ? `${n} ${n === 1 ? one : more}` : null;
  const parts = [
    part(c.reports, "melding", "meldingen"),
    part(c.warnings, "waarschuwing", "waarschuwingen"),
    part(c.timeouts, "time-out", "time-outs"),
  ].filter(Boolean);
  return {
    text: parts.length ? parts.join(" · ") : "Nog niet eerder gemeld",
    serious: c.reports >= 3 || c.timeouts > 0 || c.warnings >= 2,
  };
}

/** Report reasons that go to the top of the inbox (update-139 added sexual messages). */
export const SEXUAL_REASON = "Seksuele berichten of naaktfoto's";
export const NOT_A_PEER_REASON = "Ik denk dat dit geen leeftijdsgenoot is";
const CONTACT_REASON = "nummer, foto's of afspreken";

/** Why a report comes first, with the label on its card; null for an ordinary report. */
export function urgentReport(reason: string | null | undefined): { label: string } | null {
  if (!reason) return null;
  if (reason.includes(SEXUAL_REASON))
    return { label: "🚨 Seksueel · eerst bekijken, overweeg blokkeren en de politie" };
  if (reason.includes(NOT_A_PEER_REASON) || reason.includes(CONTACT_REASON))
    return { label: "⚠️ Mogelijk geen leeftijdsgenoot · eerst bekijken" };
  return null;
}
