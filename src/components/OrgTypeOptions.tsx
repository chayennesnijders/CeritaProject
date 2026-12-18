import { MARKETS, orgTypesForMarket, type Market } from "@/lib/partner";

/** The kinds of organisation for the lesson packages as <option>s, grouped by the two markets. */
export function OrgTypeOptions() {
  return (
    <>
      <option value="">Kies…</option>
      {(Object.keys(MARKETS) as Market[]).map((m) => (
        <optgroup key={m} label={`${MARKETS[m].emoji} ${MARKETS[m].label}`}>
          {orgTypesForMarket(m).map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}
