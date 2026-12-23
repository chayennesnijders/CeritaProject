import { describe, expect, it } from "vitest";
import { PLUS_FREE, PLUS_WISHES, plusHidden } from "./parent-plus";

describe("CeritaProject Plus (interest test)", () => {
  it("keeps help and the basics free", () => {
    expect(PLUS_FREE.some((f) => f.includes("Hulp"))).toBe(true);
    expect(new Set(PLUS_WISHES.map((w) => w.id)).size).toBe(PLUS_WISHES.length);
  });
  it("hides the question for two weeks after 'Niet nu'", () => {
    const now = Date.parse("2026-12-23T12:00:00Z");
    expect(plusHidden(String(now - 86_400_000), now)).toBe(true);
    expect(plusHidden(String(now - 15 * 86_400_000), now)).toBe(false);
    expect(plusHidden(null, now)).toBe(false);
  });
});
