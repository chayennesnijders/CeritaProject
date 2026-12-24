import { describe, expect, it } from "vitest";
import { cleanPath, fillDays, isBot, visitSource } from "./site-stats";

describe("website visitors", () => {
  it("skips robots and link previews", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot("WhatsApp/2.23")).toBe(true);
    expect(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)")).toBe(false);
    expect(isBot("Mozilla/5.0", true)).toBe(true);
  });
  it("finds where a visit came from", () => {
    expect(visitSource("?bron=amb-sara", "https://www.tiktok.com/", "ceritaproject.nl")).toBe(
      "amb-sara",
    );
    expect(visitSource("?utm_source=Instagram", "", "ceritaproject.nl")).toBe("instagram");
    expect(visitSource("", "https://www.google.nl/", "ceritaproject.nl")).toBe("google");
    expect(visitSource("", "https://l.instagram.com/?u=x", "ceritaproject.nl")).toBe("instagram");
    expect(visitSource("", "https://www.ceritaproject.nl/voor-ouders", "ceritaproject.nl")).toBe(
      "direct",
    );
    expect(visitSource("", "https://app.ceritaproject.nl/", "ceritaproject.nl")).toBe("direct");
    expect(visitSource("", "https://schoolblad.nl/artikel", "ceritaproject.nl")).toBe(
      "schoolblad.nl",
    );
    expect(visitSource("", "", "ceritaproject.nl")).toBe("direct");
  });
  it("keeps only the path", () => {
    expect(cleanPath("/voor-ouders/")).toBe("/voor-ouders");
    expect(cleanPath("/")).toBe("/");
  });
  it("fills days without visitors", () => {
    const d = fillDays([{ day: "2026-12-23", visits: 4, views: 9 }], 3, "2026-12-24");
    expect(d.map((x) => x.day)).toEqual(["2026-12-22", "2026-12-23", "2026-12-24"]);
    expect(d.map((x) => x.visits)).toEqual([0, 4, 0]);
  });
});
