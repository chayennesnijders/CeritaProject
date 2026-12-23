import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  FORUM_CATEGORIES,
  FORUM_RULES,
  forumAuthor,
  forumWarnings,
  replyProblem,
  topicProblem,
} from "./parent-forum";
import { CHILD_BANDS } from "./child-age";

const sql = readFileSync("supabase/update-107-ouderforum.sql", "utf8");

describe("parents' forum", () => {
  it("uses the same categories and ages as the database", () => {
    for (const c of FORUM_CATEGORIES) expect(sql).toContain(`'${c.id}'`);
    const dbCats = sql.match(/category IN \(([^)]*)\)/)![1]!.match(/'[^']+'/g)!;
    expect(dbCats).toHaveLength(FORUM_CATEGORIES.length);
    for (const b of CHILD_BANDS) expect(sql).toContain(`'${b.id}'`);
  });
  it("keeps young people out: only parents, young parents of 18+ and admins", () => {
    expect(sql).toMatch(
      /also_parent, false\) AND p\.birthdate IS NOT NULL AND p\.birthdate <= current_date - interval '18 years'/,
    );
    expect(sql).toContain("REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated");
  });
  it("hides mean words with the shared censor()", () => {
    expect(sql).toContain("public.censor(btrim(NEW.body))");
  });
  it("tells parents plainly that there is no chat and who can see an anonymous post", () => {
    expect(FORUM_RULES.join(" ")).toContain("geen chat");
    expect(FORUM_RULES.join(" ")).toContain("Bij een melding kan het team zien wie het plaatste");
    expect(FORUM_RULES.join(" ")).toContain("Veilig Thuis");
  });
  it("checks a new topic", () => {
    expect(topicProblem({ category: "x", title: "Hallo", body: "tekst" })).toBe(
      "Kies een onderwerp.",
    );
    expect(topicProblem({ category: "pubers", title: "Hi", body: "tekst" })).toContain("titel");
    expect(topicProblem({ category: "pubers", title: "Slapen lukt niet", body: "   " })).toContain(
      "Schrijf",
    );
    expect(
      topicProblem({ category: "slapen", title: "Slapen lukt niet", body: "Wie herkent dit?" }),
    ).toBeNull();
    expect(replyProblem("")).not.toBeNull();
    expect(replyProblem("Herkenbaar!")).toBeNull();
  });
  it("warns gently about mean words and contact details, without blocking ordinary stories", () => {
    expect(forumWarnings("Mijn zoon is soms boos en dan zegt hij dat ik een loser ben")).toEqual([
      "mean",
    ]);
    expect(forumWarnings("App me even op 0612345678")).toEqual(["contact"]);
    expect(forumWarnings("Zullen we afspreken?")).toEqual(["contact"]);
    expect(forumWarnings("Mijn dochter zit de hele dag op Snapchat, herkenbaar?")).toEqual([
      "contact",
    ]);
    expect(forumWarnings("Hoe gaan jullie om met huiswerk en ruzie?")).toEqual([]);
  });
  it("shows no name for anonymous posts", () => {
    expect(forumAuthor(null)).toBe("Anonieme ouder");
    expect(forumAuthor("Anna")).toBe("Anna");
  });
});
