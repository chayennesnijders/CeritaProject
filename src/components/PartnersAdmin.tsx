import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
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
  orgTypeLabel,
  revenueTotal,
  waNumber,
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
      if (a.error) throw a.error;
      if (pay.error) throw pay.error;
      return {
        apps: a.data ?? [],
        partners: p.data ?? [],
        leads: l.data ?? [],
        payouts: pay.data ?? [],
        settings: s.data,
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
      <p className="text-xs text-muted-foreground">
        Mensen die vanuit huis klanten zoeken voor CeritaProject en CeritaStudio, op commissiebasis.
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
      {view === "klanten" && <Leads leads={data.leads} payouts={data.payouts} nameOf={nameOf} />}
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
}: {
  leads: Lead[];
  payouts: Payout[];
  nameOf: (id: string) => string;
}) {
  const [filter, setFilter] = useState<string>("open");
  const [brand, setBrand] = useState<"alle" | Brand>("alle");
  const shown = leads.filter(
    (l) =>
      (brand === "alle" || l.brand === brand) &&
      (filter === "open"
        ? !["licentie", "geen_interesse", "dubbel"].includes(l.status)
        : filter === "alle" || l.status === filter),
  );
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <select
          value={brand}
          onChange={(e) => setBrand(e.target.value as "alle" | Brand)}
          className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
        >
          <option value="alle">Beide merken</option>
          {(Object.keys(BRANDS) as Brand[]).map((b) => (
            <option key={b} value={b}>
              {BRANDS[b].emoji} {BRANDS[b].name}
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
        />
      ))}
    </div>
  );
}

function LeadCard({
  lead: l,
  payouts,
  partner,
}: {
  lead: Lead;
  payouts: Payout[];
  partner: string;
}) {
  const qc = useQueryClient();
  const [status, setStatus] = useState(l.status);
  const [deal, setDeal] = useState(l.deal ?? "");
  const [revenue, setRevenue] = useState(l.revenue != null ? String(l.revenue).replace(".", ",") : "");
  const [note, setNote] = useState(l.admin_note ?? "");
  const [amount, setAmount] = useState("");
  const [label, setLabel] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["partners-admin"] });
  async function save() {
    // "1.499,50" or "1499,50" (Dutch) and "1499.50" all mean the same amount.
    const raw = revenue.trim().replace(/[€\s]/g, "");
    const typed =
      raw.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(raw)
        ? raw.replace(/\./g, "").replace(",", ".")
        : raw;
    const value = typed === "" ? null : Number(typed);
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      toast.error("Vul bij omzet een geldig bedrag in, of laat het leeg.");
      return;
    }
    const { error } = await supabase
      .from("partner_leads")
      .update({ status, deal: deal || null, revenue: value, admin_note: note.trim() || null })
      .eq("id", l.id);
    toast[error ? "error" : "success"](error ? "Opslaan lukte niet." : "Opgeslagen.");
    void refresh();
  }
  async function addPayout() {
    const value = Number(amount.replace(",", "."));
    if (!Number.isFinite(value) || value < 0 || amount.trim() === "") {
      toast.error("Vul een geldig bedrag in.");
      return;
    }
    if (label.trim().length < 2) {
      toast.error("Schrijf erbij waarvoor het is, bijvoorbeeld ‘Maand 1’ of ‘Deal website’.");
      return;
    }
    const { error } = await supabase
      .from("partner_payouts")
      .insert({ lead_id: l.id, amount: value, label: label.trim() });
    toast[error ? "error" : "success"](
      error ? "Toevoegen lukte niet." : "Toegevoegd. De klantenzoeker ziet het meteen.",
    );
    if (!error) {
      setAmount("");
      setLabel("");
    }
    void refresh();
  }
  async function markPaid(p: Payout) {
    const { error } = await supabase
      .from("partner_payouts")
      .update({ paid_at: p.paid_at ? null : new Date().toISOString() })
      .eq("id", p.id);
    if (error) toast.error("Dat lukte niet.");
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
            {BRANDS[b].emoji} {brandName(l.brand)} · {orgTypeLabel(l.org_type)} · {l.city} · via{" "}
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
        {payouts.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-2 text-xs">
            <span>
              {p.label} · <b>{amountLabel(p.amount)}</b>
            </span>
            <button
              onClick={() => void markPaid(p)}
              className="rounded-full border border-input px-2 py-1"
            >
              {p.paid_at
                ? `✓ Betaald ${new Date(p.paid_at).toLocaleDateString("nl-NL")}`
                : "Markeer als betaald"}
            </button>
          </div>
        ))}
        <div className="grid grid-cols-[1fr_6rem_auto] gap-2">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={120}
            placeholder="Bijv. Maand 1, Jaarlicentie"
            className={field}
          />
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="€"
            aria-label="Bedrag in euro"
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
                {amountLabel(revenueTotal(mine))} · verdiend {amountLabel(e.earned)} · nog te betalen{" "}
                {amountLabel(e.open)}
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
    project_monthly: settings?.project_monthly ?? "",
    project_yearly: settings?.project_yearly ?? "",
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
    const { error } = await supabase
      .from("partner_settings")
      .update({
        per_appointment: a,
        project_monthly: t(f.project_monthly),
        project_yearly: t(f.project_yearly),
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
        Schrijf de commissie zoals klantenzoekers hem lezen, bijvoorbeeld ‘10% van de eerste 12
        maanden’ of ‘€ 50 per jaarlicentie’. Leeg = ‘volgt binnenkort’. Wat iemand echt verdient,
        voeg je per klant toe bij Klanten.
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
          Per licentie met een maandabonnement
          <input
            className={field}
            value={f.project_monthly}
            onChange={set("project_monthly")}
            maxLength={200}
          />
        </label>
        <label className="block">
          Per licentie met een jaarabonnement
          <input
            className={field}
            value={f.project_yearly}
            onChange={set("project_yearly")}
            maxLength={200}
          />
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
