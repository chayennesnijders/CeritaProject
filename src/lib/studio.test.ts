import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ageFits,
  ageOn,
  CATEGORIES,
  controlNumbers,
  listingProblem,
  matchExplain,
  ORG_KINDS,
  orgProblem,
  parseLinks,
  parseSkills,
  studioFee,
  talentAgeOk,
  talentProblem,
  YOUTH_GOALS,
  YOUTH_LINK_MIN,
  type ListingForm,
} from "./studio";

const sql = readFileSync(new URL("../../supabase/update-93-ceritastudio.sql", import.meta.url), "utf8");
const list = (ids: readonly { id: string }[]) => ids.map((x) => `'${x.id}'`).join(", ");

const listing: ListingForm = {
  category: "creators",
  title: "Campagnevideo met jongeren",
  description: "We zoeken jongeren die een korte campagnevideo willen maken.",
  tasks: "Filmen en monteren",
  for_whom: "",
  where_mode: "locatie",
  city: "Utrecht",
  province: "Utrecht",
  starts_on: null,
  ends_on: null,
  spots: 2,
  min_age: 18,
  max_age: 27,
  pay_type: "geld",
  pay_amount: 150,
  pay_note: "",
  skills: ["video", "montage"],
  youth_goals: ["zichtbaar"],
  youth_link: "Jongeren laten zien hoe zij onze jongerenactiviteiten beleven.",
};

describe("CeritaStudio", () => {
  it("uses the same ids as the database", () => {
    expect(sql).toContain(`ARRAY[${list(CATEGORIES)}]`);
    expect(sql).toContain(`ARRAY[${list(YOUTH_GOALS)}]`);
    expect(sql).toContain(`kind IN (${list(ORG_KINDS)})`);
    expect(sql).toContain(`length(btrim(NEW.youth_link)) < ${YOUTH_LINK_MIN}`);
    expect(sql).toContain("IF age < 18 THEN");
    expect(sql).toContain("IF age > 27 THEN");
    expect(sql).toContain("min_age int NOT NULL DEFAULT 18 CHECK (min_age BETWEEN 18 AND 27)");
  });

  it("only lets young people from 18 to 27 in", () => {
    const today = new Date("2026-12-19");
    expect(ageOn("2008-12-19", today)).toBe(18);
    expect(talentAgeOk("2008-12-20", today)).toBe(false);
    expect(talentAgeOk("2008-12-19", today)).toBe(true);
    expect(talentAgeOk("1999-01-01", today)).toBe(true);
    expect(talentAgeOk("1998-12-01", today)).toBe(false);
  });

  it("asks for a real link with young people", () => {
    const org = { name: "Fotostudio", kind: "creator", city: "Utrecht", province: "Utrecht", website: "", about: "Een fotostudio in Utrecht.", youth_goals: ["kansen"], youth_link: "We vinden jongeren leuk", rules_ok: true };
    expect(orgProblem(org)).toMatch(/hoe je jongeren betrekt/);
    expect(orgProblem({ ...org, youth_link: "We geven jongeren hun eerste ervaring met fotoshoots en portfolio." })).toBeNull();
    expect(orgProblem({ ...org, youth_goals: [], youth_link: "x".repeat(50) })).toMatch(/bereiken/);
  });

  it("never lets young people work for free", () => {
    expect(listingProblem(listing)).toBeNull();
    expect(listingProblem({ ...listing, pay_amount: 0 })).toMatch(/nooit gratis/);
    expect(listingProblem({ ...listing, pay_type: "product", pay_amount: null, pay_note: "" })).toMatch(/product/);
    expect(listingProblem({ ...listing, category: "aanbod" })).toMatch(/soort/);
    expect(listingProblem(listing, ["panel"])).toMatch(/soort/);
    expect(listingProblem({ ...listing, min_age: 16 })).toMatch(/leeftijd/);
    expect(listingProblem({ ...listing, min_age: 25, max_age: 20 })).toMatch(/leeftijd/);
    expect(ageFits(20, { min_age: 18, max_age: 21 })).toBe(true);
    expect(ageFits(22, { min_age: 18, max_age: 21 })).toBe(false);
    expect(listingProblem({ ...listing, ends_on: "2026-01-01", starts_on: "2026-02-01" })).toMatch(/einddatum/);
  });

  it("checks a young person's profile", () => {
    const t = { display_name: "Tim", city: "Utrecht", province: null, travel: "regio", categories: ["creators"], skills: ["video"], about: "Ik maak graag korte video's.", experience: "", availability: "weekend", rate_wish: "", rules_ok: true };
    expect(talentProblem(t)).toMatch(/provincie/);
    expect(talentProblem({ ...t, travel: "online" })).toBeNull();
  });

  it("explains a match from real data and never hides anyone", () => {
    const tim = { categories: ["creators"], skills: ["video", "fotografie"], travel: "regio", province: "Utrecht", availability: "weekend", experience: "Twee jaar filmpjes gemaakt." };
    const strong = matchExplain(listing, tim);
    expect(strong.level).toBe("sterk");
    expect(strong.reasons.join(" ")).toMatch(/video/);
    const far = matchExplain(listing, { ...tim, province: "Groningen", skills: [], categories: [], experience: "" });
    expect(far.level).toBe("weinig");
    expect(far.unsure.length).toBeGreaterThan(0);
    expect(matchExplain({ ...listing, where_mode: "online" }, { ...tim, travel: "online" }).reasons).toContain("Kan online of vanuit huis werken.");
  });

  it("tidies skills and links", () => {
    expect(parseSkills("Video, video; TikTok\nx")).toEqual(["video", "tiktok"]);
    expect(parseLinks("https://tiktok.com/@tim nope http://a.nl https://x.nl")).toEqual(["https://tiktok.com/@tim", "https://x.nl"]);
  });

  it("works out the fee and the control centre numbers", () => {
    expect(studioFee(150, 15)).toBe(22.5);
    expect(
      controlNumbers({
        orgs: [{ status: "wacht" }, { status: "goedgekeurd" }],
        talents: [{ status: "wacht" }, { status: "wacht" }],
        listings: [{ status: "wacht" }, { status: "open" }],
        matches: [{ status: "afgerond" }, { status: "voorgesteld" }],
      }),
    ).toEqual({ aanvragen: 2, profielen: 2, actief: 1, afgerond: 1, bevestigen: 1 });
  });
});
