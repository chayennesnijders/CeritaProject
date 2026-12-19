import { describe, expect, it } from "vitest";
import { APP_STORE_URL, loginFor, PLAY_URL, storeLinks } from "./site";

describe("store links", () => {
  it("sends each phone to its own store and shows both on a computer", () => {
    expect(storeLinks({ platform: "ios", native: false }).map((l) => l.href)).toEqual([
      APP_STORE_URL,
    ]);
    expect(storeLinks({ platform: "android", native: false }).map((l) => l.href)).toEqual([
      PLAY_URL,
    ]);
    expect(storeLinks({ platform: "other", native: false }).map((l) => l.id)).toEqual([
      "apple",
      "google",
    ]);
  });
  it("shows no store links inside the store apps", () => {
    expect(storeLinks({ platform: "ios", native: true })).toEqual([]);
    expect(storeLinks({ platform: "android", native: true })).toEqual([]);
  });
  it("points at the real apps", () => {
    expect(APP_STORE_URL).toContain("id6840020970");
    expect(PLAY_URL).toContain("com.ceritaproject.mijnapp");
    expect(loginFor("ouder")).toBe("https://app.ceritaproject.nl/auth?rol=ouder");
  });
});

describe("ceritastudio.nl", () => {
  it("recognises the CeritaStudio address", async () => {
    const { isStudioHost, studioSignup } = await import("./site");
    expect(isStudioHost("ceritastudio.nl")).toBe(true);
    expect(isStudioHost("WWW.ceritastudio.nl:443")).toBe(true);
    expect(isStudioHost("app.ceritaproject.nl")).toBe(false);
    expect(isStudioHost(null)).toBe(false);
    expect(studioSignup("org")).toBe("/studio-aanmelden?kant=org");
  });
});
