import { describe, expect, it } from "vitest";
import { activeTimeout } from "./timeout";

describe("time-out", () => {
  const now = Date.parse("2026-12-27T10:00:00Z");
  it("finds the latest active time-out", () => {
    expect(
      activeTimeout(
        [
          { until: "2026-12-26T10:00:00Z" },
          { until: "2026-12-28T10:00:00Z" },
          { until: "2027-01-03T10:00:00Z" },
        ],
        now,
      ),
    ).toBe("2027-01-03T10:00:00Z");
  });
  it("is null when every time-out is over", () => {
    expect(activeTimeout([{ until: "2026-12-26T10:00:00Z" }], now)).toBeNull();
    expect(activeTimeout([], now)).toBeNull();
  });
});
