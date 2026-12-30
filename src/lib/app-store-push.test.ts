import { describe, expect, it } from "vitest";
import { APP_STORE_PUSH, appStorePushTargets } from "./app-store-push";

describe("appStorePushTargets", () => {
  it("only reaches Apple web users without the store app", () => {
    const tokens = [
      { user_id: "a", token: "web1" },
      { user_id: "b", token: "web2" },
      { user_id: "b", token: "apns:x" },
      { user_id: "c", token: "web3" },
      { user_id: "d", token: "web4" },
      { user_id: "a", token: "web5" },
    ];
    const platforms = new Map([
      ["a", "iphone-beginscherm"],
      ["b", "iphone-beginscherm"],
      ["c", "android-browser"],
      ["d", "iphone-app"],
    ]);
    expect(appStorePushTargets(tokens, platforms)).toEqual(["a"]);
  });
  it("keeps the lock screen short", () => {
    expect(APP_STORE_PUSH.body.length).toBeLessThan(100);
  });
});
