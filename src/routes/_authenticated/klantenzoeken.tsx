import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  amountLabel,
  commissionLines,
  earnings,
  leadProblem,
  leadStatus,
  ORG_TYPES,
  orgTypeLabel,
  PARTNER_RULES,
  PARTNER_TIPS,
  type LeadInput,
} from "@/lib/partner";

export const Route = createFileRoute("/_authenticated/klantenzoeken")({
  head: () => ({ meta: [{ title: "Mijn portaal — klantenzoeker — CeritaProject" }] }),
  component: PartnerPortal,
});

type Tab = "resultaten" | "doorgeven" | "vergoedingen" | "tips";

/** The klantenzoeker's own portal: results, passing on an organisation, commission and tips. */
function PartnerPortal() {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const [tab, setTab] = useState<Tab>("resultaten");
  const { data } = useQuery({
    queryKey: ["partner-portal", uid],
    enabled: !!uid,
    queryFn: async () => {
      const [p, l, s] = await Promise.all([
        supabase
          .from("partners")
          .select("name, active, created_at")
          .eq("user_id", uid!)
          .maybeSingle(),
        supabase
          .from("partner_leads")
          .select("*")
          .eq("partner_id", uid!)
          .order("created_at", { ascending: false }),
        supabase.from("partner_settings").select("*").maybeSingle(),
      ]);
      return { partner: p.data, leads: l.data ?? [], settings: s.data, missing: !!p.error };
    },
  });
  if (!data) return <p className="pt-6 text-sm text-muted-foreground">Je portaal laden…</p>;
  if (!data.partner)
    return (
      <div className="mt-6 space-y-2 rounded-3xl bg-card p-6 text-center shadow-soft">
        <p className="text-3xl">💼</p>
        <h1 className="text-xl">
          {me?.isAdmin ? "Voorbeeld van het portaal" : "Je bent nog geen klantenzoeker"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {me?.isAdmin
            ? "Je bent zelf geen klantenzoeker, dus hier staan geen organisaties. Klantenzoekers beheer je in Beheer → Klantenzoekers."
            : "Meld je aan op ceritaproject.nl/klantenzoeker. Na goedkeuring krijg je een mail met je code."}
        </p>
      </div>
    );
  const e = earnings(data.leads);
  const tabs: [Tab, string][] = [
    ["resultaten", "📊 Resultaten"],
    ["doorgeven", "➕ Doorgeven"],
    ["vergoedingen", "💶 Vergoeding"],
    ["tips", "💡 Tips"],
  ];
  return (
    <div className="space-y-4 pt-2">
      <section className="rounded-3xl bg-warm p-5 text-blush shadow-soft">
        <p className="text-xs uppercase tracking-widest opacity-75">Klantenzoeker</p>
        <h1 className="mt-1 text-2xl">Hoi {data.partner.name} 👋</h1>
        <p className="mt-1 text-sm opacity-90">
          {data.partner.active
            ? "Fijn dat je CeritaProject helpt groeien. Hier zie je wat je hebt doorgegeven en verdiend."
            : "Je account staat op pauze. Neem contact met ons op als je weer aan de slag wilt."}
        </p>
      </section>

      <div
        role="tablist"
        aria-label="Portaal"
        className="grid grid-cols-4 gap-1 rounded-full bg-muted p-1 text-[11px] font-semibold"
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-full px-1 py-2 ${tab === id ? "bg-primary text-primary-foreground" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "resultaten" && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ["Doorgegeven", data.leads.length],
              ["Gesprekken", (e.counts["gesprek_gehad"] ?? 0) + (e.counts["licentie"] ?? 0)],
              ["Licenties", e.counts["licentie"] ?? 0],
            ].map(([label, n]) => (
              <div key={label} className="rounded-3xl bg-card p-3 shadow-soft">
                <p className="font-display text-2xl">{n}</p>
                <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ["Verdiend", e.earned],
              ["Uitbetaald", e.paid],
              ["Nog te krijgen", e.open],
            ].map(([label, n]) => (
              <div key={label} className="rounded-3xl bg-secondary p-3 text-secondary-foreground">
                <p className="font-display text-lg">{amountLabel(n as number)}</p>
                <p className="text-[11px] font-semibold">{label}</p>
              </div>
            ))}
          </div>
          <section className="space-y-2">
            <h2 className="text-lg">Mijn organisaties</h2>
            {data.leads.length === 0 && (
              <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
                Nog niets doorgegeven. Kijk bij Tips hoe je begint, en geef je eerste organisatie
                door bij Doorgeven.
              </p>
            )}
            {data.leads.map((l) => {
              const st = leadStatus(l.status);
              return (
                <article key={l.id} className="rounded-3xl bg-card p-4 text-sm shadow-soft">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{l.organisation}</p>
                      <p className="text-xs text-muted-foreground">
                        {orgTypeLabel(l.org_type)} · {l.city} ·{" "}
                        {new Date(l.created_at).toLocaleDateString("nl-NL")}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[11px] font-semibold">
                      {st.emoji} {st.label}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{l.admin_note || st.hint}</p>
                  {l.earned != null && (
                    <p className="mt-2 text-xs font-semibold">
                      💶 {amountLabel(l.earned)} {l.paid_at ? "· uitbetaald" : "· wordt uitbetaald"}
                    </p>
                  )}
                </article>
              );
            })}
          </section>
        </>
      )}

      {tab === "doorgeven" &&
        (data.partner.active ? (
          <LeadForm uid={uid!} onDone={() => setTab("resultaten")} />
        ) : (
          <p className="rounded-3xl bg-card p-4 text-sm shadow-soft">
            Je account staat op pauze, dus doorgeven kan nu niet.
          </p>
        ))}

      {tab === "vergoedingen" && (
        <section className="space-y-3">
          <div className="rounded-3xl bg-card p-4 shadow-soft">
            <h2 className="text-lg">Wat je verdient</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {commissionLines(
                data.settings ?? {
                  per_appointment: null,
                  per_licence: null,
                  licence_percent: null,
                },
              ).map((c) => (
                <li key={c.label} className="flex items-start justify-between gap-3">
                  <span>
                    {c.emoji} {c.label}
                  </span>
                  <span className="shrink-0 font-semibold">{c.value}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              Een gesprek telt als het echt is doorgegaan. Wie een organisatie het eerst doorgeeft,
              krijgt de commissie.
            </p>
          </div>
          <div className="rounded-3xl bg-card p-4 text-sm shadow-soft">
            <h2 className="text-lg">Uitbetaling</h2>
            <p className="mt-2 whitespace-pre-wrap">
              {data.settings?.payout_note ||
                "Hoe en wanneer we uitbetalen, staat hier zodra het bekend is. Bij elke organisatie zie je wat je ermee hebt verdiend en of het al is uitbetaald."}
            </p>
            <p className="mt-3 rounded-2xl bg-muted p-3 text-xs">
              Je werkt als zelfstandige voor CeritaProject, op commissiebasis. Je geeft je inkomsten
              zelf op bij de Belastingdienst. Twijfel je hoe? Vraag het na bij een boekhouder.
            </p>
          </div>
        </section>
      )}

      {tab === "tips" && (
        <section className="space-y-3">
          {PARTNER_TIPS.map((t) => (
            <div key={t.title} className="rounded-3xl bg-card p-4 shadow-soft">
              <h2 className="font-semibold">💡 {t.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t.text}</p>
            </div>
          ))}
          <div className="rounded-3xl bg-secondary p-4 text-secondary-foreground">
            <h2 className="font-semibold">✅ De afspraken</h2>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
              {PARTNER_RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}

const EMPTY: LeadInput = {
  organisation: "",
  org_type: "",
  city: "",
  contact_name: "",
  contact_role: "",
  contact_email: "",
  contact_phone: "",
  appointment_at: "",
  notes: "",
  consent: false,
};

/** Pass on an organisation that wants a kennismaking. */
function LeadForm({ uid, onDone }: { uid: string; onDone: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<LeadInput>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set =
    (k: keyof LeadInput) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setF({ ...f, [k]: e.target.value });
  async function send() {
    const problem = leadProblem(f);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase.from("partner_leads").insert({
      partner_id: uid,
      organisation: f.organisation.trim(),
      org_type: f.org_type,
      city: f.city.trim(),
      contact_name: f.contact_name.trim(),
      contact_role: f.contact_role.trim() || null,
      contact_email: f.contact_email.trim() || null,
      contact_phone: f.contact_phone.trim() || null,
      appointment_at: f.appointment_at ? new Date(f.appointment_at).toISOString() : null,
      notes: f.notes.trim() || null,
    });
    setBusy(false);
    if (error) {
      setError(
        error.message.includes("al doorgegeven")
          ? error.message
          : "Doorgeven lukte niet. Probeer het opnieuw.",
      );
      return;
    }
    toast.success("Doorgegeven! We nemen contact op met je contactpersoon 🎉");
    setF(EMPTY);
    void qc.invalidateQueries({ queryKey: ["partner-portal"] });
    onDone();
  }
  const field = "mt-1 w-full rounded-2xl border border-input bg-background px-3 py-2.5 text-sm";
  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <h2 className="text-lg">Organisatie doorgeven</h2>
      <p className="text-xs text-muted-foreground">
        Wil een school of organisatie kennismaken? Vul het hier in. CeritaProject neemt contact op
        en voert het gesprek.
      </p>
      <label className="block text-sm font-semibold">
        Naam van de organisatie *
        <input
          className={field}
          value={f.organisation}
          onChange={set("organisation")}
          maxLength={120}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm font-semibold">
          Soort *
          <select className={field} value={f.org_type} onChange={set("org_type")}>
            <option value="">Kies…</option>
            {ORG_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Plaats *
          <input className={field} value={f.city} onChange={set("city")} maxLength={80} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm font-semibold">
          Contactpersoon *
          <input
            className={field}
            value={f.contact_name}
            onChange={set("contact_name")}
            maxLength={80}
          />
        </label>
        <label className="block text-sm font-semibold">
          Functie
          <input
            className={field}
            value={f.contact_role}
            onChange={set("contact_role")}
            maxLength={80}
            placeholder="Bijv. zorgcoördinator"
          />
        </label>
        <label className="block text-sm font-semibold">
          E-mailadres
          <input
            className={field}
            type="email"
            value={f.contact_email}
            onChange={set("contact_email")}
            maxLength={200}
          />
        </label>
        <label className="block text-sm font-semibold">
          Telefoon
          <input
            className={field}
            type="tel"
            value={f.contact_phone}
            onChange={set("contact_phone")}
            maxLength={30}
          />
        </label>
      </div>
      <label className="block text-sm font-semibold">
        Afgesproken moment{" "}
        <span className="font-normal text-muted-foreground">(als je dat al weet)</span>
        <input
          className={field}
          type="datetime-local"
          value={f.appointment_at}
          onChange={set("appointment_at")}
        />
      </label>
      <label className="block text-sm font-semibold">
        Notities
        <textarea
          className={field}
          rows={3}
          value={f.notes}
          onChange={set("notes")}
          maxLength={1000}
          placeholder="Waar hebben jullie het over gehad?"
        />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={f.consent}
          onChange={(e) => setF({ ...f, consent: e.target.checked })}
          className="mt-1 size-5 shrink-0"
        />
        <span>
          Mijn contactpersoon weet dat CeritaProject contact opneemt, en vindt dat goed. *
        </span>
      </label>
      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive"
        >
          {error}
        </p>
      )}
      <Button className="w-full rounded-full" disabled={busy} onClick={() => void send()}>
        {busy ? "Bezig…" : "Doorgeven"}
      </Button>
    </section>
  );
}
