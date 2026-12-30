/**
 * Clicks in the waitlist mails (update-115): the buttons in the mails go through /m, which notes
 * only that this address tapped a link in this mail (once per mail) and then sends the person on.
 * Admins only see totals per mail: mailed, clicked and how many now have an account. Opens are
 * never tracked, because iPhones and mail scanners "open" every mail and it would feel like being watched.
 */
import { APP_STORE_URL, APP_URL, PLAY_URL, loginFor } from "@/lib/site";

export const MAILS = [
  { id: "lancering", label: "Lanceringsmail" },
  { id: "herinnering", label: "Herinnering" },
  { id: "kijkje", label: "Kijkje-mail" },
  { id: "appstore", label: "App Store-mail" },
] as const;
export type MailId = (typeof MAILS)[number]["id"];
export const isMailId = (m: unknown): m is MailId => MAILS.some((x) => x.id === m);

/** Where a link may lead: only these, so /m can never be used to send people elsewhere. */
export const CLICK_TARGETS = {
  play: PLAY_URL,
  appstore: APP_STORE_URL,
  app: APP_URL,
  jongere: loginFor("jongere"),
  ouder: loginFor("ouder"),
} as const;
export type ClickTarget = keyof typeof CLICK_TARGETS;

export const targetUrl = (to: unknown): string =>
  typeof to === "string" && to in CLICK_TARGETS ? CLICK_TARGETS[to as ClickTarget] : APP_URL;

/** The link in the mail; without a token (the example to the admin) it points straight at the target. */
export function clickUrl(token: string | null | undefined, mail: MailId, to: ClickTarget): string {
  if (!token) return CLICK_TARGETS[to];
  return `${APP_URL}/m?t=${encodeURIComponent(token)}&m=${mail}&to=${to}`;
}

/** The target key for a url we already hand to a mail template. */
export function targetFor(url: string): ClickTarget | null {
  const hit = (Object.keys(CLICK_TARGETS) as ClickTarget[]).find((k) => CLICK_TARGETS[k] === url);
  return hit ?? null;
}

/** "38%" of the people mailed; nothing when nobody was mailed yet. */
export function rate(part: number, of: number): string {
  if (!of) return "–";
  return `${Math.round((part / of) * 100)}%`;
}
