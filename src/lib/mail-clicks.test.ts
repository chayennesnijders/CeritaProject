import { describe, expect, it } from "vitest";
import { clickUrl, isMailId, rate, targetFor, targetUrl } from "./mail-clicks";
import { APP_URL, PLAY_URL, loginFor } from "./site";

describe("mail clicks", () => {
  it("only sends people to known places", () => {
    expect(targetUrl("play")).toBe(PLAY_URL);
    expect(targetUrl("https://evil.example")).toBe(APP_URL);
    expect(targetUrl(undefined)).toBe(APP_URL);
  });
  it("builds a counted link only when there is a token", () => {
    expect(clickUrl("abc", "kijkje", "jongere")).toBe(`${APP_URL}/m?t=abc&m=kijkje&to=jongere`);
    expect(clickUrl(null, "lancering", "ouder")).toBe(loginFor("ouder"));
  });
  it("knows the mails and the targets", () => {
    expect(isMailId("herinnering")).toBe(true);
    expect(isMailId("x")).toBe(false);
    expect(targetFor(PLAY_URL)).toBe("play");
    expect(targetFor("https://x")).toBeNull();
  });
  it("shows a rate", () => {
    expect(rate(3, 12)).toBe("25%");
    expect(rate(0, 0)).toBe("–");
  });
});
