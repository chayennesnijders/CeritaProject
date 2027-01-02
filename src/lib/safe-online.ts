import { HELP_LINES } from "@/lib/legal";
import { CARE_REMINDER_KEY } from "@/lib/care-reminder";

/**
 * "Veilig online" (update-141): a one-time pop-up on Home for young people about people who move the
 * contact outside the app, photos and pressure, and where to get help. Never on top of the care
 * reminder: it comes the next time on Home after that one was read.
 */
export const SAFE_ONLINE_VERSION = "2027-01-02";
export const SAFE_ONLINE_KEY = `cerita-veilig-online-${SAFE_ONLINE_VERSION}`;

export const SAFE_ONLINE = {
  title: "Veilig online 🛡️",
  points: [
    "Ken je iemand alleen van de app? Dan weet je nooit zeker wie er echt achter zit. Praat hier verder en niet op Snapchat, Instagram of WhatsApp.",
    "Vraagt iemand om foto's van jou, of stuurt iemand je naaktfoto's? Zeg nee, stop het gesprek en meld het met 🚩. Je hoeft nooit iets terug te sturen.",
    "Word je onder druk gezet of bedreigd met een foto? Het is nooit jouw schuld. Vertel het aan iemand die je vertrouwt.",
    "Meld je iets? Dan kijkt het team er meteen naar. Degene die je meldt, ziet niet dat jij het was.",
  ],
  helpIntro: "Hier kun je altijd terecht, gratis en anoniem:",
} as const;

export const HELPWANTED = {
  name: "Helpwanted.nl",
  url: "https://www.helpwanted.nl",
  what: "hulp bij online misbruik en naaktfoto's",
} as const;

const pick = (name: string) => HELP_LINES.find((h) => h.name === name)!;
export const SAFE_ONLINE_LINES = [pick("De Kindertelefoon"), pick("112")];

/** Only on Home, once per version on this device, and only after the care reminder was read. */
export function showSafeOnline(p: { seen: string | null; careSeen: string | null; path: string }) {
  return p.seen !== "1" && p.careSeen === "1" && (p.path === "/home" || p.path === "/");
}
export { CARE_REMINDER_KEY };
