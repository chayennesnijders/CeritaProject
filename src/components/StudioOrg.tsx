import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PROVINCES } from "@/lib/assignments";
import { amountLabel, parseAmount } from "@/lib/partner";
import {
  APPLICATION_STATUS,
  CATEGORIES,
  categoryLabel,
  listingProblem,
  ORG_KINDS,
  ORG_RULES,
  orgProblem,
  parseSkills,
  minHourly,
  PAY_RESPONSES,
  PAY_TYPES,
  PAY_WHEN,
  statusOf,
  TALENT_MAX_AGE,
  TALENT_MIN_AGE,
  WHERE,
  YOUTH_GOALS,
  type ListingForm,
  type OrgForm,
} from "@/lib/studio";
import type { Database } from "@/integrations/supabase/types";
import {
  chip,
  errText,
  field,
  ListingFacts,
  Locked,
  MatchBox,
  MatchList,
  ReportButton,
  StatusBanner,
  Tabs,
} from "@/components/StudioParts";

type Org = Database["public"]["Tables"]["studio_orgs"]["Row"];
type Listing = Database["public"]["Tables"]["studio_listings"]["Row"];
type Tab = "start" | "profiel" | "opdrachten" | "talent" | "matches";

/** The organisation side of CeritaStudio: profile, opdrachten, talent and matches. */
export function StudioOrg({ uid }: { uid: string }) {
  const [tab, setTab] = useState<Tab>("start");
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["studio-org", uid],
    queryFn: async () => {
      const [o, l, s, m] = await Promise.all([
        supabase.from("studio_orgs").select("*").eq("user_id", uid).maybeSingle(),
        supabase
          .from("studio_listings")
          .select("*")
          .eq("org_id", uid)
          .order("created_at", { ascending: false }),
        supabase.from("studio_settings").select("*").maybeSingle(),
        supabase.rpc("my_studio_matches"),
      ]);
      return { org: o.data, listings: l.data ?? [], settings: s.data, matches: m.data ?? [] };
    },
  });
  if (!data) return <p className="text-sm text-muted-foreground">Laden…</p>;
  if (!data.org) return <Locked text="Je organisatie is nog niet aangemaakt. Log opnieuw in." />;
  const ok = data.org.status === "goedgekeurd";
  const tabs: [Tab, string][] = [
    ["start", "🏠 Start"],
    ["profiel", "🏢 Profiel"],
    ["opdrachten", "📋 Opdrachten"],
    ["talent", "🙋 Talent"],
    ["matches", "🤝 Matches"],
  ];
  const open = data.settings?.open_categories ?? CATEGORIES.map((c) => c.id);
  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-warm p-5 text-blush shadow-soft">
        <p className="text-xs uppercase tracking-widest opacity-75">CeritaStudio · organisatie</p>
        <h1 className="mt-1 text-2xl">Hoi {data.org.name} 👋</h1>
        <p className="mt-1 text-sm opacity-90">
          Vind jongeren die bij je opdracht passen, met een echte link met jongeren.
        </p>
      </section>
      <Tabs
        tabs={tabs}
        value={tab}
        onChange={setTab}
        locked={(t) => !ok && !["start", "profiel"].includes(t)}
      />
      {tab === "start" && (
        <OrgStart
          org={data.org}
          listings={data.listings}
          matches={data.matches.length}
          go={setTab}
        />
      )}
      {tab === "profiel" && <OrgProfile org={data.org} />}
      {tab === "opdrachten" &&
        (ok ? (
          <OrgListings listings={data.listings} open={open} uid={uid} />
        ) : (
          <Locked text="Je kunt opdrachten plaatsen zodra je profiel is goedgekeurd." />
        ))}
      {tab === "talent" &&
        (ok ? (
          <TalentBrowser listings={data.listings.filter((l) => l.status === "open")} />
        ) : (
          <Locked text="Je ziet talent zodra je profiel is goedgekeurd." />
        ))}
      {tab === "matches" &&
        (ok ? (
          <MatchList
            rows={data.matches}
            side="org"
            onChange={() => qc.invalidateQueries({ queryKey: ["studio-org", uid] })}
          />
        ) : (
          <Locked text="Eerst je profiel laten goedkeuren." />
        ))}
    </div>
  );
}

function OrgStart({
  org,
  listings,
  matches,
  go,
}: {
  org: Org;
  listings: Listing[];
  matches: number;
  go: (t: Tab) => void;
}) {
  const steps: [boolean, string, Tab][] = [
    [org.status !== "concept", "Profiel ingevuld en ingestuurd", "profiel"],
    [org.status === "goedgekeurd", "Goedgekeurd door CeritaStudio", "profiel"],
    [listings.some((l) => l.status !== "concept"), "Eerste opdracht ingestuurd", "opdrachten"],
    [listings.some((l) => l.status === "open"), "Opdracht staat open", "opdrachten"],
    [matches > 0, "Eerste match", "matches"],
  ];
  return (
    <section className="space-y-3">
      <StatusBanner status={org.status} note={org.admin_note} />
      <ol className="space-y-2">
        {steps.map(([done, label, t], i) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => go(t)}
              className="flex w-full items-center justify-between rounded-2xl bg-card p-3 text-left text-sm shadow-soft"
            >
              <span>
                {i + 1}. {label}
              </span>
              <span>{done ? "✅" : "▶️"}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="rounded-2xl bg-muted p-3 text-xs">
        💛 De gouden regel: elke opdracht heeft een duidelijke en echte link met jongeren, met een
        eerlijke vergoeding.
      </p>
    </section>
  );
}

function OrgProfile({ org }: { org: Org }) {
  const qc = useQueryClient();
  const [f, setF] = useState<OrgForm & { phone: string }>({
    name: org.name,
    kind: org.kind,
    city: org.city,
    province: org.province,
    website: org.website ?? "",
    about: org.about,
    youth_goals: org.youth_goals,
    youth_link: org.youth_link,
    rules_ok: org.rules_ok,
    phone: org.phone ?? "",
  });
  const [busy, setBusy] = useState(false);
  async function save(submit: boolean) {
    if (submit) {
      const p = orgProblem(f);
      if (p) {
        toast.error(p);
        return;
      }
    }
    const site = f.website.trim();
    if (site && !/^https:\/\/\S+\.\S+$/.test(site)) {
      toast.error("Je website begint met https://");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("studio_orgs")
      .update({
        name: f.name.trim(),
        kind: f.kind,
        city: f.city.trim(),
        province: f.province,
        website: site || null,
        about: f.about.trim(),
        youth_goals: f.youth_goals,
        youth_link: f.youth_link.trim(),
        rules_ok: f.rules_ok,
        phone: f.phone.trim() || null,
        ...(submit ? { status: "wacht" } : {}),
      })
      .eq("user_id", org.user_id);
    setBusy(false);
    if (error) {
      toast.error(errText(error));
      return;
    }
    toast.success(submit ? "Ingestuurd! CeritaStudio kijkt ernaar. ⏳" : "Opgeslagen.");
    void qc.invalidateQueries({ queryKey: ["studio-org"] });
  }
  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <StatusBanner status={org.status} note={org.admin_note} />
      <label className="block text-sm">
        Naam van je organisatie
        <input
          className={field}
          value={f.name}
          maxLength={120}
          onChange={(e) => setF({ ...f, name: e.target.value })}
        />
      </label>
      <label className="block text-sm">
        Wat voor organisatie ben je?
        <select
          className={field}
          value={f.kind}
          onChange={(e) => setF({ ...f, kind: e.target.value })}
        >
          {ORG_KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm">
          Plaats
          <input
            className={field}
            value={f.city}
            maxLength={80}
            onChange={(e) => setF({ ...f, city: e.target.value })}
          />
        </label>
        <label className="block text-sm">
          Provincie
          <select
            className={field}
            value={f.province ?? ""}
            onChange={(e) => setF({ ...f, province: e.target.value || null })}
          >
            <option value="">Kies…</option>
            {PROVINCES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="block text-sm">
        Website (mag leeg)
        <input
          className={field}
          value={f.website}
          placeholder="https://"
          onChange={(e) => setF({ ...f, website: e.target.value })}
        />
      </label>
      <label className="block text-sm">
        Wat doet je organisatie?
        <textarea
          rows={3}
          className={field}
          value={f.about}
          maxLength={2000}
          onChange={(e) => setF({ ...f, about: e.target.value })}
        />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">💛 Wat wil je met jongeren bereiken?</legend>
        <div className="flex flex-wrap gap-1">
          {YOUTH_GOALS.map((g) => {
            const on = f.youth_goals.includes(g.id);
            return (
              <button
                key={g.id}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setF({
                    ...f,
                    youth_goals: on
                      ? f.youth_goals.filter((x) => x !== g.id)
                      : [...f.youth_goals, g.id],
                  })
                }
                className={chip(on)}
              >
                {g.emoji} {g.label}
              </button>
            );
          })}
        </div>
        <textarea
          rows={3}
          className={field}
          value={f.youth_link}
          maxLength={1500}
          onChange={(e) => setF({ ...f, youth_link: e.target.value })}
          placeholder="Leg uit hoe jouw organisatie jongeren betrekt. 'We vinden jongeren leuk' is niet genoeg."
          aria-label="Hoe betrek je jongeren?"
        />
      </fieldset>
      <label className="block text-sm">
        Telefoonnummer (mag leeg; jongeren zien het pas na een bevestigde match)
        <input
          className={field}
          value={f.phone}
          maxLength={30}
          onChange={(e) => setF({ ...f, phone: e.target.value })}
        />
      </label>
      <div className="rounded-2xl bg-muted p-3 text-xs">
        <p className="font-semibold">📜 De regels</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {ORG_RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <label className="mt-2 flex items-start gap-2">
          <input
            type="checkbox"
            checked={f.rules_ok}
            onChange={(e) => setF({ ...f, rules_ok: e.target.checked })}
          />
          Ik volg deze regels.
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={busy} onClick={() => save(false)}>
          Opslaan
        </Button>
        <Button
          disabled={busy || org.status === "wacht" || org.status === "geblokkeerd"}
          onClick={() => save(true)}
        >
          {org.status === "goedgekeurd" ? "Opnieuw insturen" : "Insturen"}
        </Button>
      </div>
      {org.status === "goedgekeurd" && (
        <p className="text-xs text-muted-foreground">
          Verander je naam, uitleg of jongerenlink? Dan kijkt CeritaStudio er opnieuw naar.
        </p>
      )}
    </section>
  );
}

const emptyListing: ListingForm = {
  category: "creators",
  title: "",
  description: "",
  tasks: "",
  for_whom: "",
  where_mode: "online",
  city: "",
  province: null,
  starts_on: null,
  ends_on: null,
  spots: 1,
  min_age: TALENT_MIN_AGE,
  max_age: TALENT_MAX_AGE,
  pay_type: "geld",
  pay_amount: null,
  pay_note: "",
  pay_hours: null,
  pay_when: "na_afloop",
  cancel_terms: "",
  skills: [],
  youth_goals: [],
  youth_link: "",
};

function OrgListings({
  listings,
  open,
  uid,
}: {
  listings: Listing[];
  open: string[];
  uid: string;
}) {
  const [editing, setEditing] = useState<Listing | "new" | null>(null);
  const [viewing, setViewing] = useState<Listing | null>(null);
  if (editing)
    return (
      <ListingEditor
        listing={editing === "new" ? null : editing}
        open={open}
        uid={uid}
        onDone={() => setEditing(null)}
      />
    );
  if (viewing) return <Applicants listing={viewing} onBack={() => setViewing(null)} />;
  return (
    <section className="space-y-3">
      <Button className="w-full" onClick={() => setEditing("new")}>
        ➕ Nieuwe opdracht
      </Button>
      {listings.length === 0 && (
        <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
          Nog geen opdrachten. Plaats je eerste!
        </p>
      )}
      {listings.map((l) => {
        const st = statusOf(l.status);
        return (
          <article key={l.id} className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{l.title}</p>
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
                {st.emoji} {st.label}
              </span>
            </div>
            <ListingFacts l={l} />
            {l.admin_note && ["info", "afgekeurd", "gesloten"].includes(l.status) && (
              <p className="rounded-xl bg-muted p-2 text-xs">💬 {l.admin_note}</p>
            )}
            <div className="flex flex-wrap gap-2">
              {l.status !== "gesloten" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setEditing(l)}
                >
                  ✏️ Aanpassen
                </Button>
              )}
              {l.status !== "concept" && (
                <Button size="sm" className="rounded-full" onClick={() => setViewing(l)}>
                  🙋 Reacties
                </Button>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}

function ListingEditor({
  listing,
  open,
  uid,
  onDone,
}: {
  listing: Listing | null;
  open: string[];
  uid: string;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [f, setF] = useState<ListingForm>(
    listing
      ? {
          category: listing.category,
          title: listing.title,
          description: listing.description,
          tasks: listing.tasks,
          for_whom: listing.for_whom,
          where_mode: listing.where_mode,
          city: listing.city,
          province: listing.province,
          starts_on: listing.starts_on,
          ends_on: listing.ends_on,
          spots: listing.spots,
          min_age: listing.min_age,
          max_age: listing.max_age,
          pay_type: listing.pay_type,
          pay_amount: listing.pay_amount,
          pay_note: listing.pay_note,
          pay_hours: listing.pay_hours,
          pay_when: listing.pay_when,
          cancel_terms: listing.cancel_terms,
          skills: listing.skills,
          youth_goals: listing.youth_goals,
          youth_link: listing.youth_link,
        }
      : emptyListing,
  );
  const [skills, setSkills] = useState(f.skills.join(", "));
  const [amount, setAmount] = useState(
    f.pay_amount != null ? String(f.pay_amount).replace(".", ",") : "",
  );
  const [hours, setHours] = useState(
    f.pay_hours != null ? String(f.pay_hours).replace(".", ",") : "",
  );
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ListingForm>(k: K, v: ListingForm[K]) => setF({ ...f, [k]: v });
  async function save(status: "concept" | "wacht" | "gesloten") {
    const form = {
      ...f,
      skills: parseSkills(skills),
      pay_amount: f.pay_type !== "overleg" && amount.trim() ? parseAmount(amount) : null,
      pay_hours: hours.trim() ? parseAmount(hours) : null,
    };
    if (status === "wacht") {
      const p = listingProblem(form, open);
      if (p) {
        toast.error(p);
        return;
      }
    } else if (form.title.trim().length < 5) {
      toast.error("Geef je opdracht een duidelijke titel.");
      return;
    }
    setBusy(true);
    const row = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      tasks: form.tasks.trim(),
      for_whom: form.for_whom.trim(),
      city: form.city.trim(),
      pay_note: form.pay_note.trim(),
      cancel_terms: form.cancel_terms.trim(),
      youth_link: form.youth_link.trim(),
      status,
    };
    const { error } = listing
      ? await supabase.from("studio_listings").update(row).eq("id", listing.id)
      : await supabase.from("studio_listings").insert({ ...row, org_id: uid });
    setBusy(false);
    if (error) {
      toast.error(errText(error));
      return;
    }
    toast.success(
      status === "wacht"
        ? "Ingestuurd! CeritaStudio kijkt ernaar. ⏳"
        : status === "gesloten"
          ? "Gesloten."
          : "Opgeslagen.",
    );
    void qc.invalidateQueries({ queryKey: ["studio-org"] });
    onDone();
  }
  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <Button variant="ghost" size="sm" onClick={onDone}>
        ← Terug
      </Button>
      <h2 className="text-lg">{listing ? "Opdracht aanpassen" : "Nieuwe opdracht"}</h2>
      {listing && <StatusBanner status={listing.status} note={listing.admin_note} />}
      <div className="flex flex-wrap gap-1">
        {CATEGORIES.filter((c) => c.id !== "aanbod" && open.includes(c.id)).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => set("category", c.id)}
            className={chip(f.category === c.id)}
          >
            {c.emoji} {c.label}
          </button>
        ))}
      </div>
      <label className="block text-sm">
        Titel
        <input
          className={field}
          value={f.title}
          maxLength={120}
          placeholder="Bijv. 3 jongeren gezocht voor een campagnevideo"
          onChange={(e) => set("title", e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Wat zoek je?
        <textarea
          rows={3}
          className={field}
          value={f.description}
          maxLength={3000}
          onChange={(e) => set("description", e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Wat gaat iemand doen?
        <textarea
          rows={2}
          className={field}
          value={f.tasks}
          maxLength={2000}
          onChange={(e) => set("tasks", e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Voor wie is het? (mag leeg)
        <input
          className={field}
          value={f.for_whom}
          maxLength={500}
          placeholder="Bijv. beginners zijn welkom"
          onChange={(e) => set("for_whom", e.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-1">
        {WHERE.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => set("where_mode", w.id)}
            className={chip(f.where_mode === w.id)}
          >
            {w.label}
          </button>
        ))}
      </div>
      {f.where_mode !== "online" && (
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-sm">
            Plaats
            <input className={field} value={f.city} onChange={(e) => set("city", e.target.value)} />
          </label>
          <label className="block text-sm">
            Provincie
            <select
              className={field}
              value={f.province ?? ""}
              onChange={(e) => set("province", e.target.value || null)}
            >
              <option value="">Kies…</option>
              {PROVINCES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <label className="block text-xs">
          Van
          <input
            type="date"
            className={field}
            value={f.starts_on ?? ""}
            onChange={(e) => set("starts_on", e.target.value || null)}
          />
        </label>
        <label className="block text-xs">
          Tot
          <input
            type="date"
            className={field}
            value={f.ends_on ?? ""}
            onChange={(e) => set("ends_on", e.target.value || null)}
          />
        </label>
        <label className="block text-xs">
          Plekken
          <input
            type="number"
            min={1}
            max={50}
            className={field}
            value={f.spots}
            onChange={(e) => set("spots", Number(e.target.value))}
          />
        </label>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">🎂 Welke leeftijd zoek je?</legend>
        <div className="mt-1 flex items-center gap-2 text-sm">
          <input
            type="number"
            min={TALENT_MIN_AGE}
            max={TALENT_MAX_AGE}
            className={field}
            value={f.min_age}
            onChange={(e) => set("min_age", Number(e.target.value))}
            aria-label="Vanaf leeftijd"
          />
          <span>tot en met</span>
          <input
            type="number"
            min={TALENT_MIN_AGE}
            max={TALENT_MAX_AGE}
            className={field}
            value={f.max_age}
            onChange={(e) => set("max_age", Number(e.target.value))}
            aria-label="Tot en met leeftijd"
          />
          <span>jaar</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Alleen jongeren van deze leeftijd zien je opdracht. Op CeritaStudio kan het nu van{" "}
          {TALENT_MIN_AGE} tot en met {TALENT_MAX_AGE}.
        </p>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">💶 Vergoeding</legend>
        <div className="flex flex-wrap gap-1">
          {PAY_TYPES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => set("pay_type", p.id)}
              className={chip(f.pay_type === p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
        {["geld", "uur", "combinatie"].includes(f.pay_type) && (
          <input
            inputMode="decimal"
            className={field}
            value={amount}
            placeholder={
              f.pay_type === "uur"
                ? `Bedrag per uur in € (minstens € ${minHourly(f.min_age).toFixed(2).replace(".", ",")})`
                : "Bedrag per jongere in €, bijv. 100"
            }
            onChange={(e) => setAmount(e.target.value)}
            aria-label="Bedrag"
          />
        )}
        {f.pay_type === "overleg" && (
          <p className="rounded-xl bg-muted p-2 text-xs">
            🤝 De jongere stelt een bedrag voor of stelt eerst een vraag. Jullie spreken het samen
            af voordat de opdracht vastligt.
          </p>
        )}
        {["product", "combinatie"].includes(f.pay_type) && (
          <input
            className={field}
            value={f.pay_note}
            maxLength={300}
            placeholder="Welk product of welke beloning?"
            onChange={(e) => set("pay_note", e.target.value)}
            aria-label="Product of beloning"
          />
        )}
        <div className="grid grid-cols-2 gap-2">
          <input
            inputMode="decimal"
            className={field}
            value={hours}
            placeholder="Ongeveer hoeveel uur? (mag leeg)"
            onChange={(e) => setHours(e.target.value)}
            aria-label="Aantal uur"
          />
          <select
            className={field}
            value={f.pay_when}
            onChange={(e) => set("pay_when", e.target.value)}
            aria-label="Wanneer betalen"
          >
            {PAY_WHEN.map((p) => (
              <option key={p.id} value={p.id}>
                Betalen: {p.label}
              </option>
            ))}
          </select>
        </div>
        <input
          className={field}
          value={f.cancel_terms}
          maxLength={500}
          placeholder="Wat als iemand afzegt? (mag leeg)"
          onChange={(e) => set("cancel_terms", e.target.value)}
          aria-label="Afzeggen"
        />
        <p className="text-[11px] text-muted-foreground">
          CeritaStudio legt geen vaste prijzen op. Een uurtarief is wel minstens het minimumuurloon
          voor de leeftijd.
        </p>
      </fieldset>
      <label className="block text-sm">
        Gewenste vaardigheden (met komma's, mag leeg)
        <input
          className={field}
          value={skills}
          placeholder="video, montage, fotografie"
          onChange={(e) => setSkills(e.target.value)}
        />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">💛 Wat levert deze opdracht jongeren op?</legend>
        <div className="flex flex-wrap gap-1">
          {YOUTH_GOALS.map((g) => {
            const on = f.youth_goals.includes(g.id);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() =>
                  set(
                    "youth_goals",
                    on ? f.youth_goals.filter((x) => x !== g.id) : [...f.youth_goals, g.id],
                  )
                }
                className={chip(on)}
              >
                {g.emoji} {g.label}
              </button>
            );
          })}
        </div>
        <textarea
          rows={2}
          className={field}
          value={f.youth_link}
          maxLength={1500}
          placeholder="Leg uit wat de link met jongeren is."
          onChange={(e) => set("youth_link", e.target.value)}
          aria-label="Link met jongeren"
        />
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={busy} onClick={() => save("concept")}>
          Opslaan als concept
        </Button>
        <Button disabled={busy} onClick={() => save("wacht")}>
          Insturen
        </Button>
      </div>
      {listing && listing.status !== "concept" && (
        <Button
          variant="ghost"
          className="w-full text-muted-foreground"
          disabled={busy}
          onClick={() => save("gesloten")}
        >
          🔒 Opdracht sluiten
        </Button>
      )}
    </section>
  );
}

function Applicants({ listing, onBack }: { listing: Listing; onBack: () => void }) {
  const qc = useQueryClient();
  const { data, refetch } = useQuery({
    queryKey: ["studio-applicants", listing.id],
    queryFn: async () =>
      (await supabase.rpc("studio_applicants", { _listing: listing.id })).data ?? [],
  });
  async function decide(id: string, choose: boolean) {
    const { error } = await supabase.rpc("studio_decide", {
      _application: id,
      _choose: choose,
      _note: "",
    });
    if (error) {
      toast.error(errText(error));
      return;
    }
    toast.success(choose ? "Gekozen! CeritaStudio bevestigt de match. 🤝" : "Oké, verwerkt.");
    void refetch();
    void qc.invalidateQueries({ queryKey: ["studio-org"] });
  }
  return (
    <section className="space-y-3">
      <Button variant="ghost" size="sm" onClick={onBack}>
        ← Terug naar opdrachten
      </Button>
      <h2 className="text-lg">🙋 Reacties op “{listing.title}”</h2>
      {!data ? (
        <p className="text-sm text-muted-foreground">Laden…</p>
      ) : data.length === 0 ? (
        <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
          Nog geen reacties. Nodig zelf jongeren uit bij Talent.
        </p>
      ) : (
        data.map((a) => {
          const st =
            APPLICATION_STATUS[a.status as keyof typeof APPLICATION_STATUS] ??
            APPLICATION_STATUS.nieuw;
          return (
            <article key={a.id} className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">
                  {a.display_name}, {a.age}
                </p>
                <span className="text-[11px] font-semibold">
                  {st.emoji} {st.label}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {a.city}
                {a.province ? `, ${a.province}` : ""} ·{" "}
                {a.categories.map(categoryLabel).join(" · ")}
              </p>
              <MatchBox listing={listing} talent={a} />
              <p className="rounded-2xl bg-muted p-2 text-xs">💬 {a.motivation}</p>
              <p className="text-xs font-semibold">
                {PAY_RESPONSES.find((r) => r.id === a.pay_response)?.label}
                {a.pay_response === "voorstel" && a.proposed_amount != null
                  ? `: ${amountLabel(a.proposed_amount)}${listing.pay_type === "uur" ? " per uur" : ""}`
                  : ""}
              </p>
              {a.question && (
                <QuestionReply
                  id={a.id}
                  question={a.question}
                  reply={a.org_reply}
                  onDone={() => void refetch()}
                />
              )}
              {a.about && <p className="text-xs">{a.about}</p>}
              {a.experience && (
                <p className="text-xs text-muted-foreground">Ervaring: {a.experience}</p>
              )}
              {[...a.examples, ...a.portfolio].length > 0 && (
                <ul className="text-xs">
                  {[...new Set([...a.examples, ...a.portfolio])].map((u) => (
                    <li key={u}>
                      🔗{" "}
                      <a className="underline" href={u} target="_blank" rel="noreferrer noopener">
                        {u.replace(/^https:\/\//, "")}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {a.rate_wish && <p className="text-xs">💶 Wens: {a.rate_wish}</p>}
              {a.status === "nieuw" && (
                <div className="grid grid-cols-2 gap-2">
                  <Button size="sm" className="rounded-full" onClick={() => decide(a.id, true)}>
                    ⭐ Kiezen
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full"
                    onClick={() => decide(a.id, false)}
                  >
                    Niet nu
                  </Button>
                </div>
              )}
              <ReportButton type="talent" id={a.talent_id} />
            </article>
          );
        })
      )}
    </section>
  );
}

function TalentBrowser({ listings }: { listings: Listing[] }) {
  const [cat, setCat] = useState<string>("alle");
  const [inviting, setInviting] = useState<string | null>(null);
  const [pick, setPick] = useState("");
  const [msg, setMsg] = useState("");
  const { data } = useQuery({
    queryKey: ["studio-talent"],
    queryFn: async () => (await supabase.rpc("studio_talent_cards")).data ?? [],
  });
  if (!data) return <p className="text-sm text-muted-foreground">Laden…</p>;
  const shown = data.filter((t) => cat === "alle" || t.categories.includes(cat));
  async function invite(talent: string) {
    if (!pick) {
      toast.error("Kies voor welke opdracht je uitnodigt.");
      return;
    }
    const { error } = await supabase.rpc("studio_invite", {
      _listing: pick,
      _talent: talent,
      _message: msg,
    });
    if (error) {
      toast.error(errText(error));
      return;
    }
    toast.success("Uitgenodigd! De jongere ziet je opdracht bovenaan. ✨");
    setInviting(null);
    setMsg("");
  }
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-1">
        <button type="button" onClick={() => setCat("alle")} className={chip(cat === "alle")}>
          Alles
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={chip(cat === c.id)}
          >
            {c.emoji} {c.label}
          </button>
        ))}
      </div>
      {shown.length === 0 && (
        <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
          Nog geen jongeren in deze groep.
        </p>
      )}
      {shown.map((t) => (
        <article key={t.user_id} className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
          <p className="font-semibold">
            {t.display_name}, {t.age}
          </p>
          <p className="text-xs text-muted-foreground">
            {t.city}
            {t.province ? `, ${t.province}` : ""} · {t.categories.map(categoryLabel).join(" · ")}
          </p>
          <p className="text-xs">{t.about}</p>
          <div className="flex flex-wrap gap-1">
            {t.skills.map((s) => (
              <span key={s} className="rounded-full bg-muted px-2 py-0.5 text-[11px]">
                {s}
              </span>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            🗓️ {t.availability}
            {t.rate_wish ? ` · 💶 ${t.rate_wish}` : ""}
          </p>
          {t.portfolio.length > 0 && (
            <ul className="text-xs">
              {t.portfolio.map((u) => (
                <li key={u}>
                  🔗{" "}
                  <a className="underline" href={u} target="_blank" rel="noreferrer noopener">
                    {u.replace(/^https:\/\//, "")}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {inviting === t.user_id ? (
            <div className="space-y-2 rounded-2xl bg-muted p-3 text-xs">
              {listings.length === 0 ? (
                <p>Je hebt nog geen opdracht die openstaat. Plaats er eerst een.</p>
              ) : (
                <>
                  <select
                    className={field}
                    value={pick}
                    onChange={(e) => setPick(e.target.value)}
                    aria-label="Opdracht"
                  >
                    <option value="">Kies je opdracht…</option>
                    {listings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    maxLength={500}
                    className={field}
                    value={msg}
                    onChange={(e) => setMsg(e.target.value)}
                    placeholder="Kort bericht (mag leeg)"
                  />
                  <Button size="sm" className="rounded-full" onClick={() => invite(t.user_id)}>
                    Uitnodiging sturen
                  </Button>
                </>
              )}
            </div>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={() => setInviting(t.user_id)}
            >
              ✉️ Uitnodigen voor een opdracht
            </Button>
          )}
          <ReportButton type="talent" id={t.user_id} />
        </article>
      ))}
    </section>
  );
}

function QuestionReply({
  id,
  question,
  reply,
  onDone,
}: {
  id: string;
  question: string;
  reply: string | null;
  onDone: () => void;
}) {
  const [text, setText] = useState("");
  return (
    <div className="space-y-1 rounded-2xl bg-secondary/60 p-2 text-xs">
      <p>
        ❓ <b>Vraag:</b> {question}
      </p>
      {reply ? (
        <p>
          💬 <b>Jouw antwoord:</b> {reply}
        </p>
      ) : (
        <>
          <textarea
            rows={2}
            maxLength={500}
            className={field}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Je antwoord (je kunt één keer antwoorden)"
          />
          <Button
            size="sm"
            className="rounded-full"
            disabled={text.trim().length < 2}
            onClick={async () => {
              const { error } = await supabase.rpc("studio_reply", {
                _application: id,
                _reply: text,
              });
              if (error) {
                toast.error(errText(error));
                return;
              }
              toast.success("Antwoord verstuurd.");
              onDone();
            }}
          >
            Antwoorden
          </Button>
        </>
      )}
    </div>
  );
}
