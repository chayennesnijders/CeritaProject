import { describe, expect, it } from "vitest";
describe("poll tip", () => {
  it("only offers ideas that can be sent as they are", async () => {
    const { POLL_IDEAS, pollFormError } = await import("./polls");
    for (const p of POLL_IDEAS) expect(pollFormError(p.question, p.options)).toBeNull();
  });

  it("changes the three ideas every day", async () => {
    const { pollIdeasFor } = await import("./polls");
    const a = pollIdeasFor("2027-01-05");
    expect(a).toHaveLength(3);
    expect(new Set(a.map((x) => x.question)).size).toBe(3);
    expect(pollIdeasFor("2027-01-06")[0]!.question).not.toBe(a[0]!.question);
  });

  it("shows the tip when there was no poll this week and it was not put away", async () => {
    const { showPollTip } = await import("./polls");
    const now = Date.parse("2027-01-10T12:00:00Z");
    expect(showPollTip({ lastPollAt: null, hiddenAt: null, now })).toBe(true);
    expect(showPollTip({ lastPollAt: "2027-01-08T10:00:00Z", hiddenAt: null, now })).toBe(false);
    expect(showPollTip({ lastPollAt: "2026-12-20T10:00:00Z", hiddenAt: null, now })).toBe(true);
    expect(showPollTip({ lastPollAt: null, hiddenAt: String(now - 86_400_000), now })).toBe(false);
  });
});
