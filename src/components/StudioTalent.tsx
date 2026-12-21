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
  goalLabel,
  orgKindLabel,
  PAY_RESPONSES,
  parseLinks,
  parseSkills,
  SHARED_ON_APPLY,
  statusOf,
  TALENT_RULES,
  talentProblem,
  TRAVEL,
  type TalentForm,
} from "@/lib/studio";
import type { Database } from "@/integrations/supabase/types";
import {
  chip,
  errText,
  field,
  ListingFacts,
  Locked,
  MatchList,
  ReportButton,
  StatusBanner,
  Tabs,
} from "@/components/StudioParts";

type Talent = Database["public"]["Tables"]["studio_talents"]["Row"];
type OpenListing = Database["public"]["Functions"]["studio_open_listings"]["Returns"][number];
type Tab = "start" | "profiel" | "opdrachten" | "reacties" | "matches";

/** The young person's side of CeritaStudio (18+): profile and aanbod, opdrachten, reactions and matches. */
export function StudioTalent({ uid }: { uid: string }) {
  const [tab, setTab] = useState<Tab>("start");
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["studio-talent-me", uid],
    queryFn: async () => {
      const [t, a, m] = await Promise.all([
        supabase.from("studio_talents").select("*").eq("user_id", uid).maybeSingle(),
        supabase.rpc("my_studio_applications"),
        supabase.rpc("my_studio_matches"),
      ]);
      return { me: t.data, applications: a.data ?? [], matches: m.data ?? [] };
    },
  });
  if (!data) return <p className="text-sm text-muted-foreground">Laden…</p>;
  if (!data.me) return <Locked text="Je profiel is nog niet aangemaakt. Log opnieuw in." />;
  const ok = data.me.status === "goedgekeurd";
  const tabs: [Tab, string][] = [
    ["start", "🏠 Start"],
    ["profiel", "🙋 Profiel"],
    ["opdrachten", "🔎 Opdrachten"],
    ["reacties", "📨 Reacties"],
    ["matches", "🤝 Matches"],
  ];
  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-warm p-5 text-blush shadow-soft">
        <p className="text-xs uppercase tracking-widest opacity-75">CeritaStudio · jongere</p>
        <h1 className="mt-1 text-2xl">Hoi {data.me.display_name} 👋</h1>
        <p className="mt-1 text-sm opacity-90">
          Ontdek kansen, laat zien wat je kunt en reageer op opdrachten.
        </p>
      </section>
      <Tabs
        tabs={tabs}
        value={tab}
        onChange={setTab}
        locked={(t) => !ok && !["start", "profiel"].includes(t)}
      />
      {tab === "start" && (
        <TalentStart
          me={data.me}
          applications={data.applications.length}
          matches={data.matches.length}
          go={setTab}
        />
      )}
      {tab === "profiel" && <TalentProfile me={data.me} />}
      {tab === "opdrachten" &&
        (ok ? (
          <OpenListings uid={uid} />
        ) : (
          <Locked text="Je ziet opdrachten zodra je profiel is goedgekeurd." />
        ))}
      {tab === "reacties" &&
        (ok ? (
          <MyApplications rows={data.applications} uid={uid} />
        ) : (
          <Locked text="Eerst je profiel laten goedkeuren." />
        ))}
      {tab === "matches" &&
        (ok ? (
          <MatchList
            rows={data.matches}
            side="talent"
            onChange={() => qc.invalidateQueries({ queryKey: ["studio-talent-me", uid] })}
          />
        ) : (
          <Locked text="Eerst je profiel laten goedkeuren." />
        ))}
    </div>
  );
}

function TalentStart({
  me,
  applications,
  matches,
  go,
}: {
  me: Talent;
  applications: number;
  matches: number;
  go: (t: Tab) => void;
}) {
  const steps: [boolean, string, Tab][] = [
    [me.status !== "concept", "Profiel ingevuld en ingestuurd", "profiel"],
    [me.status === "goedgekeurd", "Goedgekeurd door CeritaStudio", "profiel"],
    [applications > 0, "Eerste reactie op een opdracht", "opdrachten"],
    [matches > 0, "Eerste match", "matches"],
  ];
  return (
    <section className="space-y-3">
      <StatusBanner status={me.status} note={me.admin_note} />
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
        🛡️ Organisaties zien nooit je e-mail of telefoon, tot CeritaStudio een match bevestigt.
        Voelt iets niet goed? Tik op 🚩 Melden.
      </p>
    </section>
  );
}

function TalentProfile({ me }: { me: Talent }) {
  const qc = useQueryClient();
  const [f, setF] = useState<TalentForm & { phone: string; visible: boolean }>({
    display_name: me.display_name,
    city: me.city,
    province: me.province,
    travel: me.travel,
    categories: me.categories,
    skills: me.skills,
    about: me.about,
    experience: me.experience,
    availability: me.availability,
    rate_wish: me.rate_wish,
    rules_ok: me.rules_ok,
    phone: me.phone ?? "",
    visible: me.visible,
  });
  const [skills, setSkills] = useState(me.skills.join(", "));
  const [links, setLinks] = useState(me.portfolio.join("\n"));
  const [busy, setBusy] = useState(false);
  async function save(submit: boolean) {
    const form = { ...f, skills: parseSkills(skills) };
    if (submit) {
      const p = talentProblem(form);
      if (p) {
        toast.error(p);
        return;
      }
    }
    setBusy(true);
    const { error } = await supabase
      .from("studio_talents")
      .update({
        display_name: form.display_name.trim(),
        city: form.city.trim(),
        province: form.province,
        travel: form.travel,
        categories: form.categories,
        skills: form.skills,
        about: form.about.trim(),
        experience: form.experience.trim(),
        availability: form.availability.trim(),
        rate_wish: form.rate_wish.trim(),
        portfolio: parseLinks(links),
        phone: form.phone.trim() || null,
        visible: form.visible,
        rules_ok: form.rules_ok,
        ...(submit ? { status: "wacht" } : {}),
      })
      .eq("user_id", me.user_id);
    setBusy(false);
    if (error) {
      toast.error(errText(error));
      return;
    }
    toast.success(submit ? "Ingestuurd! CeritaStudio kijkt ernaar. ⏳" : "Opgeslagen.");
    void qc.invalidateQueries({ queryKey: ["studio-talent-me"] });
  }
  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <StatusBanner status={me.status} note={me.admin_note} />
      <label className="block text-sm">
        Je naam (je voornaam is genoeg)
        <input
          className={field}
          value={f.display_name}
          maxLength={60}
          onChange={(e) => setF({ ...f, display_name: e.target.value })}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm">
          Woonplaats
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
      <fieldset>
        <legend className="text-sm font-semibold">📍 Waar kun je werken?</legend>
        <div className="mt-1 flex flex-wrap gap-1">
          {TRAVEL.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setF({ ...f, travel: t.id })}
              className={chip(f.travel === t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold">✨ Wat voor opdrachten zoek je?</legend>
        <div className="mt-1 flex flex-wrap gap-1">
          {CATEGORIES.map((c) => {
            const on = f.categories.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setF({
                    ...f,
                    categories: on
                      ? f.categories.filter((x) => x !== c.id)
                      : [...f.categories, c.id],
                  })
                }
                className={chip(on)}
              >
                {c.emoji} {c.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="block text-sm">
        Wat kun je? (met komma's)
        <input
          className={field}
          value={skills}
          placeholder="video, fotografie, presenteren"
          onChange={(e) => setSkills(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Wie ben je en wat zoek je?
        <textarea
          rows={3}
          className={field}
          value={f.about}
          maxLength={1500}
          onChange={(e) => setF({ ...f, about: e.target.value })}
        />
      </label>
      <label className="block text-sm">
        Ervaring (mag leeg, beginners zijn welkom!)
        <textarea
          rows={2}
          className={field}
          value={f.experience}
          maxLength={1500}
          onChange={(e) => setF({ ...f, experience: e.target.value })}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm">
          Beschikbaar
          <input
            className={field}
            value={f.availability}
            maxLength={200}
            placeholder="woensdag en weekend"
            onChange={(e) => setF({ ...f, availability: e.target.value })}
          />
        </label>
        <label className="block text-sm">
          Vergoeding die je zoekt
          <input
            className={field}
            value={f.rate_wish}
            maxLength={120}
            placeholder="bijv. € 15 per uur"
            onChange={(e) => setF({ ...f, rate_wish: e.target.value })}
          />
        </label>
      </div>
      <label className="block text-sm">
        Links naar je werk (mag leeg, één per regel, met https://)
        <textarea
          rows={2}
          className={field}
          value={links}
          onChange={(e) => setLinks(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Telefoon (mag leeg; organisaties zien het pas na een bevestigde match)
        <input
          className={field}
          value={f.phone}
          maxLength={30}
          onChange={(e) => setF({ ...f, phone: e.target.value })}
        />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={f.visible}
          onChange={(e) => setF({ ...f, visible: e.target.checked })}
        />
        Organisaties mogen mijn profiel zien en mij uitnodigen
      </label>
      <div className="rounded-2xl bg-muted p-3 text-xs">
        <p className="font-semibold">📜 De regels</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {TALENT_RULES.map((r) => (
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
          disabled={busy || me.status === "wacht" || me.status === "geblokkeerd"}
          onClick={() => save(true)}
        >
          {me.status === "goedgekeurd" ? "Opnieuw insturen" : "Insturen"}
        </Button>
      </div>
      {me.status === "goedgekeurd" && (
        <p className="text-xs text-muted-foreground">
          Verander je naam, uitleg, ervaring, vaardigheden of links? Dan kijkt CeritaStudio er
          opnieuw naar.
        </p>
      )}
    </section>
  );
}

function OpenListings({ uid }: { uid: string }) {
  const [cat, setCat] = useState("alle");
  const [applying, setApplying] = useState<OpenListing | null>(null);
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["studio-open", uid],
    queryFn: async () => (await supabase.rpc("studio_open_listings")).data ?? [],
  });
  if (applying)
    return (
      <ApplyForm
        listing={applying}
        onDone={() => {
          setApplying(null);
          void qc.invalidateQueries({ queryKey: ["studio-open", uid] });
          void qc.invalidateQueries({ queryKey: ["studio-talent-me"] });
        }}
      />
    );
  if (!data) return <p className="text-sm text-muted-foreground">Laden…</p>;
  const shown = data.filter((l) => cat === "alle" || l.category === cat);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-1">
        <button type="button" onClick={() => setCat("alle")} className={chip(cat === "alle")}>
          Alles
        </button>
        {CATEGORIES.filter((c) => c.id !== "aanbod").map((c) => (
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
          Nu nog geen opdrachten voor jou hier. Kijk snel weer! Organisaties kunnen je ook zelf
          uitnodigen.
        </p>
      )}
      {shown.map((l) => (
        <ListingCard key={l.id} l={l} onApply={() => setApplying(l)} uid={uid} />
      ))}
    </section>
  );
}

function ListingCard({ l, onApply, uid }: { l: OpenListing; onApply: () => void; uid: string }) {
  const [more, setMore] = useState(false);
  const qc = useQueryClient();
  const mine = l.my_status
    ? APPLICATION_STATUS[l.my_status as keyof typeof APPLICATION_STATUS]
    : null;
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      {l.invited && (
        <p className="rounded-2xl bg-secondary p-2 text-xs text-secondary-foreground">
          ✉️ <b>{l.org_name} nodigt je uit!</b>
          {l.invite_message ? ` “${l.invite_message}”` : ""}
        </p>
      )}
      <p className="font-semibold">{l.title}</p>
      <p className="text-xs text-muted-foreground">
        {l.org_name} · {orgKindLabel(l.org_kind)}
        {l.org_city ? ` · ${l.org_city}` : ""}
      </p>
      <ListingFacts l={l} />
      <p className="rounded-2xl bg-muted p-2 text-xs">
        💛 {l.youth_goals.map(goalLabel).join(" · ")}
      </p>
      {more ? (
        <div className="space-y-1 text-xs">
          <p>{l.description}</p>
          <p>
            <b>Wat je doet:</b> {l.tasks}
          </p>
          {l.for_whom && (
            <p>
              <b>Voor wie:</b> {l.for_whom}
            </p>
          )}
          <p>
            <b>Wat het jou oplevert:</b> {l.youth_link}
          </p>
          {l.skills.length > 0 && (
            <p>
              <b>Handig als je kunt:</b> {l.skills.join(", ")}
            </p>
          )}
          {l.org_website && (
            <p>
              🔗{" "}
              <a
                className="underline"
                href={l.org_website}
                target="_blank"
                rel="noreferrer noopener"
              >
                Website van {l.org_name}
              </a>
            </p>
          )}
          <ReportButton type="listing" id={l.id} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setMore(true)}
          className="text-xs font-semibold text-primary underline"
        >
          Meer lezen
        </button>
      )}
      {mine ? (
        <p className="text-xs font-semibold">
          {mine.emoji} {mine.label}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button size="sm" className="rounded-full" onClick={onApply}>
            🙋 Reageren
          </Button>
          {l.invited && l.invite_id && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={async () => {
                await supabase.rpc("studio_decline_invite", { _invite: l.invite_id! });
                toast.success("Oké, geen probleem.");
                void qc.invalidateQueries({ queryKey: ["studio-open", uid] });
              }}
            >
              Nee, dank je
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

function ApplyForm({ listing, onDone }: { listing: OpenListing; onDone: () => void }) {
  const [motivation, setMotivation] = useState("");
  const [links, setLinks] = useState("");
  const [shareOk, setShareOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const overleg = listing.pay_type === "overleg";
  const [resp, setResp] = useState<string>(overleg ? "voorstel" : "akkoord");
  const [proposal, setProposal] = useState("");
  const [question, setQuestion] = useState("");
  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <Button variant="ghost" size="sm" onClick={onDone}>
        ← Terug
      </Button>
      <h2 className="text-lg">🙋 Reageren op “{listing.title}”</h2>
      <label className="block text-sm">
        Waarom wil jij dit doen?
        <textarea
          rows={4}
          className={field}
          value={motivation}
          maxLength={1500}
          onChange={(e) => setMotivation(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Voorbeelden van je werk (mag leeg, links met https://)
        <textarea
          rows={2}
          className={field}
          value={links}
          onChange={(e) => setLinks(e.target.value)}
        />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">💶 De vergoeding</legend>
        <p className="text-xs text-muted-foreground">
          {overleg
            ? "Bij deze opdracht spreken jullie het bedrag samen af."
            : `Aangeboden: ${listing.pay_amount != null ? amountLabel(listing.pay_amount) : ""}${listing.pay_type === "uur" ? " per uur" : ""}${listing.pay_note ? ` ${listing.pay_note}` : ""}`}
        </p>
        <div className="flex flex-col gap-1">
          {PAY_RESPONSES.filter((r) => !(overleg && r.id === "akkoord")).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setResp(r.id)}
              className={`${chip(resp === r.id)} text-left`}
            >
              {r.label}
            </button>
          ))}
        </div>
        {resp === "voorstel" && (
          <input
            inputMode="decimal"
            className={field}
            value={proposal}
            onChange={(e) => setProposal(e.target.value)}
            placeholder={
              listing.pay_type === "uur" ? "Jouw bedrag per uur in €" : "Jouw bedrag in €"
            }
            aria-label="Jouw voorstel"
          />
        )}
        {resp === "vraag" && (
          <textarea
            rows={2}
            maxLength={500}
            className={field}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Wat wil je weten?"
            aria-label="Je vraag"
          />
        )}
      </fieldset>
      <div className="rounded-2xl bg-muted p-3 text-xs">
        <p className="font-semibold">👀 Dit ziet {listing.org_name}:</p>
        <ul className="mt-1 list-disc pl-4">
          {SHARED_ON_APPLY.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className="mt-1">
          Je e-mail en telefoon zien ze pas als CeritaStudio een match bevestigt.
        </p>
        <label className="mt-2 flex items-start gap-2">
          <input type="checkbox" checked={shareOk} onChange={(e) => setShareOk(e.target.checked)} />
          Dat is goed.
        </label>
      </div>
      <Button
        className="w-full"
        disabled={busy || !shareOk || motivation.trim().length < 20}
        onClick={async () => {
          setBusy(true);
          const { error } = await supabase.rpc("studio_apply", {
            _listing: listing.id,
            _motivation: motivation,
            _examples: parseLinks(links),
            _share_ok: shareOk,
            _pay_response: resp,
            _proposed: resp === "voorstel" ? parseAmount(proposal) : null,
            _question: resp === "vraag" ? question : null,
          });
          setBusy(false);
          if (error) {
            toast.error(errText(error));
            return;
          }
          toast.success("Verstuurd! Succes! 🍀");
          onDone();
        }}
      >
        Versturen
      </Button>
      {motivation.trim().length < 20 && (
        <p className="text-xs text-muted-foreground">Schrijf minstens een paar zinnen.</p>
      )}
    </section>
  );
}

function MyApplications({
  rows,
  uid,
}: {
  rows: Database["public"]["Functions"]["my_studio_applications"]["Returns"];
  uid: string;
}) {
  const qc = useQueryClient();
  if (rows.length === 0)
    return (
      <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
        Nog geen reacties. Kijk bij Opdrachten!
      </p>
    );
  return (
    <section className="space-y-2">
      {rows.map((a) => {
        const st =
          APPLICATION_STATUS[a.status as keyof typeof APPLICATION_STATUS] ??
          APPLICATION_STATUS.nieuw;
        return (
          <article key={a.id} className="space-y-1 rounded-3xl bg-card p-4 text-sm shadow-soft">
            <p className="font-semibold">{a.listing_title}</p>
            <p className="text-xs text-muted-foreground">
              {a.org_name} · {categoryLabel(a.category)}
              {a.listing_status !== "open" ? ` · ${statusOf(a.listing_status).label}` : ""}
            </p>
            <p className="text-xs font-semibold">
              {st.emoji} {st.label}
            </p>
            {a.pay_response === "voorstel" && a.proposed_amount != null && (
              <p className="text-xs">💬 Jouw voorstel: {amountLabel(a.proposed_amount)}</p>
            )}
            {a.question && (
              <div className="rounded-2xl bg-muted p-2 text-xs">
                <p>❓ {a.question}</p>
                <p className="mt-1">
                  {a.org_reply ? `💬 ${a.org_name}: ${a.org_reply}` : "⏳ Nog geen antwoord"}
                </p>
              </div>
            )}
            {a.status === "nieuw" && (
              <button
                type="button"
                className="text-xs text-muted-foreground underline"
                onClick={async () => {
                  const { error } = await supabase.rpc("studio_withdraw", { _application: a.id });
                  if (error) {
                    toast.error(errText(error));
                    return;
                  }
                  toast.success("Ingetrokken.");
                  void qc.invalidateQueries({ queryKey: ["studio-talent-me", uid] });
                }}
              >
                Reactie intrekken
              </button>
            )}
          </article>
        );
      })}
    </section>
  );
}
