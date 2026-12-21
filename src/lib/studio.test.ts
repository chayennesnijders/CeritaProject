import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ageFits,
  agreementProblem,
  MIN_HOURLY,
  minHourly,
  PAY_TYPES,
  PAY_WHEN,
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

const sql = readFileSync("supabase/update-93-ceritastudio.sql", "utf8");
const sql94 = readFileSync("supabase/update-94-ceritastudio-afspraken.sql", "utf8");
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
  pay_hours: null,
  pay_when: "na_afloop",
  cancel_terms: "",
  skills: ["video", "montage"],
  youth_goals: ["zichtbaar"],
  youth_link: "Jongeren laten zien hoe zij onze jongerenactiviteiten beleven.",
};

describe("CeritaStudio", () => {
  it("uses the same ids as the database", () => {
    expect(sql94).toContain(`ARRAY[${list(CATEGORIES)}]`);
    expect(sql).toContain(`ARRAY[${list(YOUTH_GOALS)}]`);
    expect(sql94).toContain(`kind IN (${list(ORG_KINDS)})`);
    expect(sql94).toContain(`pay_type IN (${list(PAY_TYPES)})`);
    expect(sql94).toContain(`pay_when IN (${list(PAY_WHEN)})`);
    expect(sql94).toContain(
      `'${JSON.stringify(MIN_HOURLY).replace(/,/g, ", ").replace(/:/g, ": ")}'::jsonb`,
    );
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
    const org = {
      name: "Fotostudio",
      kind: "creator",
      city: "Utrecht",
      province: "Utrecht",
      website: "",
      about: "Een fotostudio in Utrecht.",
      youth_goals: ["kansen"],
      youth_link: "We vinden jongeren leuk",
      rules_ok: true,
    };
    expect(orgProblem(org)).toMatch(/hoe je jongeren betrekt/);
    expect(
      orgProblem({
        ...org,
        youth_link: "We geven jongeren hun eerste ervaring met fotoshoots en portfolio.",
      }),
    ).toBeNull();
    expect(orgProblem({ ...org, youth_goals: [], youth_link: "x".repeat(50) })).toMatch(/bereiken/);
  });

  it("never lets young people work for free", () => {
    expect(listingProblem(listing)).toBeNull();
    expect(listingProblem({ ...listing, pay_amount: 0 })).toMatch(/nooit gratis/);
    expect(
      listingProblem({ ...listing, pay_type: "product", pay_amount: null, pay_note: "" }),
    ).toMatch(/product/);
    expect(listingProblem({ ...listing, category: "aanbod" })).toMatch(/soort/);
    expect(listingProblem(listing, ["panel"])).toMatch(/soort/);
    expect(listingProblem({ ...listing, min_age: 16 })).toMatch(/leeftijd/);
    expect(listingProblem({ ...listing, min_age: 25, max_age: 20 })).toMatch(/leeftijd/);
    expect(ageFits(20, { min_age: 18, max_age: 21 })).toBe(true);
    expect(ageFits(22, { min_age: 18, max_age: 21 })).toBe(false);
    expect(listingProblem({ ...listing, ends_on: "2026-01-01", starts_on: "2026-02-01" })).toMatch(
      /einddatum/,
    );
  });

  it("allows four ways of paying, never below the minimum hourly wage", () => {
    expect(listingProblem({ ...listing, pay_type: "overleg", pay_amount: null })).toBeNull();
    expect(listingProblem({ ...listing, pay_type: "uur", pay_amount: 9 })).toMatch(
      /minimumuurloon/,
    );
    expect(listingProblem({ ...listing, pay_type: "uur", pay_amount: 9.56 })).toBeNull();
    expect(listingProblem({ ...listing, pay_type: "uur", pay_amount: 12, min_age: 21 })).toMatch(
      /15,29/,
    );
    expect(listingProblem({ ...listing, pay_type: "geld", pay_amount: 20, pay_hours: 3 })).toMatch(
      /minimumuurloon/,
    );
    expect(minHourly(17)).toBe(9.56);
    expect(minHourly(30)).toBe(15.29);
  });

  it("only fixes an afspraak with amount, work, payment moment and cancellation", () => {
    const a = {
      amount: 13,
      pay_type: "geld",
      pay_when: "per_week",
      work_terms: "30 minuten wandelen",
      cancel_terms: "Dag vooraf",
    };
    expect(agreementProblem(a, 24)).toBeNull();
    expect(agreementProblem({ ...a, cancel_terms: "" }, 24)).toMatch(/afzegt/);
    expect(agreementProblem({ ...a, pay_type: "uur", amount: 12 }, 24)).toMatch(/minimumuurloon/);
    expect(agreementProblem({ ...a, pay_type: "overleg" }, 24)).toMatch(/betaald/);
  });

  it("checks a young person's profile", () => {
    const t = {
      display_name: "Tim",
      city: "Utrecht",
      province: null,
      travel: "regio",
      categories: ["creators"],
      skills: ["video"],
      about: "Ik maak graag korte video's.",
      experience: "",
      availability: "weekend",
      rate_wish: "",
      rules_ok: true,
    };
    expect(talentProblem(t)).toMatch(/provincie/);
    expect(talentProblem({ ...t, travel: "online" })).toBeNull();
  });

  it("explains a match from real data and never hides anyone", () => {
    const tim = {
      categories: ["creators"],
      skills: ["video", "fotografie"],
      travel: "regio",
      province: "Utrecht",
      availability: "weekend",
      experience: "Twee jaar filmpjes gemaakt.",
    };
    const strong = matchExplain(listing, tim);
    expect(strong.level).toBe("sterk");
    expect(strong.reasons.join(" ")).toMatch(/video/);
    const far = matchExplain(listing, {
      ...tim,
      province: "Groningen",
      skills: [],
      categories: [],
      experience: "",
    });
    expect(far.level).toBe("weinig");
    expect(far.unsure.length).toBeGreaterThan(0);
    expect(
      matchExplain({ ...listing, where_mode: "online" }, { ...tim, travel: "online" }).reasons,
    ).toContain("Kan online of vanuit huis werken.");
  });

  it("tidies skills and links", () => {
    expect(parseSkills("Video, video; TikTok\nx")).toEqual(["video", "tiktok"]);
    expect(parseLinks("https://tiktok.com/@tim nope http://a.nl https://x.nl")).toEqual([
      "https://tiktok.com/@tim",
      "https://x.nl",
    ]);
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
