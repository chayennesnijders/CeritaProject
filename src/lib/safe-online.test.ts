import { describe, expect, it } from "vitest";
import { SAFE_ONLINE, SAFE_ONLINE_LINES, showSafeOnline } from "./safe-online";

describe("Veilig online", () => {
  it("shows once on Home, after the care reminder", () => {
    expect(showSafeOnline({ seen: null, careSeen: "1", path: "/home" })).toBe(true);
    expect(showSafeOnline({ seen: "1", careSeen: "1", path: "/home" })).toBe(false);
    expect(showSafeOnline({ seen: null, careSeen: null, path: "/home" })).toBe(false);
    expect(showSafeOnline({ seen: null, careSeen: "1", path: "/berichten" })).toBe(false);
  });
  it("tells young people it is never their fault and points to real help", () => {
    expect(SAFE_ONLINE.points.join(" ")).toContain("nooit jouw schuld");
    expect(SAFE_ONLINE_LINES.map((l) => l.name)).toEqual(["De Kindertelefoon", "112"]);
  });
});
