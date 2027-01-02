import { describe, expect, it } from "vitest";
import { activeTimeout, chatPause } from "./timeout";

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

describe("chatPause", () => {
  it("a block wins over a time-out and has no end", () => {
    expect(chatPause(true, "2027-01-05T10:00:00Z")).toEqual({ kind: "blok" });
    expect(chatPause(true, null)).toEqual({ kind: "blok" });
  });
  it("otherwise the time-out, or nothing", () => {
    expect(chatPause(false, "2027-01-05T10:00:00Z")).toEqual({
      kind: "timeout",
      until: "2027-01-05T10:00:00Z",
    });
    expect(chatPause(false, null)).toBeNull();
  });
});
