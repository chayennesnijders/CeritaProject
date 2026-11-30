import { describe, expect, it } from "vitest";
import { MAX_SIGNUP_PUSHES, signupPushes } from "./admin-news";

describe("signupPushes", () => {
  it("gives every sign-up its own push with its number", () => {
    const p = signupPushes([{ name: "Noor" }], [{ kind: "jongere" }], {
      members: 120,
      waitlist: 300,
    });
    expect(p).toEqual([
      { title: "🎉 Nieuwe aanmelding!", body: "Noor doet mee. Lid nummer 120 💛" },
      {
        title: "🎉 Nieuw op de wachtlijst!",
        body: "Een jongere wil erbij. Nummer 300 op de wachtlijst ✨",
      },
    ]);
  });
  it("numbers several sign-ups in order", () => {
    const p = signupPushes([{ name: "A" }, { name: "B" }], [], { members: 10, waitlist: 0 });
    expect(p.map((x) => x.body)).toEqual([
      "A doet mee. Lid nummer 9 💛",
      "B doet mee. Lid nummer 10 💛",
    ]);
  });
  it("sums up a busy moment in one push", () => {
    const many = Array.from({ length: MAX_SIGNUP_PUSHES + 1 }, (_, i) => ({ name: `L${i}` }));
    const p = signupPushes(many, [{ kind: "ouder" }], { members: 50, waitlist: 9 });
    expect(p).toHaveLength(1);
    expect(p[0]!.title).toBe("🎉 5 nieuwe aanmeldingen!");
    expect(p[0]!.body).toBe("4 nieuwe leden en 1 op de wachtlijst. Nu 50 leden 💛");
  });
  it("sends nothing when nobody signed up", () => {
    expect(signupPushes([], [], { members: 5, waitlist: 5 })).toEqual([]);
  });
});
