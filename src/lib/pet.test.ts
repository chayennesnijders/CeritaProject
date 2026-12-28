import { describe, it, expect } from "vitest";
import { levelFor, moodFor } from "./pet";

describe("virtueel diertje", () => {
  it("level groeit per 50 XP", () => {
    expect(levelFor(0).level).toBe(1);
    expect(levelFor(49).level).toBe(1);
    expect(levelFor(50).level).toBe(2);
  });
  it("een dag overslaan geeft geen negatieve stemming", () => {
    expect(moodFor(0)).toBe("Rust lekker uit 😴");
  });
});

import { BACKGROUNDS, OUTFITS, PET_COLORS, PET_SPECIES, colorsFor, colouredLook, isUnlocked, outfitsFor, unlocksAt, unlocksFor } from "./pet";
describe("upgrades", () => {
  it("level 1 heeft alleen de basis", () => {
    const all = [...BACKGROUNDS, ...OUTFITS].filter((i) => isUnlocked(i, 1)).map((i) => i.id);
    expect(all).toEqual(["kamer", "geen"]);
  });
  it("bij level 2 komen er dingen bij", () => {
    expect(unlocksAt(2).map((i) => i.id)).toEqual(["tuin", "strik", "mint", "memory"]);
  });
});

import { extraPetSlots } from "./pet";
describe("verzameling", () => {
  it("nieuw diertje bij level 3 en 5", () => {
    expect(extraPetSlots(1)).toBe(0);
    expect(extraPetSlots(2)).toBe(0);
    expect(extraPetSlots(3)).toBe(1);
    expect(extraPetSlots(5)).toBe(2);
  });
});

import { petDay, careUnlocked, todoPopupKey, shouldAutoOpenTodoPopup } from "./pet";
import { describe as d2, it as i2, expect as e2 } from "vitest";
d2("dagelijkse refresh om 07:00", () => {
  i2("06:59 Amsterdam telt nog als gisteren", () => {
    e2(petDay(new Date("2026-10-16T04:59:00Z"))).toBe("2026-10-15"); // 06:59 CEST
  });
  i2("07:00 Amsterdam start een nieuwe dag", () => {
    e2(petDay(new Date("2026-10-16T05:00:00Z"))).toBe("2026-10-16");
  });
  i2("verzorgen pas na minstens één taak", () => {
    e2(careUnlocked(0)).toBe(false);
    e2(careUnlocked(1)).toBe(true);
  });
  i2("popupje popt vanzelf op als er nog niets ingevuld is", () => {
    e2(shouldAutoOpenTodoPopup(0, false)).toBe(true);
    e2(shouldAutoOpenTodoPopup(1, false)).toBe(false);
    e2(shouldAutoOpenTodoPopup(0, true)).toBe(false);
  });
  i2("popupje onthoudt per diertje en per dag", () => {
    e2(todoPopupKey("main", "2026-10-15")).toBe("cerita-todo-popup-main-2026-10-15");
    e2(todoPopupKey("main", "2026-10-15")).not.toBe(todoPopupKey("main", "2026-10-16"));
    e2(todoPopupKey("main", "2026-10-15")).not.toBe(todoPopupKey("abc-123", "2026-10-15"));
  });
});

describe("pet colours and species", () => {
  it("keeps the species' look for 'eigen' and colours body and belly otherwise", () => {
    const base = { body: "#111111", belly: "#222222", ear: "#333333" };
    expect(colouredLook(base, "eigen")).toEqual(base);
    expect(colouredLook(base, undefined)).toEqual(base);
    expect(colouredLook(base, "onbekend")).toEqual(base);
    const pink = colouredLook(base, "roze");
    expect(pink.ear).toBe("#333333");
    expect(pink.body).not.toBe(base.body);
  });
  it("has four free colours and unique ids, and the new species", () => {
    expect(PET_COLORS.filter((c) => c.level === 1)).toHaveLength(4);
    expect(new Set(PET_COLORS.map((c) => c.id)).size).toBe(PET_COLORS.length);
    expect(PET_SPECIES.map((s) => s.id)).toEqual(expect.arrayContaining(["vos", "muis", "hamster", "eenhoorn"]));
  });
});

describe("new things with every new pet", () => {
  it("gives the second and third pet their own outfits and colours, then takes turns", () => {
    const ids = (l: { id: string }[]) => l.map((i) => i.id).filter((id) => id !== "geen" && id !== "eigen");
    const a = ids(outfitsFor(0));
    const b = ids(outfitsFor(1));
    const c = ids(outfitsFor(2));
    expect(b.some((id) => a.includes(id))).toBe(false);
    expect(c.some((id) => a.includes(id) || b.includes(id))).toBe(false);
    expect(ids(colorsFor(1)).some((id) => ids(colorsFor(0)).includes(id))).toBe(false);
    expect(outfitsFor(3)).toBe(outfitsFor(0));
    expect(unlocksFor(1, 3).map((i) => i.id)).toEqual(expect.arrayContaining(["koptelefoon", "bes"]));
    expect(unlocksFor(0, 2).map((i) => i.id)).toEqual(unlocksAt(2).map((i) => i.id));
  });
  it("colours from any set still colour the pet", () => {
    const base = { body: "#111111", belly: "#222222", ear: "#333333" };
    expect(colouredLook(base, "aqua").body).not.toBe(base.body);
    expect(colouredLook(base, "kers").body).not.toBe(base.body);
  });
});

describe("ambassador rewards for the pet", () => {
  it("are not unlocked by the pet's level, and the glitter colour recolours the pet", async () => {
    const { AMBASSADOR_OUTFIT, AMBASSADOR_COLOR, isExclusive, isUnlocked, colouredLook, outfitsFor, colorsFor } = await import("./pet");
    expect(isUnlocked(AMBASSADOR_OUTFIT, 20)).toBe(false);
    expect(isExclusive("ambassadeur") && isExclusive("cerita")).toBe(true);
    expect(outfitsFor(0).some((o) => o.id === "ambassadeur")).toBe(false);
    expect(colorsFor(0).some((c) => c.id === "cerita")).toBe(false);
    expect(colouredLook({ body: "#000000", belly: "#111111", ear: "#222222" }, "cerita").body).toBe(AMBASSADOR_COLOR.body);
  });
});

import { carryOverTodos } from "./pet";
d2("daglijstje komt terug", () => {
  i2("neemt de taken van de laatste dag mee als vandaag nog leeg is", () => {
    const todos = [
      { list_id: "a", title: "Tanden poetsen", todo_date: "2026-12-26" },
      { list_id: "a", title: "Water drinken", todo_date: "2026-12-27" },
      { list_id: "a", title: "Wandelen", todo_date: "2026-12-27" },
      { list_id: "b", title: "Huiswerk", todo_date: "2026-12-28" },
    ];
    e2(carryOverTodos(["a", "b", "c"], todos, "2026-12-28")).toEqual([
      { list_id: "a", title: "Water drinken" },
      { list_id: "a", title: "Wandelen" },
    ]);
  });
  i2("doet niets als vandaag al gevuld is", () => {
    e2(carryOverTodos(["a"], [{ list_id: "a", title: "x", todo_date: "2026-12-28" }], "2026-12-28")).toEqual([]);
  });
});
