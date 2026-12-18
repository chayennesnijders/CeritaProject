import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  BRANDS,
  marketOf,
  MARKETS,
  orgTypeLabel,
  PARTNER_BRANDS,
  percentLabel,
  salePercent,
  type PartnerSettings,
} from "@/lib/partner";
import {
  CAPACITY,
  CONTACT_WAYS,
  PROVINCES,
  REACH,
  prefsProblem,
  wayLabel,
  type Prefs,
  type Reach,
} from "@/lib/assignments";

/**
 * Opdrachten in the klantenzoeker's portal (update-90): their sales preferences, and the assignments
 * they were invited for. Name and contact details only show once they accepted.
 */
export function PartnerAssignments({ uid, settings }: { uid: string; settings: PartnerSettings | null }) {
  const [editing, setEditing] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ["partner-assignments", uid],
    queryFn: async () => {
      const [p, a] = await Promise.all([
        supabase.from("partner_prefs").select("*").eq("user_id", uid).maybeSingle(),
        supabase.rpc("my_assignments"),
      ]);
      if (a.error) throw a.error;
      return { prefs: p.data, list: a.data ?? [] };
    },
  });
  if (isLoading) return <p className="text-sm text-muted-foreground">Opdrachten laden…</p>;
  if (error || !data)
    return (
      <p className="rounded-3xl bg-card p-4 text-sm shadow-soft">
        Opdrachten komen er binnenkort aan. Kijk straks nog eens!
      </p>
    );
  if (editing || !data.prefs)
    return (
      <PrefsForm
        uid={uid}
        start={data.prefs}
        first={!data.prefs}
        onDone={() => setEditing(false)}
      />
    );
  const open = data.list.filter((a) => a.invite_status === "uitgenodigd" && a.status === "open");
  const mine = data.list.filter((a) => a.mine);
  const p = data.prefs;
  return (
    <section className="space-y-3">
      <div className="rounded-3xl bg-secondary p-4 text-sm text-secondary-foreground">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold">⚙️ Mijn verkoopvoorkeuren</p>
          <button onClick={() => setEditing(true)} className="text-xs font-semibold underline">
            Wijzigen
          </button>
        </div>
        <p className="mt-1">{p.ways.map(wayLabel).join(" · ")}</p>
        <p className="text-xs">
          {REACH[p.reach as Reach]?.emoji} {REACH[p.reach as Reach]?.label}
          {p.reach === "regio" && p.province ? ` (${p.province})` : ""} ·{" "}
          {CAPACITY.find((c) => c.value === p.capacity)?.label ?? `Maximaal ${p.capacity} tegelijk`}
        </p>
      </div>

      <h2 className="text-lg">🆕 Nieuwe opdrachten</h2>
      {open.length === 0 && (
        <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
          Nu even geen nieuwe opdrachten. Zodra een school past bij jouw voorkeuren, staat hij hier.
        </p>
      )}
      {open.map((a) => (
        <OpenCard key={a.id} a={a} uid={uid} settings={settings} />
      ))}

      {mine.length > 0 && (
        <>
          <h2 className="text-lg">🤝 Mijn opdrachten</h2>
          {mine.map((a) => (
            <article key={a.id} className="space-y-1 rounded-3xl bg-card p-4 text-sm shadow-soft">
              <p className="font-semibold">{a.organisation}</p>
              <p className="text-xs text-muted-foreground">
                {orgTypeLabel(a.org_type)} · {a.city}
              </p>
              <p className="text-xs">Wil graag: {a.contact_ways.map(wayLabel).join(" · ")}</p>
              <p className="text-xs">
                👤 {a.contact_name}
                {a.contact_role ? ` (${a.contact_role})` : ""}
                {a.email && (
                  <>
                    {" · "}
                    <a className="underline" href={`mailto:${a.email}`}>
                      {a.email}
                    </a>
                  </>
                )}
                {a.phone && (
                  <>
                    {" · "}
                    <a className="underline" href={`tel:${a.phone}`}>
                      {a.phone}
                    </a>
                  </>
                )}
              </p>
              {a.question && <p className="text-xs text-muted-foreground">💬 {a.question}</p>}
              <p className="text-xs text-muted-foreground">
                Deze school staat ook bij je klanten. Neem contact op zoals zij het willen.
              </p>
            </article>
          ))}
        </>
      )}
    </section>
  );
}

type Row = {
  id: string;
  brand: string;
  org_type: string;
  city: string;
  province: string | null;
  contact_ways: string[];
  question: string | null;
};

function OpenCard({ a, uid, settings }: { a: Row; uid: string; settings: PartnerSettings | null }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const market = marketOf(a.org_type);
  async function answer(yes: boolean) {
    setBusy(true);
    const { error } = yes
      ? await supabase.rpc("accept_assignment", { _id: a.id })
      : await supabase.rpc("decline_assignment", { _id: a.id });
    setBusy(false);
    if (error) toast.error(error.message || "Dat lukte niet.");
    else toast.success(yes ? "Gelukt! De opdracht is van jou 🎉" : "Oké, we geven hem aan iemand anders.");
    void qc.invalidateQueries({ queryKey: ["partner-assignments", uid] });
    void qc.invalidateQueries({ queryKey: ["partner-portal"] });
  }
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{orgTypeLabel(a.org_type)}</p>
          <p className="text-xs text-muted-foreground">
            {a.city}
            {a.province ? ` · ${a.province}` : ""}
            {market ? ` · ${MARKETS[market].emoji} ${MARKETS[market].label}` : ""}
          </p>
        </div>
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
          Nieuw
        </span>
      </div>
      <div className="flex flex-wrap gap-1">
        {a.contact_ways.map((w) => (
          <span key={w} className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
            {wayLabel(w)}
          </span>
        ))}
      </div>
      {a.question && <p className="rounded-2xl bg-muted/60 p-2 text-xs">💬 {a.question}</p>}
      <p className="text-xs text-muted-foreground">
        💶 {percentLabel(salePercent("lead", settings))} als wij de verkoop doen,{" "}
        {percentLabel(salePercent("zelf", settings))} als jij zelf verkoopt. Van wat de school betaalt,
        zodra die heeft betaald.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button className="rounded-full" disabled={busy} onClick={() => void answer(true)}>
          Ik neem hem aan
        </Button>
        <Button variant="outline" className="rounded-full" disabled={busy} onClick={() => void answer(false)}>
          Niet voor mij
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Wie het eerst aanneemt, krijgt hem. Daarna zie je de naam en contactgegevens.
      </p>
    </article>
  );
}

function PrefsForm({
  uid,
  start,
  first,
  onDone,
}: {
  uid: string;
  start: Prefs | null;
  first: boolean;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [p, setP] = useState<Prefs>(
    start ?? { ways: [], reach: "nl", province: null, capacity: 5, brands: [...PARTNER_BRANDS] },
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const toggle = (w: string) =>
    setP({ ...p, ways: p.ways.includes(w) ? p.ways.filter((x) => x !== w) : [...p.ways, w] });
  async function save() {
    const why = prefsProblem(p);
    if (why) {
      setProblem(why);
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("partner_prefs").upsert({
      user_id: uid,
      ways: p.ways,
      reach: p.reach,
      province: p.reach === "regio" ? p.province : null,
      capacity: p.capacity,
      brands: p.brands,
      updated_at: new Date().toISOString(),
    });
    setBusy(false);
    if (error) {
      setProblem("Opslaan lukte niet. Probeer het nog eens.");
      return;
    }
    toast.success("Opgeslagen! Passende opdrachten komen nu naar jou toe.");
    void qc.invalidateQueries({ queryKey: ["partner-assignments", uid] });
    onDone();
  }
  const chip = (on: boolean) =>
    `rounded-2xl border-2 p-3 text-left text-sm font-semibold ${on ? "border-primary bg-primary/10" : "border-input"}`;
  return (
    <section className="space-y-4 rounded-3xl bg-card p-4 shadow-soft">
      <h2 className="text-lg">⚙️ Mijn verkoopvoorkeuren</h2>
      {first && (
        <p className="text-sm text-muted-foreground">
          Vertel hoe jij het liefst verkoopt. Dan sturen we je alleen opdrachten die bij je passen.
        </p>
      )}
      <fieldset>
        <legend className="text-sm font-semibold">Hoe wil je organisaties benaderen?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {CONTACT_WAYS.map((w) => (
            <button key={w.id} type="button" aria-pressed={p.ways.includes(w.id)} onClick={() => toggle(w.id)} className={chip(p.ways.includes(w.id))}>
              {p.ways.includes(w.id) ? "✓ " : ""}
              {w.emoji} {w.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold">Waar wil je opdrachten krijgen?</legend>
        <div className="mt-2 grid gap-2">
          {(Object.keys(REACH) as Reach[]).map((r) => (
            <button key={r} type="button" aria-pressed={p.reach === r} onClick={() => setP({ ...p, reach: r })} className={chip(p.reach === r)}>
              {REACH[r].emoji} {REACH[r].label}
            </button>
          ))}
        </div>
        {p.reach === "regio" && (
          <select
            value={p.province ?? ""}
            onChange={(e) => setP({ ...p, province: e.target.value || null })}
            className="mt-2 h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm"
            aria-label="Provincie"
          >
            <option value="">Kies je provincie…</option>
            {PROVINCES.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>
        )}
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold">Hoeveel opdrachten tegelijk?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {CAPACITY.map((c) => (
            <button key={c.label} type="button" aria-pressed={p.capacity === c.value} onClick={() => setP({ ...p, capacity: c.value })} className={chip(p.capacity === c.value)}>
              {c.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold">Voor welke merken?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {PARTNER_BRANDS.map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={p.brands.includes(b)}
              onClick={() =>
                setP({ ...p, brands: p.brands.includes(b) ? p.brands.filter((x) => x !== b) : [...p.brands, b] })
              }
              className={chip(p.brands.includes(b))}
            >
              {p.brands.includes(b) ? "✓ " : ""}
              {BRANDS[b].emoji} {BRANDS[b].name}
            </button>
          ))}
        </div>
      </fieldset>
      {problem && <p className="text-sm font-semibold text-destructive">{problem}</p>}
      <div className="flex gap-2">
        <Button className="flex-1 rounded-full" disabled={busy} onClick={() => void save()}>
          {busy ? "Bezig…" : "Opslaan"}
        </Button>
        {!first && (
          <Button variant="outline" className="rounded-full" onClick={onDone}>
            Annuleren
          </Button>
        )}
      </div>
    </section>
  );
}
