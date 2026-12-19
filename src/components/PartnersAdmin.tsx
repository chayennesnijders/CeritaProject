import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { CAMPAIGN_TARGETS, campaignNumbers, type CampaignId } from "@/lib/sales-page";
import { approvePartner } from "@/lib/partner.functions";
import {
  amountLabel,
  BRANDS,
  brandName,
  DEALS,
  earnings,
  isBrand,
  LEAD_STATUS,
  leadStatus,
  commissionFor,
  isSaleType,
  marketOf,
  MARKETS,
  orgTypeLabel,
  parseAmount,
  PAYOUT_STATE,
  payoutState,
  percentLabel,
  revenueTotal,
  SALE_TYPES,
  salePercent,
  waNumber,
  type Market,
  type SaleType,
  type Brand,
  type LeadStatus,
} from "@/lib/partner";
import { QUIZ_TYPES, quizSummary, quizType, type Trait } from "@/lib/partner-quiz";
import type { Database } from "@/integrations/supabase/types";

type View = "aanmeldingen" | "klanten" | "klantenzoekers" | "instellingen";
type App = Database["public"]["Tables"]["partner_applications"]["Row"];
type Lead = Database["public"]["Tables"]["partner_leads"]["Row"];
type Payout = Database["public"]["Tables"]["partner_payouts"]["Row"];
type Settings = Database["public"]["Tables"]["partner_settings"]["Row"] | null;

/**
 * Beheer → Klantenzoekers: look at each sign-up with its test result and approve it (which mails the
 * code, the login link and the WhatsApp group), follow every customer for CeritaProject and
 * CeritaStudio, add what someone earned (a line per payment, also every month), and set the amounts.
 */
export function PartnersAdmin() {
  const [view, setView] = useState<View>("aanmeldingen");
  const { data, error } = useQuery({
    queryKey: ["partners-admin"],
    queryFn: async () => {
      const [a, p, l, pay, s] = await Promise.all([
        supabase
          .from("partner_applications")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(300),
        supabase.from("partners").select("*").order("created_at", { ascending: false }),
        supabase
          .from("partner_leads")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(500),
        supabase
          .from("partner_payouts")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(2000),
        supabase.from("partner_settings").select("*").maybeSingle(),
      ]);
      // Trial sign-ups for the campaign numbers (update-89); 0 while that update is not in yet.
      // Assignments for the campaign numbers (update-90); empty while that update is not in yet.
      const [asg, acc] = await Promise.all([
        supabase.from("assignments").select("status"),
        supabase.from("assignment_invites").select("assignment_id", { count: "exact", head: true }).eq("status", "geaccepteerd"),
      ]);
      if (a.error) throw a.error;
      if (pay.error) throw pay.error;
      return {
        apps: a.data ?? [],
        partners: p.data ?? [],
        leads: l.data ?? [],
        payouts: pay.data ?? [],
        settings: s.data,
        assignments: asg.data ?? [],
        accepted: acc.count ?? 0,
      };
    },
  });
  if (error)
    return (
      <p className="text-sm text-muted-foreground">
        Plak eerst update-81 en update-82 in Supabase, dan verschijnen de klantenzoekers hier.
      </p>
    );
  if (!data) return <p className="text-sm text-muted-foreground">Laden…</p>;
  const nameOf = (uid: string) =>
    data.partners.find((p) => p.user_id === uid)?.name ?? "Klantenzoeker";
  const open = data.apps.filter((a) => a.status === "nieuw").length;
  const views: [View, string][] = [
    ["aanmeldingen", `Aanmeldingen${open ? ` (${open})` : ""}`],
    ["klanten", "Klanten"],
    ["klantenzoekers", "Klantenzoekers"],
    ["instellingen", "Bedragen & WhatsApp"],
  ];
  return (
    <section className="space-y-3">
      <h2 className="text-lg">💼 Klantenzoekers</h2>
      <Campaign
        numbers={campaignNumbers({
          partners: data.partners,
          leads: data.leads,
          assignments: data.assignments,
          accepted: data.accepted,
        })}
      />
      <p className="text-xs text-muted-foreground">
        Mensen die vanuit huis scholen en organisaties zoeken voor de lespakketten van CeritaStudio, op commissiebasis.
        Ze melden zich aan op ceritaproject.nl/klantenzoeker en doen daar eerst de test.
      </p>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1 text-xs font-semibold sm:grid-cols-4">
        {views.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setView(id)}
            className={`rounded-xl px-2 py-2 ${view === id ? "bg-primary text-primary-foreground" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      {view === "aanmeldingen" && <Applications apps={data.apps} />}
      {view === "klanten" && (
        <Leads leads={data.leads} payouts={data.payouts} nameOf={nameOf} settings={data.settings} />
      )}
      {view === "klantenzoekers" && (
        <Partners partners={data.partners} leads={data.leads} payouts={data.payouts} />
      )}
      {view === "instellingen" && <SettingsForm settings={data.settings} />}
    </section>
  );
}

/** The test result of one application: the type, a small bar per strength and the answers. */
function QuizResultView({ quiz }: { quiz: App["quiz"] }) {
  const [open, setOpen] = useState(false);
  const q = (quiz ?? {}) as {
    type?: string;
    scores?: Partial<Record<Trait, number>>;
    answers?: Record<string, string>;
  };
  const t = quizType(q.type);
  if (!t)
    return (
      <p className="text-xs text-muted-foreground">Geen testuitslag (aangemeld vóór de test).</p>
    );
  const max = Math.max(1, ...Object.values(q.scores ?? {}).map((n) => n ?? 0));
  return (
    <div className="rounded-2xl bg-secondary p-3 text-secondary-foreground">
      <p className="font-semibold">
        {t.emoji} {t.name}
      </p>
      <div className="mt-2 space-y-1">
        {(Object.keys(QUIZ_TYPES) as Trait[]).map((k) => (
          <div key={k} className="flex items-center gap-2 text-[11px]">
            <span className="w-24 shrink-0">
              {QUIZ_TYPES[k].emoji} {QUIZ_TYPES[k].name.replace("De ", "")}
            </span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-background/60">
              <span
                className="block h-full rounded-full bg-primary"
                style={{ width: `${((q.scores?.[k] ?? 0) / max) * 100}%` }}
              />
            </span>
            <span className="w-5 text-right tabular-nums">{q.scores?.[k] ?? 0}</span>
          </div>
        ))}
      </div>
      <button onClick={() => setOpen(!open)} className="mt-2 text-xs underline">
        {open ? "Antwoorden verbergen" : "Alle antwoorden bekijken"}
      </button>
      {open && (
        <ul className="mt-2 space-y-1 text-xs">
          {quizSummary(q.answers).map((s) => (
            <li key={s.question}>
              <span className="opacity-75">{s.question}</span>
              <br />
              <b>{s.answer}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Applications({ apps }: { apps: App[] }) {
  const qc = useQueryClient();
  const approve = useServerFn(approvePartner);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmReject, setConfirmReject] = useState<string | null>(null);
  async function yes(a: App) {
    setBusy(a.id);
    try {
      const r = await approve({ data: { applicationId: a.id } });
      if (r.mailed) toast.success(`Goedgekeurd! ${a.name} krijgt een mail met de code ${r.code}.`);
      else {
        await navigator.clipboard?.writeText(r.loginUrl).catch(() => {});
        toast(
          `Goedgekeurd, maar de mail kon niet weg. Code: ${r.code}. De link staat op je klembord om zelf te sturen.`,
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Goedkeuren lukte niet.");
    }
    setBusy(null);
    void qc.invalidateQueries({ queryKey: ["partners-admin"] });
  }
  async function no(a: App) {
    const { error } = await supabase
      .from("partner_applications")
      .update({ status: "afgewezen", decided_at: new Date().toISOString() })
      .eq("id", a.id);
    setConfirmReject(null);
    toast[error ? "error" : "success"](error ? "Afwijzen lukte niet." : "Afgewezen.");
    void qc.invalidateQueries({ queryKey: ["partners-admin"] });
  }
  if (apps.length === 0)
    return <p className="text-sm text-muted-foreground">Nog geen aanmeldingen.</p>;
  return (
    <div className="space-y-2">
      {apps.map((a) => (
        <article key={a.id} className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{a.name}</p>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
              {a.status === "nieuw"
                ? "🆕 Nieuw"
                : a.status === "goedgekeurd"
                  ? `✅ Goedgekeurd · ${a.code ?? ""}`
                  : "🙅 Afgewezen"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {a.email}
            {a.phone ? ` · ${a.phone}` : ""}
            {a.city ? ` · ${a.city}` : ""}
            {a.hours ? ` · ${a.hours}` : ""} · {new Date(a.created_at).toLocaleDateString("nl-NL")}
          </p>
          <p className="text-xs">
            Wil verdienen met:{" "}
            {(a.brands ?? ["project"])
              .map((b) => (isBrand(b) ? `${BRANDS[b].emoji} ${BRANDS[b].name}` : b))
              .join(" en ")}
          </p>
          <QuizResultView quiz={a.quiz} />
          {a.motivation && <p className="whitespace-pre-wrap">{a.motivation}</p>}
          {a.experience && (
            <p className="whitespace-pre-wrap text-xs text-muted-foreground">
              Ervaring: {a.experience}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {a.status !== "goedgekeurd" && (
              <Button
                size="sm"
                className="rounded-full"
                disabled={busy === a.id}
                onClick={() => void yes(a)}
              >
                {busy === a.id ? "Bezig…" : "Goedkeuren en mailen"}
              </Button>
            )}
            {a.status === "goedgekeurd" && (
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={busy === a.id}
                onClick={() => void yes(a)}
              >
                Mail opnieuw sturen
              </Button>
            )}
            {a.status === "nieuw" &&
              (confirmReject === a.id ? (
                <>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="rounded-full"
                    onClick={() => void no(a)}
                  >
                    Ja, afwijzen
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full"
                    onClick={() => setConfirmReject(null)}
                  >
                    Annuleer
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setConfirmReject(a.id)}
                >
                  Afwijzen
                </Button>
              ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function Leads({
  leads,
  payouts,
  nameOf,
  settings,
}: {
  leads: Lead[];
  payouts: Payout[];
  nameOf: (id: string) => string;
  settings: Settings;
}) {
  const [filter, setFilter] = useState<string>("open");
  const [market, setMarket] = useState<"alle" | Market>("alle");
  const shown = leads.filter(
    (l) =>
      (market === "alle" || marketOf(l.org_type) === market) &&
      (filter === "open"
        ? !["licentie", "geen_interesse", "dubbel"].includes(l.status)
        : filter === "alle" || l.status === filter),
  );
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <select
          value={market}
          onChange={(e) => setMarket(e.target.value as "alle" | Market)}
          className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
          aria-label="Markt"
        >
          <option value="alle">Beide markten</option>
          {(Object.keys(MARKETS) as Market[]).map((m) => (
            <option key={m} value={m}>
              {MARKETS[m].emoji} {MARKETS[m].label}
            </option>
          ))}
        </select>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
        >
          <option value="open">Nog bezig</option>
          <option value="alle">Alle</option>
          {Object.entries(LEAD_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.emoji} {v.label}
            </option>
          ))}
        </select>
      </div>
      {shown.length === 0 && <p className="text-sm text-muted-foreground">Niets in deze lijst.</p>}
      {shown.map((l) => (
        <LeadCard
          key={l.id}
          lead={l}
          payouts={payouts.filter((p) => p.lead_id === l.id)}
          partner={nameOf(l.partner_id)}
          settings={settings}
        />
      ))}
    </div>
  );
}

function LeadCard({
  lead: l,
  payouts,
  partner,
  settings,
}: {
  lead: Lead;
  payouts: Payout[];
  partner: string;
  settings: Settings;
}) {
  const qc = useQueryClient();
  const [status, setStatus] = useState(l.status);
  const [deal, setDeal] = useState(l.deal ?? "");
  const [saleType, setSaleType] = useState(l.sale_type ?? "");
  const [base, setBase] = useState("");
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [revenue, setRevenue] = useState(l.revenue != null ? String(l.revenue).replace(".", ",") : "");
  const [note, setNote] = useState(l.admin_note ?? "");
  const [fixed, setFixed] = useState(false);
  const [label, setLabel] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["partners-admin"] });
  async function save() {
    const value = revenue.trim() === "" ? null : (parseAmount(revenue) ?? NaN);
    if (value !== null && Number.isNaN(value)) {
      toast.error("Vul bij omzet een geldig bedrag in, of laat het leeg.");
      return;
    }
    const { error } = await supabase
      .from("partner_leads")
      .update({
        status,
        deal: deal || null,
        sale_type: saleType || null,
        revenue: value,
        admin_note: note.trim() || null,
      })
      .eq("id", l.id);
    toast[error ? "error" : "success"](error ? "Opslaan lukte niet." : "Opgeslagen.");
    void refresh();
  }
  const percent = isSaleType(saleType) ? salePercent(saleType, settings) : null;
  const baseValue = parseAmount(base);
  const preview = percent != null && baseValue != null ? commissionFor(baseValue, percent) : null;
  async function addPayout() {
    if (fixed) {
      // A fixed amount, such as the bonus for an appointment that took place: counts straight away.
      if (baseValue == null || label.trim().length < 2) {
        toast.error("Vul het bedrag in en schrijf erbij waarvoor het is, bijvoorbeeld ‘Gesprek gehad’.");
        return;
      }
      const { error } = await supabase.from("partner_payouts").insert({
        lead_id: l.id,
        amount: baseValue,
        label: label.trim(),
        school_paid_at: new Date().toISOString(),
      });
      toast[error ? "error" : "success"](error ? "Toevoegen lukte niet." : "Toegevoegd.");
      if (!error) {
        setBase("");
        setLabel("");
      }
      void refresh();
      return;
    }
    if (percent == null) {
      toast.error("Kies eerst wie heeft verkocht: lead aangebracht (10%) of zelf verkocht (20%).");
      return;
    }
    if (baseValue == null) {
      toast.error("Vul in wat de school heeft betaald of gaat betalen.");
      return;
    }
    const name =
      label.trim() || (l.deal === "maand" ? `Maand ${payouts.length + 1}` : "Jaarlicentie");
    if (name.length < 2) {
      toast.error("Schrijf erbij waarvoor het is, bijvoorbeeld ‘Maand 1’ of ‘Jaarlicentie’.");
      return;
    }
    // The database works out the amount from base_amount × percent (update-87).
    const { error } = await supabase.from("partner_payouts").insert({
      lead_id: l.id,
      amount: preview ?? 0,
      base_amount: baseValue,
      percent,
      label: name,
    });
    if (!error && saleType !== (l.sale_type ?? ""))
      await supabase.from("partner_leads").update({ sale_type: saleType }).eq("id", l.id);
    toast[error ? "error" : "success"](
      error
        ? "Toevoegen lukte niet."
        : "Toegevoegd. Hij telt mee zodra je ‘School heeft betaald’ aantikt.",
    );
    if (!error) {
      setBase("");
      setLabel("");
    }
    void refresh();
  }
  async function patchPayout(p: Payout, patch: Partial<Payout>, ok: string) {
    const { error } = await supabase.from("partner_payouts").update(patch).eq("id", p.id);
    toast[error ? "error" : "success"](error ? "Dat lukte niet." : ok);
    setCancelling(null);
    void refresh();
  }
  const st = leadStatus(l.status);
  const b: Brand = isBrand(l.brand) ? l.brand : "project";
  const field = "h-10 rounded-xl border border-input bg-background px-2 text-xs";
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{l.organisation}</p>
          <p className="text-xs text-muted-foreground">
            {l.brand === "project" && marketOf(l.org_type)
              ? `${MARKETS[marketOf(l.org_type)!].emoji} ${MARKETS[marketOf(l.org_type)!].label}`
              : `${BRANDS[b].emoji} ${brandName(l.brand)}`}{" "}
            · {orgTypeLabel(l.org_type)} · {l.city} · via{" "}
            {partner} · {new Date(l.created_at).toLocaleDateString("nl-NL")}
          </p>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
          {st.emoji} {st.label}
        </span>
      </div>
      <p className="text-xs">
        👤 {l.contact_name}
        {l.contact_role ? ` (${l.contact_role})` : ""}
        {l.contact_email && (
          <>
            {" · "}
            <a className="underline" href={`mailto:${l.contact_email}`}>
              {l.contact_email}
            </a>
          </>
        )}
        {l.contact_phone && (
          <>
            {" · "}
            <a className="underline" href={`tel:${l.contact_phone}`}>
              {l.contact_phone}
            </a>
          </>
        )}
      </p>
      {l.appointment_at && (
        <p className="text-xs">📅 {new Date(l.appointment_at).toLocaleString("nl-NL")}</p>
      )}
      {l.notes && <p className="whitespace-pre-wrap text-xs text-muted-foreground">{l.notes}</p>}
      <div className="grid grid-cols-2 gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={field}
          aria-label="Status"
        >
          {(Object.keys(LEAD_STATUS) as LeadStatus[]).map((k) => (
            <option key={k} value={k}>
              {LEAD_STATUS[k].emoji} {LEAD_STATUS[k].label}
            </option>
          ))}
        </select>
        <select
          value={deal}
          onChange={(e) => setDeal(e.target.value)}
          className={field}
          aria-label="Wat is er afgesproken"
        >
          <option value="">Afspraak: nog niets</option>
          {Object.entries(DEALS)
            .filter(([, d]) => d.brand === b)
            .map(([k, d]) => (
              <option key={k} value={k}>
                {d.label}
              </option>
            ))}
        </select>
      </div>
      <select
        value={saleType}
        onChange={(e) => setSaleType(e.target.value)}
        className={`${field} w-full`}
        aria-label="Wie heeft verkocht"
      >
        <option value="">Wie heeft verkocht? Nog niet bekend</option>
        {(Object.keys(SALE_TYPES) as SaleType[]).map((k) => (
          <option key={k} value={k}>
            {SALE_TYPES[k].emoji} {SALE_TYPES[k].label} ({percentLabel(salePercent(k, settings))})
          </option>
        ))}
      </select>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        placeholder="Korte notitie voor de klantenzoeker (mag leeg)"
        className={`${field} w-full`}
      />
      <label className="flex items-center gap-2 text-xs">
        <span className="shrink-0 font-semibold">💰 Omzet (wat de klant betaalt)</span>
        <input
          inputMode="decimal"
          value={revenue}
          onChange={(e) => setRevenue(e.target.value)}
          placeholder="€, bijv. 1499"
          className={`${field} w-full`}
        />
      </label>
      <Button size="sm" className="rounded-full" onClick={() => void save()}>
        Opslaan
      </Button>

      <div className="space-y-2 border-t border-border pt-2">
        <p className="text-xs font-semibold">💶 Commissie voor {partner}</p>
        {payouts.length === 0 && (
          <p className="text-xs text-muted-foreground">Nog niets toegevoegd.</p>
        )}
        {payouts.map((p) => {
          const ps = PAYOUT_STATE[payoutState(p)];
          const now = new Date().toISOString();
          return (
            <div key={p.id} className="space-y-1 rounded-2xl bg-muted/50 p-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={p.cancelled_at ? "line-through" : ""}>
                  {p.label} · <b>{amountLabel(p.amount)}</b>
                  {p.base_amount != null && p.percent != null
                    ? ` (${percentLabel(p.percent)} van ${amountLabel(p.base_amount)})`
                    : ""}
                </span>
                <span className="font-semibold">
                  {ps.emoji} {ps.label}
                </span>
              </div>
              {p.cancel_note && <p className="text-muted-foreground">Reden: {p.cancel_note}</p>}
              {cancelling === p.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  {p.paid_at
                    ? "Al uitbetaald: dit bedrag wordt verrekend. Vervallen?"
                    : "Annulering of terugbetaling? Vervallen?"}
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-7 rounded-full"
                    onClick={() =>
                      void patchPayout(
                        p,
                        { cancelled_at: now, cancel_note: l.deal === "maand" ? "Opgezegd" : "Geannuleerd of terugbetaald" },
                        "Op vervallen gezet.",
                      )
                    }
                  >
                    Ja
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 rounded-full" onClick={() => setCancelling(null)}>
                    Nee
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {p.cancelled_at ? (
                    <button
                      onClick={() => void patchPayout(p, { cancelled_at: null, cancel_note: null }, "Hersteld.")}
                      className="rounded-full border border-input px-2 py-1"
                    >
                      Herstellen
                    </button>
                  ) : (
                    <>
                      {!p.school_paid_at && (
                        <button
                          onClick={() => void patchPayout(p, { school_paid_at: now }, "Top! Nu telt de commissie.")}
                          className="rounded-full bg-primary px-2 py-1 font-semibold text-primary-foreground"
                        >
                          School heeft betaald
                        </button>
                      )}
                      {p.school_paid_at && (
                        <button
                          onClick={() =>
                            void patchPayout(p, { paid_at: p.paid_at ? null : now }, p.paid_at ? "Teruggezet." : "Gemarkeerd als uitbetaald.")
                          }
                          className="rounded-full border border-input px-2 py-1"
                        >
                          {p.paid_at
                            ? `✓ Uitbetaald ${new Date(p.paid_at).toLocaleDateString("nl-NL")}`
                            : "Markeer als uitbetaald"}
                        </button>
                      )}
                      <button
                        onClick={() => setCancelling(p.id)}
                        className="rounded-full border border-input px-2 py-1 text-muted-foreground"
                      >
                        Vervallen
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div className="grid grid-cols-[1fr_7rem_auto] gap-2">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={120}
            placeholder={l.deal === "maand" ? `Maand ${payouts.length + 1}` : "Jaarlicentie"}
            className={field}
          />
          <input
            inputMode="decimal"
            value={base}
            onChange={(e) => setBase(e.target.value)}
            placeholder={fixed ? "Bedrag €" : "School betaalt €"}
            aria-label={fixed ? "Vast bedrag in euro" : "Wat de school betaalt, in euro"}
            className={field}
          />
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => void addPayout()}
          >
            +
          </Button>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} />
          Vast bedrag, bijvoorbeeld voor een gesprek dat doorging
        </label>
        <p className="text-xs text-muted-foreground">
          {fixed
            ? "Een vast bedrag telt meteen mee."
            : percent == null
            ? "Kies hierboven wie heeft verkocht, dan rekent de app de commissie uit."
            : preview != null
              ? `Commissie: ${amountLabel(preview)} (${percentLabel(percent)}). Telt pas mee als de school heeft betaald.`
              : `Commissie: ${percentLabel(percent)} van wat de school betaalt.`}
        </p>
      </div>
    </article>
  );
}

function Partners({
  partners,
  leads,
  payouts,
}: {
  partners: { user_id: string; name: string; active: boolean; created_at: string; ref_code: string | null }[];
  leads: Lead[];
  payouts: Payout[];
}) {
  const qc = useQueryClient();
  async function toggle(uid: string, active: boolean) {
    const { error } = await supabase
      .from("partners")
      .update({ active: !active })
      .eq("user_id", uid);
    toast[error ? "error" : "success"](
      error ? "Dat lukte niet." : active ? "Op pauze gezet." : "Weer actief.",
    );
    void qc.invalidateQueries({ queryKey: ["partners-admin"] });
  }
  if (partners.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        Nog niemand heeft een account gemaakt met een goedgekeurde code.
      </p>
    );
  return (
    <div className="space-y-2">
      {partners.map((p) => {
        const mine = leads.filter((l) => l.partner_id === p.user_id);
        const e = earnings(
          payouts.filter((x) => x.partner_id === p.user_id),
          mine,
        );
        return (
          <article
            key={p.user_id}
            className="flex flex-wrap items-center gap-3 rounded-3xl bg-card p-4 text-sm shadow-soft"
          >
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {p.name}{" "}
                {!p.active && <span className="text-xs text-muted-foreground">(op pauze)</span>}
              </p>
              <p className="text-xs text-muted-foreground">
                {p.ref_code && <span className="font-mono">{p.ref_code} · </span>}
                {mine.length} doorgegeven · {e.counts["licentie"] ?? 0} klanten · omzet{" "}
                {amountLabel(revenueTotal(mine))} · verdiend {amountLabel(e.earned)} · onderweg{" "}
                {amountLabel(e.pending)} · nog te betalen {amountLabel(e.open)}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={() => void toggle(p.user_id, p.active)}
            >
              {p.active ? "Pauzeren" : "Weer actief"}
            </Button>
          </article>
        );
      })}
    </div>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const qc = useQueryClient();
  const [appt, setAppt] = useState(
    settings?.per_appointment == null ? "" : String(settings.per_appointment),
  );
  const [f, setF] = useState({
    lead_percent: String(settings?.lead_percent ?? 10).replace(".", ","),
    self_percent: String(settings?.self_percent ?? 20).replace(".", ","),
    studio_deal: settings?.studio_deal ?? "",
    studio_monthly: settings?.studio_monthly ?? "",
    payout_note: settings?.payout_note ?? "",
    whatsapp_group: settings?.whatsapp_group ?? "",
    owner_whatsapp: settings?.owner_whatsapp ?? "",
  });
  const set =
    (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setF({ ...f, [k]: e.target.value });
  async function save() {
    const a = appt.trim() === "" ? null : Number(appt.replace(",", "."));
    if (a != null && (!Number.isFinite(a) || a < 0)) {
      toast.error("Vul een geldig bedrag in voor een gesprek of laat het leeg.");
      return;
    }
    const group = f.whatsapp_group.trim();
    if (group && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/.test(group)) {
      toast.error(
        "De groepslink begint met https://chat.whatsapp.com/ (kopieer hem uit WhatsApp → Groepsinfo → Uitnodigen via link).",
      );
      return;
    }
    const owner = f.owner_whatsapp.trim() ? waNumber(f.owner_whatsapp) : "";
    if (owner && !/^[0-9]{9,15}$/.test(owner)) {
      toast.error("Vul je WhatsApp-nummer in, bijvoorbeeld 06 12345678.");
      return;
    }
    const t = (v: string) => v.trim() || null;
    const leadPct = parseAmount(f.lead_percent);
    const selfPct = parseAmount(f.self_percent);
    if (leadPct == null || selfPct == null || leadPct > 100 || selfPct > 100) {
      toast.error("Vul bij beide percentages een getal van 0 tot 100 in.");
      return;
    }
    const { error } = await supabase
      .from("partner_settings")
      .update({
        per_appointment: a,
        lead_percent: leadPct,
        self_percent: selfPct,
        studio_deal: t(f.studio_deal),
        studio_monthly: t(f.studio_monthly),
        payout_note: t(f.payout_note),
        whatsapp_group: group || null,
        owner_whatsapp: owner || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", true);
    toast[error ? "error" : "success"](
      error ? "Opslaan lukte niet." : "Opgeslagen. Klantenzoekers zien het meteen in hun portaal.",
    );
    void qc.invalidateQueries({ queryKey: ["partners-admin"] });
  }
  const field = "mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-sm";
  return (
    <div className="space-y-4 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <p className="text-xs text-muted-foreground">
        Het percentage gaat over wat de school betaalt. Per klant kies je bij Klanten wie heeft
        verkocht; de app rekent de commissie dan zelf uit. Een commissie telt pas mee als de school
        heeft betaald.
      </p>
      <div className="space-y-2">
        <p className="font-semibold">💛 Lespakketten (CeritaProject)</p>
        <label className="block">
          Per kennismakingsgesprek dat doorgaat (€)
          <input
            inputMode="decimal"
            className={field}
            value={appt}
            onChange={(e) => setAppt(e.target.value)}
          />
        </label>
        <label className="block">
          {SALE_TYPES.lead.emoji} {SALE_TYPES.lead.label} (%)
          <input inputMode="decimal" className={field} value={f.lead_percent} onChange={set("lead_percent")} />
        </label>
        <label className="block">
          {SALE_TYPES.zelf.emoji} {SALE_TYPES.zelf.label} (%)
          <input inputMode="decimal" className={field} value={f.self_percent} onChange={set("self_percent")} />
        </label>
      </div>
      <label className="block">
        <span className="font-semibold">Hoe en wanneer je uitbetaalt</span>
        <textarea
          rows={3}
          className="mt-1 w-full rounded-xl border border-input bg-background p-3 text-sm"
          value={f.payout_note}
          onChange={set("payout_note")}
          maxLength={1000}
          placeholder="Bijvoorbeeld: elke maand, na een factuur"
        />
      </label>
      <div className="space-y-2">
        <p className="font-semibold">💬 WhatsApp</p>
        <p className="text-xs text-muted-foreground">
          Maak in WhatsApp een groep, kies Groepsinfo → Uitnodigen via link en plak die link hier.
          Klantenzoekers zien hem in hun portaal en in de welkomstmail.
        </p>
        <label className="block">
          Link van de groep
          <input
            className={field}
            value={f.whatsapp_group}
            onChange={set("whatsapp_group")}
            placeholder="https://chat.whatsapp.com/…"
          />
        </label>
        <label className="block">
          Jouw WhatsApp-nummer (voor de knop ‘App ons direct’, mag leeg)
          <input
            className={field}
            type="tel"
            value={f.owner_whatsapp}
            onChange={set("owner_whatsapp")}
            placeholder="06 12345678"
          />
        </label>
      </div>
      <Button className="w-full rounded-full" onClick={() => void save()}>
        Opslaan
      </Button>
    </div>
  );
}

/** The pilot campaign: the five numbers to watch each week, against the first targets. */
function Campaign({ numbers }: { numbers: Record<CampaignId, number> }) {
  return (
    <div className="space-y-2 rounded-3xl bg-warm p-4 text-blush shadow-soft">
      <p className="font-semibold">🚀 Pilotcampagne: 30 dagen</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {CAMPAIGN_TARGETS.map((t) => {
          const n = numbers[t.id];
          const done = n >= t.target;
          return (
            <div key={t.id} className="rounded-2xl bg-background/80 p-2 text-center text-foreground">
              <p className="font-display text-xl">
                {n}
                <span className="text-sm text-muted-foreground"> / {t.target}</span>
              </p>
              <p className="text-[11px] font-semibold">
                {t.emoji} {t.label} {done ? "✅" : ""}
              </p>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] opacity-80">Streefcijfers om van te leren, geen beloftes.</p>
    </div>
  );
}
