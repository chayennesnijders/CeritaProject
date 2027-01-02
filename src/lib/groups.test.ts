import { describe, expect, it } from "vitest";
import { followPushTargets, groupFormError, otherBandGroups, visibleGroups } from "./groups";

// De groepen zoals ze nu in de database staan.
const GROUPS = [
  { name: "Creatief hoekje", age_group: "junior" },
  { name: "Schoolstress", age_group: "junior" },
  { name: "Vriendschap", age_group: "junior" },
  { name: "Eerste baan", age_group: "senior" },
  { name: "Mentale gezondheid", age_group: "senior" },
  { name: "Schrijversclub", age_group: "senior" },
  { name: "Op jezelf wonen", age_group: "adult" },
  { name: "Werk & studie", age_group: "adult" },
];

const names = (rows: { name: string }[]) => rows.map((r) => r.name).sort();

describe("visibleGroups", () => {
  it("een 16-25 lid ziet alleen de senior-groepen", () => {
    expect(names(visibleGroups(GROUPS, { ageGroup: "senior" }))).toEqual([
      "Eerste baan",
      "Mentale gezondheid",
      "Schrijversclub",
    ]);
  });

  it("een 12-15 lid ziet alleen de junior-groepen", () => {
    expect(names(visibleGroups(GROUPS, { ageGroup: "junior" }))).toEqual([
      "Creatief hoekje",
      "Schoolstress",
      "Vriendschap",
    ]);
  });

  it("een 26-27 lid ziet alleen de adult-groepen", () => {
    expect(names(visibleGroups(GROUPS, { ageGroup: "adult" }))).toEqual([
      "Op jezelf wonen",
      "Werk & studie",
    ]);
  });

  it("zonder geboortedatum is er niets te zien", () => {
    expect(visibleGroups(GROUPS, {})).toEqual([]);
    expect(visibleGroups(GROUPS, { ageGroup: null })).toEqual([]);
  });

  it("een beheerder ziet standaard ook alleen de eigen leeftijdsgroep", () => {
    expect(names(visibleGroups(GROUPS, { ageGroup: "senior", isAdmin: true }))).toHaveLength(3);
  });

  it("een beheerder die het expliciet kiest, ziet alle groepen", () => {
    expect(
      visibleGroups(GROUPS, { ageGroup: "senior", isAdmin: true, showAll: true }),
    ).toHaveLength(8);
  });

  it("een gewoon lid kan met showAll niet naar andere groepen", () => {
    expect(
      visibleGroups(GROUPS, { ageGroup: "senior", isAdmin: false, showAll: true }),
    ).toHaveLength(3);
  });
});

describe("otherBandGroups", () => {
  it("toont de groepen die buiten de eigen band vallen", () => {
    expect(otherBandGroups(GROUPS, { ageGroup: "senior" })).toHaveLength(5);
  });

  it("zijn alle groepen 'anders' zonder geboortedatum", () => {
    expect(otherBandGroups(GROUPS, {})).toHaveLength(8);
  });
});

import { groupsByBand, parseMentions, splitMentions } from "./groups";
describe("groupsByBand", () => {
  it("zet bands in vaste volgorde en laat lege bands weg", () => {
    const rows = [
      { name: "Op jezelf wonen", age_group: "adult" },
      { name: "Schoolstress", age_group: "junior" },
    ];
    expect(groupsByBand(rows).map((x) => x.band)).toEqual(["junior", "adult"]);
    expect(groupsByBand(GROUPS).map((x) => `${x.band}:${x.groups.length}`)).toEqual([
      "junior:3",
      "senior:3",
      "adult:2",
    ]);
  });
});

const MEMBERS = [
  { user_id: "u1", display_name: "Chayenne", username: "chay" },
  { user_id: "u2", display_name: "Xai Rich", username: "xaidrich" },
  { user_id: "u3", display_name: "Noekie", username: null },
];

describe("parseMentions", () => {
  it("herkent een gebruikersnaam met @", () => {
    expect(parseMentions("hoi @chay hoe is het?", MEMBERS)).toEqual(["u1"]);
  });

  it("herkent een naam met spaties als die aan elkaar wordt getypt", () => {
    expect(parseMentions("@XaiRich kom je?", MEMBERS)).toEqual(["u2"]);
  });

  it("werkt ook op naam zonder gebruikersnaam", () => {
    expect(parseMentions("@noekie!", MEMBERS)).toEqual(["u3"]);
  });

  it("negeert onbekende namen en telt dubbeles maar een keer", () => {
    expect(parseMentions("@chay @chay @niemand", MEMBERS)).toEqual(["u1"]);
  });
});

describe("splitMentions", () => {
  it("splitst tekst en vermeldingen", () => {
    expect(splitMentions("hoi @chay!")).toEqual([
      { text: "hoi ", mention: false },
      { text: "@chay", mention: true },
      { text: "!", mention: false },
    ]);
  });
});

describe("eigen groep maken", () => {
  it("checks the name and description like the database does", () => {
    expect(groupFormError("ab", "")).toContain("minstens 3");
    expect(groupFormError("x".repeat(41), "")).toContain("maximaal 40");
    expect(groupFormError("Gamers", "y".repeat(141))).toContain("140");
    expect(groupFormError("  Gamers  ", "Samen gamen")).toBeNull();
  });
});

import { mentionPushTargets } from "./groups";
describe("mentionPushTargets", () => {
  it("notifies at most 3 tagged people and never the writer", () => {
    expect(mentionPushTargets(["me", "a", "b", "c", "d", "e"], "me")).toEqual(["a", "b", "c"]);
    expect(mentionPushTargets(null, "me")).toEqual([]);
  });
});

describe("followPushTargets", () => {
  const prefs = [
    { user_id: "a", notify_all: true, muted: false },
    { user_id: "b", notify_all: true, muted: true },
    { user_id: "c", notify_all: false, muted: false },
    { user_id: "d", notify_all: true, muted: false },
    { user_id: "e", notify_all: true, muted: false },
    { user_id: "w", notify_all: true, muted: false },
  ];
  it("only notifies members who chose it themselves, never the writer or twice", () => {
    expect(followPushTargets(prefs, ["a", "b", "c", "d", "w"], "w", ["d"])).toEqual(["a"]);
  });
  it("skips people who left the group", () => {
    expect(followPushTargets(prefs, ["w"], "w", [])).toEqual([]);
  });
});

import { visibleGroups as vg2 } from "./groups";
describe("coach in alle groepen", () => {
  it("ziet de groepen van alle leeftijden, gewone leden niet", () => {
    const gs = [{ age_group: "junior" }, { age_group: "senior" }, { age_group: "adult" }];
    expect(vg2(gs, { ageGroup: "adult", allBands: true })).toHaveLength(3);
    expect(vg2(gs, { ageGroup: "junior" })).toHaveLength(1);
  });
});

describe("group list filter", () => {
  it("searches, filters on unread (most first) and on own groups", async () => {
    const { filterGroupList } = await import("./groups");
    const gs = [
      { id: "a", name: "Gamen", description: "Samen spelen" },
      { id: "b", name: "Muziek", description: "Rap en pop" },
      { id: "c", name: "Café praat", description: null },
    ];
    const base = { query: "", unread: { a: 1, b: 5 }, mine: new Set(["a", "c"]) };
    expect(filterGroupList(gs, { ...base, filter: "alle" }).map((g) => g.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(filterGroupList(gs, { ...base, filter: "ongelezen" }).map((g) => g.id)).toEqual([
      "b",
      "a",
    ]);
    expect(filterGroupList(gs, { ...base, filter: "mijn" }).map((g) => g.id)).toEqual(["a", "c"]);
    expect(
      filterGroupList(gs, { ...base, filter: "alle", query: "cafe" }).map((g) => g.id),
    ).toEqual(["c"]);
    expect(filterGroupList(gs, { ...base, filter: "alle", query: "RAP" }).map((g) => g.id)).toEqual(
      ["b"],
    );
  });
});

import { isQuietGroup } from "./groups";

describe("isQuietGroup", () => {
  const now = Date.parse("2027-01-10T12:00:00Z");
  it("a member's group goes after 7 days without a message", () => {
    expect(
      isQuietGroup({ created_at: "2027-01-01T10:00:00Z", last_post_at: null, byTeam: false }, now),
    ).toBe(true);
    expect(
      isQuietGroup(
        { created_at: "2026-12-01T10:00:00Z", last_post_at: "2027-01-02T11:00:00Z", byTeam: false },
        now,
      ),
    ).toBe(true);
  });
  it("stays while someone wrote in the last week, or when it is new", () => {
    expect(
      isQuietGroup(
        { created_at: "2026-12-01T10:00:00Z", last_post_at: "2027-01-05T10:00:00Z", byTeam: false },
        now,
      ),
    ).toBe(false);
    expect(
      isQuietGroup({ created_at: "2027-01-08T10:00:00Z", last_post_at: null, byTeam: false }, now),
    ).toBe(false);
  });
  it("the team's groups always stay", () => {
    expect(
      isQuietGroup({ created_at: "2026-01-01T10:00:00Z", last_post_at: null, byTeam: true }, now),
    ).toBe(false);
  });
});

import { groupFormError as formError, isMeetupGroup } from "./groups";

describe("isMeetupGroup", () => {
  it("refuses groups for meeting up or for one place", () => {
    expect(isMeetupGroup("Haarlem, IJmuiden meet up")).toBe(true);
    expect(isMeetupGroup("✨ Den Haag meetup")).toBe(true);
    expect(isMeetupGroup("Samen afspreken")).toBe(true);
    expect(isMeetupGroup("Gezellig", "we gaan elkaar ontmoeten in het echt")).toBe(true);
    expect(isMeetupGroup("Jongeren uit Noord-Holland")).toBe(true);
    expect(isMeetupGroup("Meet-up")).toBe(true);
    expect(formError("Rotterdam chill", "")).toContain("Afspreken");
  });
  it("lets ordinary groups through, also with a town inside another word", () => {
    expect(isMeetupGroup("Mentale gezondheid")).toBe(false);
    expect(isMeetupGroup("Gamers", "over games en updates")).toBe(false);
    expect(isMeetupGroup("Bossen en natuur")).toBe(false);
    expect(isMeetupGroup("Gedichten", "over liefde en verdriet")).toBe(false);
    expect(formError("Muziek", "")).toBeNull();
  });
});
