import { describe, expect, it } from "vitest";
import { isAppleTouch, isNativeApp, platformOf, shouldShowInstall } from "./install";

describe("install guide", () => {
  it("knows our own iPhone app by its user agent", () => {
    const ua =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 CeritaApp";
    expect(isNativeApp(ua)).toBe(true);
    expect(platformOf(ua)).toBe("ios");
    expect(isNativeApp("Mozilla/5.0 (iPhone) Safari/604.1")).toBe(false);
  });
  it("is not shown once the app is installed", () => {
    expect(shouldShowInstall({ platform: "ios", standalone: true, seen: false })).toBe(false);
    expect(shouldShowInstall({ platform: "ios", standalone: false, seen: false })).toBe(true);
  });
});

describe("Apple phones and tablets", () => {
  it("recognises iPhones and iPads, also an iPad that looks like a Mac", () => {
    expect(isAppleTouch("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe(true);
    expect(isAppleTouch("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).toBe(true);
    expect(isAppleTouch("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
  });
  it("leaves a Mac computer and Android out", () => {
    expect(isAppleTouch("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
    expect(isAppleTouch("Mozilla/5.0 (Linux; Android 14; Pixel 8)", 5)).toBe(false);
  });
});
