import { describe, expect, it } from "vitest";
import { COACH_EXPECTATION, COACH_URGENT_LINES } from "./coach-help";

describe("coach help", () => {
  it("always points to 113 and 112 next to a coach", () => {
    const phones = COACH_URGENT_LINES.map((l) => l.phone);
    expect(phones).toContain("0800-0113");
    expect(phones).toContain("112");
    expect(phones).toContain("0800-0432");
  });
  it("does not promise an instant answer", () => {
    expect(COACH_EXPECTATION).toMatch(/meestal binnen een dag/);
  });
});
