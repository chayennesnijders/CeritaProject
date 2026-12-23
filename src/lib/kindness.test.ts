import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { censor, isMean, MASK, MEAN_ALTERNATION } from "./kindness";

describe("kindness filter", () => {
  it("hides mean words but leaves normal words alone", () => {
    expect(censor("je bent een klootzak")).toBe(`je bent een ${MASK}`);
    expect(censor("Ga toch DOOD")).toBe(MASK);
    expect(censor("wat een kut dag")).toBe(`wat een ${MASK} dag`);
    expect(isMean("mijn moeder heeft kanker")).toBe(false);
    expect(isMean("wat een klote dag")).toBe(false);
    expect(isMean("ik woon in Kuttekoven? nee, in Utrecht")).toBe(false);
    expect(isMean("een eikeltje van de boom")).toBe(false);
    expect(isMean("Lulu is mijn hond")).toBe(false);
    expect(isMean("mijn hond is vies na het wandelen")).toBe(false);
    expect(isMean("we zagen een aap in de dierentuin")).toBe(false);
  });
  it("hides curses and hurtful phrases", () => {
    for (const t of [
      "kut",
      "tyfus",
      "bitch",
      "krijg de kanker",
      "krijg toch kanker",
      "kankerlijer",
      "kanker op",
      "Kanker op jij",
      "ga toch kanker op",
      "kk lelijk",
      "je bent lelijk",
      "jij bent echt zo lelijk",
      "houd je bek",
      "hou je kanker bek",
      "wat ben jij lelijk",
      "rot op",
      "tyfushoer",
      "Loser",
      "Hjb",
      "Vieze hond",
      "Flikkertje",
      "vuile rat",
      "jij stomme aap",
      "mongooltje",
    ])
      expect(isMean(t), t).toBe(true);
    expect(censor("houd je bek nou")).toBe(`${MASK} nou`);
    expect(censor("je bent lelijk")).toBe(MASK);
  });
  it("leaves talk about illness and kind words alone", () => {
    for (const t of [
      "mijn moeder heeft kanker",
      "Mijn oma kreeg kanker op haar 60ste",
      "mijn broertje is een kankerkind en heel dapper",
      "kanker kind zijn is zwaar",
      "kanker is echt heel erg",
      "ik loop mee voor kankeronderzoek",
      "hou je kop erbij",
      "je bent lief",
      "je bent echt goed bezig",
      "wat ben jij grappig",
    ])
      expect(isMean(t), t).toBe(false);
  });
  it("uses the same words as the database", () => {
    const sql = readFileSync("supabase/update-103-meer-scheldwoorden.sql", "utf8");
    expect(sql).toContain(MEAN_ALTERNATION);
  });
});
