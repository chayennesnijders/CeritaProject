import { describe, expect, it } from "vitest";
import {
  assessThuisSafety,
  childAgesText,
  followUpCandidate,
  parseThuisReply,
} from "./cerita-thuis";

describe("Cerita Thuis", () => {
  it("turns app codes for parents into buttons and ignores the young people's pages", () => {
    const r = parseThuisReply(
      "[[veilig]]Probeer dit eens. [[app:rust]] [[app:community]]\nKEUZES: Ja | Nee",
    );
    expect(r.links).toEqual(["rust"]);
    expect(r.choices).toEqual(["Ja", "Nee"]);
    expect(r.safety).toBe(true);
    expect(r.text).toBe("Probeer dit eens.");
  });
  it("notices danger said from a parent's side", () => {
    expect(assessThuisSafety("Mijn dochter zegt dat ze niet meer wil leven", null)).toBe("zorg");
    expect(assessThuisSafety("ik ben bang dat ik hem iets aandoe", null)).toBe("zorg");
    expect(assessThuisSafety("mijn zoon wordt geslagen door zijn oom", null)).toBe("zorg");
    expect(assessThuisSafety("mijn kind luistert niet en alles wordt discussie", null)).toBe(
      "none",
    );
    expect(assessThuisSafety("gewoon", "acuut")).toBe("acuut");
  });
  it("sends only age groups, in plain words", () => {
    expect(childAgesText(["13-15", "4-9"])).toBe(
      "4–9 jaar (basisschoolkind) en 13–15 jaar (jonge tiener)",
    );
    expect(childAgesText([])).toBe("");
  });
  it("comes back to a conversation after a few days, once", () => {
    const now = Date.parse("2026-12-23T12:00:00Z");
    const day = 86_400_000;
    const at = (d: number) => new Date(now - d * day).toISOString();
    expect(followUpCandidate([{ updated_at: at(1), followed_up_at: null }], now)).toBeNull();
    expect(followUpCandidate([{ updated_at: at(3), followed_up_at: null }], now)).not.toBeNull();
    expect(followUpCandidate([{ updated_at: at(3), followed_up_at: at(1) }], now)).toBeNull();
    expect(followUpCandidate([{ updated_at: at(20), followed_up_at: null }], now)).toBeNull();
  });
});
