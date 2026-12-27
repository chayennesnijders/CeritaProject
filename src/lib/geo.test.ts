import { describe, expect, it } from "vitest";
import { anglesFor, byPlace, dotSize, placeLabel, roundCoord, spotFromHeaders } from "./geo";

const headers = (h: Record<string, string>) => (n: string) => h[n] ?? null;

describe("wereldbol", () => {
  it("keeps only a rough spot from Vercel's headers", () => {
    expect(
      spotFromHeaders(
        headers({
          "x-vercel-ip-country": "NL",
          "x-vercel-ip-country-region": "nh",
          "x-vercel-ip-latitude": "52.3676",
          "x-vercel-ip-longitude": "4.9041",
          "x-vercel-ip-city": "Amsterdam",
        }),
      ),
    ).toEqual({ country: "NL", region: "NH", lat: 52.4, lng: 4.9 });
  });
  it("gives nothing without headers (local, or not on Vercel)", () => {
    expect(spotFromHeaders(headers({}))).toBeNull();
    expect(spotFromHeaders(headers({ "x-vercel-ip-country": "NL" }))).toBeNull();
    expect(
      spotFromHeaders(
        headers({
          "x-vercel-ip-country": "NL",
          "x-vercel-ip-latitude": "0",
          "x-vercel-ip-longitude": "0",
        }),
      ),
    ).toBeNull();
  });
  it("rounds to about 10 km", () => {
    expect(roundCoord(51.9244)).toBe(51.9);
    expect(roundCoord(-0.04)).toBe(-0);
  });
  it("names provinces in the Netherlands and countries elsewhere", () => {
    expect(placeLabel("NL", "ZH")).toBe("Zuid-Holland");
    expect(placeLabel("NL", null)).toBe("Nederland");
    expect(placeLabel("BE", "VAN")).toBe("België");
    expect(placeLabel("JP", null)).toBe("JP");
  });
  it("adds up per place, biggest first", () => {
    expect(
      byPlace([
        { country: "NL", region: "UT", n: 1 },
        { country: "NL", region: "NH", n: 2 },
        { country: "NL", region: "UT", n: 3 },
      ]),
    ).toEqual([
      { place: "Utrecht", n: 4 },
      { place: "Noord-Holland", n: 2 },
    ]);
  });
  it("turns the globe towards a spot and keeps dots small", () => {
    const [phi, theta] = anglesFor(0, 90);
    expect(phi).toBeCloseTo(Math.PI);
    expect(theta).toBe(0);
    expect(dotSize(1)).toBeLessThan(dotSize(100));
    expect(dotSize(100000)).toBeLessThanOrEqual(0.07);
  });
});
