import { describe, expect, it } from "vitest";
import {
  deviceKind,
  isAppleTouch,
  isInAppBrowser,
  isNativeApp,
  mustDownloadApp,
  platformOf,
  shouldShowInstall,
} from "./install";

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

describe("deviceKind", () => {
  const iphone =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
  const android =
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36";
  it("tells iPhone app, home screen and browser apart", () => {
    expect(deviceKind(`${iphone} CeritaApp`, 5, true)).toBe("iphone-app");
    expect(deviceKind(iphone, 5, true)).toBe("iphone-beginscherm");
    expect(deviceKind(iphone, 5, false)).toBe("iphone-browser");
  });
  it("tells the Android app from the browser, and computers", () => {
    expect(deviceKind(android, 5, true)).toBe("android-app");
    expect(deviceKind(android, 5, false)).toBe("android-browser");
    expect(deviceKind("Mozilla/5.0 (Windows NT 10.0) Chrome/131", 0, false)).toBe("computer");
  });
});

describe("mustDownloadApp", () => {
  const iphone =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile";
  const base = { maxTouchPoints: 5, isAdmin: false, appStore: true };
  it("sends iPhone and iPad browsers to the App Store", () => {
    expect(mustDownloadApp({ ...base, userAgent: iphone })).toBe(true);
    expect(
      mustDownloadApp({
        ...base,
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari",
      }),
    ).toBe(true);
  });
  it("lets the store app, Android, computers and admins through", () => {
    expect(mustDownloadApp({ ...base, userAgent: `${iphone} CeritaApp` })).toBe(false);
    expect(mustDownloadApp({ ...base, userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome" })).toBe(
      false,
    );
    expect(
      mustDownloadApp({ ...base, maxTouchPoints: 0, userAgent: "Mozilla/5.0 (Macintosh) Safari" }),
    ).toBe(false);
    expect(mustDownloadApp({ ...base, isAdmin: true, userAgent: iphone })).toBe(false);
  });
  it("does nothing before the App Store", () => {
    expect(mustDownloadApp({ ...base, appStore: false, userAgent: iphone })).toBe(false);
  });
});

describe("isInAppBrowser", () => {
  it("knows the TikTok, Instagram and Facebook browsers", () => {
    expect(
      isInAppBrowser("Mozilla/5.0 (iPhone) Mobile/15E148 musical_ly_33.1.0 BytedanceWebview"),
    ).toBe(true);
    expect(isInAppBrowser("Mozilla/5.0 (iPhone) Instagram 300.0")).toBe(true);
    expect(isInAppBrowser("Mozilla/5.0 (iPhone) [FBAN/FBIOS;FBAV/400.0]")).toBe(true);
  });
  it("leaves Safari, Chrome and our own app alone", () => {
    expect(isInAppBrowser("Mozilla/5.0 (iPhone) Version/18.0 Mobile/15E148 Safari/604.1")).toBe(
      false,
    );
    expect(isInAppBrowser("Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36")).toBe(
      false,
    );
    expect(isInAppBrowser("Mozilla/5.0 (iPhone) CeritaApp")).toBe(false);
  });
});
