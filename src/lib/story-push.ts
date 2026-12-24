/**
 * Who gets a push when a new story goes live (update-109): young members with a birthdate who are
 * old enough for the story (16+ stories only to 16 and older). Parents, teachers, klantenzoekers and
 * studio accounts never get one; they cannot open Ontdekken. Quiet hours are handled by pushToUser.
 */
export type StoryPushProfile = {
  id: string;
  birthdate: string | null;
  is_parent?: boolean | null;
  is_teacher?: boolean | null;
  is_partner?: boolean | null;
  studio_role?: string | null;
};

/** Age in whole years on `today` (YYYY-MM-DD). */
export function ageOn(birthdate: string, today: string): number {
  const [by, bm, bd] = birthdate.slice(0, 10).split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = today.split("-").map(Number) as [number, number, number];
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

export function storyPushTargets(
  profiles: readonly StoryPushProfile[],
  minAge: number,
  today: string,
): string[] {
  return profiles
    .filter(
      (p) =>
        !!p.birthdate &&
        !p.is_parent &&
        !p.is_teacher &&
        !p.is_partner &&
        !p.studio_role &&
        ageOn(p.birthdate, today) >= Math.max(13, minAge),
    )
    .map((p) => p.id);
}

/** The push itself: only the (gentle) title of the story, never its text. */
export const storyPush = (story: { id: string; title: string }) => ({
  title: "📖 Er staat een nieuw verhaal voor je klaar",
  body: story.title.length > 90 ? `${story.title.slice(0, 87)}...` : story.title,
  link: `/ontdekken/${story.id}`,
  tag: `verhaal-${story.id}`,
});

/** How long a new story still pops up when someone opens the app. */
export const STORY_POPUP_DAYS = 3;
export const STORY_SEEN_KEY = "cerita-story-seen";

/**
 * Whether the pop-up shows this story: it went live in the last 3 days and is newer than the last
 * story the member saw in the pop-up (`seen` is that story's publish_at, or null).
 */
export function showStoryPopup(publishAt: string, seen: string | null, now: number): boolean {
  const at = Date.parse(publishAt);
  if (!Number.isFinite(at) || at > now || now - at > STORY_POPUP_DAYS * 24 * 60 * 60_000)
    return false;
  return !seen || at > Date.parse(seen);
}
