import { HELP_LINES } from "@/lib/legal";

/**
 * A one-time pop-up for young people and coaches: CeritaProject is no crisis service, what coaches
 * are for, no photos of wounds, self-harm or weapons, and the help that is always there. Raise the
 * version to show a changed text once more.
 */
export const CARE_REMINDER_VERSION = "2026-12-30";
export const CARE_REMINDER_KEY = `cerita-geen-crisisdienst-${CARE_REMINDER_VERSION}`;

export const CARE_REMINDER = {
  title: "Even een belangrijke herinnering 💛",
  points: [
    "CeritaProject is geen crisisdienst. We zijn er om met elkaar te delen en elkaar te steunen.",
    "Coaches 🎓 bieden een luisterend oor en geven advies dat bij je past. Behandeling of crisishulp kunnen ze niet geven, en ze zijn er niet dag en nacht.",
    "Deel geen foto's of filmpjes van wonden, zelfbeschadiging of wapens, ook niet om te laten zien hoe het met je gaat. Zulke beelden kunnen anderen veel angst geven. Ze worden weggehaald en je kunt een time-out krijgen.",
  ],
  helpIntro: "Gaat het nu echt niet goed? Deze hulp is er altijd, gratis en anoniem:",
} as const;

const pick = (name: string) => HELP_LINES.find((h) => h.name === name)!;
export const CARE_REMINDER_LINES = [
  pick("113 Zelfmoordpreventie"),
  pick("De Kindertelefoon"),
  pick("112"),
];

/** Only on Home (never in the middle of a chat), and only once per version on this device. */
export function showCareReminder(seen: string | null, path: string): boolean {
  return seen !== "1" && (path === "/home" || path === "/");
}

/** The one push about the reminder: gentle, nothing heavy on a lock screen. */
export const CARE_REMINDER_PUSH = {
  title: "Even een belangrijke herinnering 💛",
  body: "Open de app en lees wat CeritaProject wel en niet is.",
} as const;
export const CARE_REMINDER_PUSH_ACTION = `care_reminder_push_${CARE_REMINDER_VERSION}`;

type PushPerson = {
  id: string;
  birthdate: string | null;
  is_parent: boolean | null;
  is_teacher: boolean | null;
  is_partner: boolean | null;
  studio_role: string | null;
};

/** Who gets the push: the people who see the pop-up, young people and coaches. */
export function careReminderTargets(people: PushPerson[], coachIds: ReadonlySet<string>): string[] {
  return people
    .filter(
      (p) =>
        coachIds.has(p.id) ||
        (!!p.birthdate && !p.is_parent && !p.is_teacher && !p.is_partner && !p.studio_role),
    )
    .map((p) => p.id);
}
