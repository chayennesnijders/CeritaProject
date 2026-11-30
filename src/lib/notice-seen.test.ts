import { describe, expect, it } from "vitest";
import {
  goneInboxKeys,
  inboxKey,
  testerKey,
  timeoutKey,
  visibleInbox,
  visibleResponses,
  warningKey,
  warningVisible,
} from "./notice-seen";

const now = Date.parse("2026-11-07T12:00:00Z");
const day = 86_400_000;

describe("notices on the home screen", () => {
  it("hides answers you saw and answers older than two weeks", () => {
    const rows = [
      { id: "a", responded_at: new Date(now - day).toISOString() },
      { id: "b", responded_at: new Date(now - 2 * day).toISOString() },
      { id: "c", responded_at: new Date(now - 20 * day).toISOString() },
      { id: "d", responded_at: null },
    ];
    expect(visibleResponses(rows, new Set(["b"]), now).map((r) => r.id)).toEqual(["a"]);
  });
  it("hides a warning once you saw it, and shows a newer one again", () => {
    const w = { created_at: "2026-11-01T10:00:00Z" };
    expect(warningVisible(w, new Set())).toBe(true);
    expect(warningVisible(w, new Set([warningKey(w.created_at)]))).toBe(false);
    expect(
      warningVisible({ created_at: "2026-11-05T10:00:00Z" }, new Set([warningKey(w.created_at)])),
    ).toBe(true);
    expect(warningVisible(null, new Set())).toBe(false);
  });
  it("puts a Meldingen line away until its number changes", () => {
    const items = [
      { id: "dms", count: 2 },
      { id: "compliments", count: 1 },
    ];
    const seen = new Set([inboxKey({ id: "dms", count: 2 })]);
    expect(visibleInbox(items, seen).map((i) => i.id)).toEqual(["compliments"]);
    expect(visibleInbox([{ id: "dms", count: 3 }], seen).map((i) => i.id)).toEqual(["dms"]);
  });
  it("gives the tester card and a time-out their own keys", () => {
    expect(testerKey("jongere", 12)).not.toBe(testerKey("jongere", 11));
    expect(testerKey("ouder", 5)).not.toBe(testerKey("jongere", 5));
    expect(timeoutKey("2026-12-01T10:00:00Z")).not.toBe(warningKey("2026-12-01T10:00:00Z"));
  });
  it("forgets a put-away line once its kind is gone, so the same number can show again", () => {
    const seen = new Set([inboxKey({ id: "dms", count: 2 }), inboxKey({ id: "game-g1", count: 1 }), "w:x"]);
    expect(goneInboxKeys(seen, [{ id: "dms" }])).toEqual(["inbox:game-g1:1"]);
    expect(goneInboxKeys(seen, [])).toEqual(["inbox:dms:2", "inbox:game-g1:1"]);
  });
});
