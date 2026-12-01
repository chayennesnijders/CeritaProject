import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { approvePartner } from "@/lib/partner.functions";
import {
  amountLabel,
  earnings,
  LEAD_STATUS,
  leadStatus,
  orgTypeLabel,
  type LeadStatus,
} from "@/lib/partner";

type View = "aanmeldingen" | "organisaties" | "klantenzoekers" | "bedragen";

/**
 * Beheer → Klantenzoekers: approve sign-ups (which mails the code and login link), follow every
 * organisation they pass on, fill in what they earned and mark it paid, and set the amounts.
 */
export function PartnersAdmin() {
  const [view, setView] = useState<View>("aanmeldingen");
  const { data, error } = useQuery({
    queryKey: ["partners-admin"],
    queryFn: async () => {
      const [a, p, l, s] = await Promise.all([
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
        supabase.from("partner_settings").select("*").maybeSingle(),
      ]);
      if (a.error) throw a.error;
      return { apps: a.data ?? [], partners: p.data ?? [], leads: l.data ?? [], settings: s.data };
    },
  });
  if (error)
    return (
      <p className="text-sm text-muted-foreground">
        Plak eerst update-81 in Supabase, dan verschijnen de klantenzoekers hier.
      </p>
    );
  if (!data) return <p className="text-sm text-muted-foreground">Laden…</p>;
  const nameOf = (uid: string) =>
    data.partners.find((p) => p.user_id === uid)?.name ?? "Klantenzoeker";
  const open = data.apps.filter((a) => a.status === "nieuw").length;
  const views: [View, string][] = [
    ["aanmeldingen", `Aanmeldingen${open ? ` (${open})` : ""}`],
    ["organisaties", "Organisaties"],
    ["klantenzoekers", "Klantenzoekers"],
    ["bedragen", "Bedragen"],
  ];
  return (
    <section className="space-y-3">
      <h2 className="text-lg">💼 Klantenzoekers</h2>
      <p className="text-xs text-muted-foreground">
        Mensen die vanuit huis scholen en organisaties voor CeritaProject zoeken, op commissiebasis.
        Ze melden zich aan op ceritaproject.nl/klantenzoeker.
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
      {view === "organisaties" && (
        <Leads leads={data.leads} nameOf={nameOf} settings={data.settings} />
      )}
      {view === "klantenzoekers" && <Partners partners={data.partners} leads={data.leads} />}
      {view === "bedragen" && <Amounts settings={data.settings} />}
    </section>
  );
}

type App = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  city: string | null;
  hours: string | null;
  experience: string | null;
  motivation: string;
  status: string;
  code: string | null;
  created_at: string;
};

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
          <p className="whitespace-pre-wrap">{a.motivation}</p>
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

type Lead = {
  id: string;
  partner_id: string;
  organisation: string;
  org_type: string;
  city: string;
  contact_name: string;
  contact_role: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  appointment_at: string | null;
  notes: string | null;
  status: string;
  earned: number | null;
  paid_at: string | null;
  admin_note: string | null;
  created_at: string;
};
type Settings = {
  per_appointment: number | null;
  per_licence: number | null;
  licence_percent: number | null;
  payout_note: string | null;
} | null;

function Leads({
  leads,
  nameOf,
  settings,
}: {
  leads: Lead[];
  nameOf: (id: string) => string;
  settings: Settings;
}) {
  const [filter, setFilter] = useState<string>("open");
  const shown = leads.filter((l) =>
    filter === "open"
      ? !["licentie", "geen_interesse", "dubbel"].includes(l.status)
      : filter === "alle" || l.status === filter,
  );
  return (
    <div className="space-y-2">
      <select
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
      >
        <option value="open">Nog bezig</option>
        <option value="alle">Alle</option>
        {Object.entries(LEAD_STATUS).map(([k, v]) => (
          <option key={k} value={k}>
            {v.emoji} {v.label}
          </option>
        ))}
      </select>
      {shown.length === 0 && <p className="text-sm text-muted-foreground">Niets in deze lijst.</p>}
      {shown.map((l) => (
        <LeadCard key={l.id} lead={l} partner={nameOf(l.partner_id)} settings={settings} />
      ))}
    </div>
  );
}

function LeadCard({
  lead: l,
  partner,
  settings,
}: {
  lead: Lead;
  partner: string;
  settings: Settings;
}) {
  const qc = useQueryClient();
  const [status, setStatus] = useState(l.status);
  const [earned, setEarned] = useState(l.earned == null ? "" : String(l.earned));
  const [note, setNote] = useState(l.admin_note ?? "");
  // Suggest the amount from Bedragen when the status changes and nothing is filled in yet.
  function pick(s: string) {
    setStatus(s);
    if (earned) return;
    const appt = settings?.per_appointment ?? null;
    const lic = settings?.per_licence ?? null;
    if (s === "gesprek_gehad" && appt != null) setEarned(String(appt));
    if (s === "licentie" && (appt != null || lic != null))
      setEarned(String((appt ?? 0) + (lic ?? 0)));
  }
  async function save(extra: { paid_at?: string | null } = {}) {
    const value = earned.trim() === "" ? null : Number(earned.replace(",", "."));
    if (value != null && (!Number.isFinite(value) || value < 0)) {
      toast.error("Vul een geldig bedrag in.");
      return;
    }
    const { error } = await supabase
      .from("partner_leads")
      .update({ status, earned: value, admin_note: note.trim() || null, ...extra })
      .eq("id", l.id);
    toast[error ? "error" : "success"](error ? "Opslaan lukte niet." : "Opgeslagen.");
    void qc.invalidateQueries({ queryKey: ["partners-admin"] });
  }
  const st = leadStatus(l.status);
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{l.organisation}</p>
          <p className="text-xs text-muted-foreground">
            {orgTypeLabel(l.org_type)} · {l.city} · via {partner} ·{" "}
            {new Date(l.created_at).toLocaleDateString("nl-NL")}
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
          onChange={(e) => pick(e.target.value)}
          className="h-10 rounded-xl border border-input bg-background px-2 text-xs"
        >
          {(Object.keys(LEAD_STATUS) as LeadStatus[]).map((k) => (
            <option key={k} value={k}>
              {LEAD_STATUS[k].emoji} {LEAD_STATUS[k].label}
            </option>
          ))}
        </select>
        <input
          inputMode="decimal"
          value={earned}
          onChange={(e) => setEarned(e.target.value)}
          placeholder="Verdiend (€)"
          aria-label="Verdiend in euro"
          className="h-10 rounded-xl border border-input bg-background px-2 text-xs"
        />
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        placeholder="Korte notitie voor de klantenzoeker (mag leeg)"
        className="h-10 w-full rounded-xl border border-input bg-background px-2 text-xs"
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" className="rounded-full" onClick={() => void save()}>
          Opslaan
        </Button>
        {l.earned != null && !l.paid_at && (
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => void save({ paid_at: new Date().toISOString() })}
          >
            Uitbetaald ✓
          </Button>
        )}
        {l.paid_at && (
          <span className="self-center text-xs text-muted-foreground">
            Uitbetaald op {new Date(l.paid_at).toLocaleDateString("nl-NL")}
          </span>
        )}
      </div>
    </article>
  );
}

function Partners({
  partners,
  leads,
}: {
  partners: { user_id: string; name: string; active: boolean; created_at: string }[];
  leads: Lead[];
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
        const e = earnings(mine);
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
                {mine.length} doorgegeven · {e.counts["licentie"] ?? 0} licenties · verdiend{" "}
                {amountLabel(e.earned)} · nog te betalen {amountLabel(e.open)}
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

function Amounts({ settings }: { settings: Settings }) {
  const qc = useQueryClient();
  const str = (n: number | null | undefined) => (n == null ? "" : String(n));
  const [appt, setAppt] = useState(str(settings?.per_appointment));
  const [lic, setLic] = useState(str(settings?.per_licence));
  const [pct, setPct] = useState(str(settings?.licence_percent));
  const [note, setNote] = useState(settings?.payout_note ?? "");
  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
  async function save() {
    const a = num(appt);
    const b = num(lic);
    const c = num(pct);
    if ([a, b, c].some((v) => v != null && (!Number.isFinite(v) || v < 0))) {
      toast.error("Vul geldige bedragen in, of laat een vak leeg.");
      return;
    }
    const { error } = await supabase
      .from("partner_settings")
      .update({
        per_appointment: a,
        per_licence: b,
        licence_percent: c,
        payout_note: note.trim() || null,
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
    <div className="space-y-3 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <p className="text-xs text-muted-foreground">
        Laat een vak leeg zolang je het nog niet weet: klantenzoekers zien dan ‘volgt binnenkort’.
        Je vult per organisatie zelf in wat iemand heeft verdiend; deze bedragen worden daar alvast
        als voorstel ingevuld.
      </p>
      <label className="block font-semibold">
        Per kennismakingsgesprek dat doorgaat (€)
        <input
          inputMode="decimal"
          className={field}
          value={appt}
          onChange={(e) => setAppt(e.target.value)}
        />
      </label>
      <label className="block font-semibold">
        Per afgesloten licentie (€)
        <input
          inputMode="decimal"
          className={field}
          value={lic}
          onChange={(e) => setLic(e.target.value)}
        />
      </label>
      <label className="block font-semibold">
        Of: percentage van het eerste licentiejaar (%)
        <input
          inputMode="decimal"
          className={field}
          value={pct}
          onChange={(e) => setPct(e.target.value)}
        />
      </label>
      <label className="block font-semibold">
        Hoe en wanneer je uitbetaalt
        <textarea
          rows={3}
          className="mt-1 w-full rounded-xl border border-input bg-background p-3 text-sm"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
          placeholder="Bijvoorbeeld: elke maand, na een factuur of een betaalverzoek"
        />
      </label>
      <Button className="w-full rounded-full" onClick={() => void save()}>
        Opslaan
      </Button>
    </div>
  );
}
