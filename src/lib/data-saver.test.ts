import { describe, expect, it } from "vitest";
import { POLL, STORIES_STALE_MS, touchesIds } from "./data-saver";

describe("data saver", () => {
  it("only reloads reactions for messages on this screen", () => {
    const ids = new Set(["p1", "p2"]);
    expect(touchesIds({ new: { post_id: "p1" } }, "post_id", ids)).toBe(true);
    expect(touchesIds({ new: { post_id: "p9" } }, "post_id", ids)).toBe(false);
    expect(touchesIds({ new: {}, old: { id: "x" } }, "post_id", ids)).toBe(true);
    expect(touchesIds({ new: { message_id: "m" } }, "post_id", ids)).toBe(true);
  });
  it("never polls faster than every 30 seconds", () => {
    for (const ms of Object.values(POLL)) expect(ms).toBeGreaterThanOrEqual(30_000);
    expect(STORIES_STALE_MS).toBeGreaterThanOrEqual(10 * 60_000);
  });
});
