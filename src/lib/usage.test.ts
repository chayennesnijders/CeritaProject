import { describe, expect, it } from "vitest";
import { isLittleUsed, rankFeatures, topUses, type UsageFeature } from "./usage";

const f = (key: string, users: number, actions = users): UsageFeature => ({
  key,
  label: key,
  emoji: key[0]!,
  users,
  actions,
  private: false,
});

describe("usage", () => {
  it("ranks by members, then by actions", () => {
    expect(rankFeatures([f("a", 1), f("b", 5), f("c", 5, 9)]).map((x) => x.key)).toEqual([
      "c",
      "b",
      "a",
    ]);
  });

  it("calls a feature little used only when hardly anyone used it", () => {
    expect(isLittleUsed(f("a", 0), 20)).toBe(true);
    expect(isLittleUsed(f("a", 2), 40)).toBe(true);
    expect(isLittleUsed(f("a", 2), 10)).toBe(false);
    expect(isLittleUsed(f("a", 8), 40)).toBe(false);
    expect(isLittleUsed(f("a", 0), 0)).toBe(false);
  });

  it("shows a person's most used features, never unknown or private keys", () => {
    const person = {
      id: "1",
      name: "S",
      age_group: null,
      soort: "jongere",
      dagen: 2,
      laatst: null,
      what: { lezen: 3, chat: 7, dagboek: 9 },
      total: 19,
    };
    expect(topUses(person, [f("lezen", 1), f("chat", 1)]).map((x) => x.n)).toEqual([7, 3]);
  });
});

describe("retired parts", () => {
  it("leaves voting on stories and old group replies out of the overview", async () => {
    const { rankFeatures } = await import("./usage");
    const f = (key: string, users: number) => ({
      key,
      label: key,
      emoji: "",
      users,
      actions: users,
      private: false,
    });
    const keys = rankFeatures([f("stemmen", 9), f("reacties", 8), f("polls", 1)] as never).map(
      (x) => x.key,
    );
    expect(keys).toEqual(["polls"]);
  });
});
