import { describe, expect, it } from "vitest";
import { feedbackUrl, isFeedbackReason, peekCount, peekLines, peekSubject } from "./peek-mail";

describe("peek mail", () => {
  it("rounds numbers down honestly", () => {
    expect(peekCount(361)).toBe("meer dan 300");
    expect(peekCount(1104)).toBe("meer dan 1.000");
    expect(peekCount(57)).toBe("meer dan 50");
    expect(peekCount(23)).toBe("23");
    expect(peekCount(4)).toBeNull();
  });
  it("leaves out lines that say nothing", () => {
    const l = peekLines({ reads: 361, posts: 810, moods: 198, mood_people_week: 3 }, false);
    expect(l).toHaveLength(2);
    expect(l[0]).toContain("meer dan 300");
    expect(l[1]).toContain("meer dan 800");
  });
  it("has a gentle subject per group", () => {
    expect(peekSubject("jongere")).toContain("Er gebeurt van alles");
    expect(peekSubject("ouder")).toContain("kijkje");
  });
  it("puts only the code in the answer link", () => {
    const u = feedbackUrl("https://app.ceritaproject.nl/", "abc", "twijfel");
    expect(u).toBe("https://app.ceritaproject.nl/waarom?t=abc&r=twijfel");
    expect(isFeedbackReason("twijfel")).toBe(true);
    expect(isFeedbackReason("x")).toBe(false);
  });
});
