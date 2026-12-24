import { describe, expect, it } from "vitest";
import { ageOn, showStoryPopup, storyPush, storyPushTargets } from "./story-push";

const today = "2026-12-24";
const p = (id: string, birthdate: string | null, extra = {}) => ({ id, birthdate, ...extra });

describe("story push", () => {
  it("counts age correctly around the birthday", () => {
    expect(ageOn("2010-12-24", today)).toBe(16);
    expect(ageOn("2010-12-25", today)).toBe(15);
  });
  it("sends 16+ stories only to members of 16 and older", () => {
    const people = [p("a", "2012-01-01"), p("b", "2010-06-01"), p("c", "2000-01-01")];
    expect(storyPushTargets(people, 16, today)).toEqual(["b", "c"]);
    expect(storyPushTargets(people, 12, today)).toEqual(["a", "b", "c"]);
  });
  it("never sends to parents, teachers, klantenzoekers, studio accounts or accounts without birthdate", () => {
    const people = [
      p("parent", null, { is_parent: true }),
      p("teacher", null, { is_teacher: true }),
      p("partner", null, { is_partner: true }),
      p("studio", "2000-01-01", { studio_role: "talent" }),
      p("young-parent", "2000-01-01", { is_parent: false }),
    ];
    expect(storyPushTargets(people, 12, today)).toEqual(["young-parent"]);
  });
  it("only carries the title and a link to the story", () => {
    const m = storyPush({ id: "x", title: "Het was niet mijn schuld" });
    expect(m.body).toBe("Het was niet mijn schuld");
    expect(m.link).toBe("/ontdekken/x");
  });
});

describe("new story pop-up", () => {
  const now = Date.parse("2026-12-24T19:30:00+01:00");
  it("shows a story that went live in the last 3 days and was not seen yet", () => {
    expect(showStoryPopup("2026-12-24T19:00:00+01:00", null, now)).toBe(true);
    expect(showStoryPopup("2026-12-24T19:00:00+01:00", "2026-12-20T19:00:00+01:00", now)).toBe(
      true,
    );
  });
  it("not twice, not for old stories and not before it goes live", () => {
    expect(showStoryPopup("2026-12-24T19:00:00+01:00", "2026-12-24T19:00:00+01:00", now)).toBe(
      false,
    );
    expect(showStoryPopup("2026-12-20T19:00:00+01:00", null, now)).toBe(false);
    expect(showStoryPopup("2026-12-27T19:00:00+01:00", null, now)).toBe(false);
  });
});
