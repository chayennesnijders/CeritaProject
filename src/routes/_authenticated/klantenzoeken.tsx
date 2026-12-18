import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { OrgTypeOptions } from "@/components/OrgTypeOptions";
import { salesLinkFor } from "@/lib/sales-page";
import {
  amountLabel,
  BRANDS,
  brandName,
  commissionLines,
  dealLabel,
  earnings,
  intakeLinkFor,
  isBrand,
  leadProblem,
  leadStatus,
  licenseExplained,
  marketOf,
  MARKETS,
  orgTypeLabel,
  packagesFor,
  PAYOUT_STATE,
  payoutState,
  percentLabel,
  SALE_TYPES,
  isSaleType,
  PARTNER_RULES,
  PARTNER_TIPS,
  pitchMessage,
  revenueTotal,
  salesFaq,
  type Market,
  whatsappLinks,
  type LeadInput,
} from "@/lib/partner";

export const Route = createFileRoute("/_authenticated/klantenzoeken")({
  head: () => ({ meta: [{ title: "Mijn portaal — klantenzoeker — CeritaProject" }] }),
  component: PartnerPortal,
});

type Tab = "resultaten" | "doorgeven" | "materiaal" | "vergoeding" | "samen";

async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Kopiëren lukte niet. Houd de tekst ingedrukt om hem te kopiëren.");
  }
}

/**
 * The klantenzoeker's own portal for the lesson packages: results and revenue, passing on a school
 * (with their own code and link), sales material, commission, and tips and WhatsApp.
 */
function PartnerPortal() {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const [tab, setTab] = useState<Tab>("resultaten");
  const { data } = useQuery({
    queryKey: ["partner-portal", uid],
    enabled: !!uid,
    queryFn: async () => {
      const [p, l, pay, s] = await Promise.all([
        supabase
          .from("partners")
          .select("name, active, created_at, ref_code")
          .eq("user_id", uid!)
          .maybeSingle(),
        supabase
          .from("partner_leads")
          .select("*")
          .eq("partner_id", uid!)
          .order("created_at", { ascending: false }),
        supabase
          .from("partner_payouts")
          .select("*")
          .eq("partner_id", uid!)
          .order("created_at", { ascending: false }),
        supabase.from("partner_settings").select("*").maybeSingle(),
      ]);
      return { partner: p.data, leads: l.data ?? [], payouts: pay.data ?? [], settings: s.data };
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
            ? "Je bent zelf geen klantenzoeker, dus hier staan geen klanten. Klantenzoekers beheer je in Beheer → Klantenzoekers."
            : "Meld je aan op ceritaproject.nl/klantenzoeker. Na goedkeuring krijg je een mail met je code."}
        </p>
      </div>
    );
  const e = earnings(data.payouts, data.leads);
  const wa = whatsappLinks(data.settings);
  const lines = commissionLines(data.settings);
  // The central sales page with their code; the old intake link only while no code exists yet.
  const code = data.partner.ref_code;
  const link = code ? salesLinkFor(code) : intakeLinkFor(null, uid!);
  const tabs: [Tab, string][] = [
    ["resultaten", "📊 Resultaat"],
    ["doorgeven", "➕ Doorgeven"],
    ["materiaal", "📦 Materiaal"],
    ["vergoeding", "💶 Geld"],
    ["samen", "💬 Samen"],
  ];
  return (
    <div className="space-y-4 pt-2">
      <section className="rounded-3xl bg-warm p-5 text-blush shadow-soft">
        <p className="text-xs uppercase tracking-widest opacity-75">Klantenzoeker</p>
        <h1 className="mt-1 text-2xl">Hoi {data.partner.name} 👋</h1>
        <p className="mt-1 text-sm opacity-90">
          {data.partner.active
            ? "Hier zie je wie je hebt doorgegeven en wat je hebt verdiend."
            : "Je account staat op pauze. Neem contact met ons op als je weer aan de slag wilt."}
        </p>
      </section>

      <div
        role="tablist"
        aria-label="Portaal"
        className="grid grid-cols-5 gap-1 rounded-full bg-muted p-1 text-[11px] font-semibold"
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
              ["Klanten", e.counts["licentie"] ?? 0],
            ].map(([label, n]) => (
              <div key={label} className="rounded-3xl bg-card p-3 shadow-soft">
                <p className="font-display text-2xl">{n}</p>
                <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 text-center">
            {[
              ["Omzet van mijn klanten", revenueTotal(data.leads)],
              ["Onderweg (school betaalt nog)", e.pending],
              ["Verdiend", e.earned],
              ["Uitbetaald", e.paid],
              [e.open < 0 ? "Te verrekenen" : "Nog te krijgen", e.open],
            ].map(([label, n], i) => (
              <div
                key={label}
                className={`rounded-3xl bg-secondary p-3 text-secondary-foreground ${i === 4 ? "col-span-2" : ""}`}
              >
                <p className="font-display text-lg">{amountLabel(n as number)}</p>
                <p className="text-[11px] font-semibold">{label}</p>
              </div>
            ))}
          </div>
          <section className="space-y-2">
            <h2 className="text-lg">Mijn klanten</h2>
            {data.leads.length === 0 && (
              <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
                Nog niemand doorgegeven. Kijk bij Samen voor tips en geef je eerste klant door bij
                Doorgeven.
              </p>
            )}
            {data.leads.map((l) => {
              const st = leadStatus(l.status);
              const pays = data.payouts.filter((p) => p.lead_id === l.id);
              return (
                <article key={l.id} className="rounded-3xl bg-card p-4 text-sm shadow-soft">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{l.organisation}</p>
                      <p className="text-xs text-muted-foreground">
                        {l.brand === "project"
                          ? `${MARKETS[marketOf(l.org_type) ?? "welzijn"].emoji} ${MARKETS[marketOf(l.org_type) ?? "welzijn"].label}`
                          : `${isBrand(l.brand) ? BRANDS[l.brand].emoji : "💛"} ${brandName(l.brand)}`}{" "}
                        ·{" "}
                        {orgTypeLabel(l.org_type)} · {l.city}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[11px] font-semibold">
                      {st.emoji} {st.label}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {dealLabel(l.deal) ? `${dealLabel(l.deal)} · ` : ""}
                    {isSaleType(l.sale_type) ? `${SALE_TYPES[l.sale_type].emoji} ${SALE_TYPES[l.sale_type].label} · ` : ""}
                    {l.revenue != null ? `Omzet ${amountLabel(l.revenue)} · ` : ""}
                    {l.admin_note || st.hint}
                  </p>
                  {pays.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs">
                      {pays.map((p) => {
                        const ps = PAYOUT_STATE[payoutState(p)];
                        return (
                          <li key={p.id} className="flex justify-between gap-2">
                            <span className={p.cancelled_at ? "line-through" : ""}>
                              💶 {p.label}
                              {p.base_amount != null && p.percent != null
                                ? ` · ${percentLabel(p.percent)} van ${amountLabel(p.base_amount)}`
                                : ""}
                            </span>
                            <span className="shrink-0 text-right font-semibold">
                              {amountLabel(p.amount)} {ps.emoji}
                              <span className="block text-[10px] font-normal text-muted-foreground">
                                {ps.label}
                              </span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </article>
              );
            })}
          </section>
        </>
      )}

      {tab === "doorgeven" &&
        (data.partner.active ? (
          <>
            <IntakeLink link={link} code={data.partner.ref_code} />
            <LeadForm uid={uid!} onDone={() => setTab("resultaten")} />
          </>
        ) : (
          <p className="rounded-3xl bg-card p-4 text-sm shadow-soft">
            Je account staat op pauze, dus doorgeven kan nu niet.
          </p>
        ))}

      {tab === "materiaal" && <SalesMaterial name={data.partner.name} code={code} fallback={link} />}

      {tab === "vergoeding" && (
        <section className="space-y-3">
          {(["project"] as const).map((b) => (
            <div key={b} className="rounded-3xl bg-card p-4 shadow-soft">
              <h2 className="text-lg">
                {BRANDS[b].emoji} Lespakketten
              </h2>
              <ul className="mt-2 space-y-2 text-sm">
                {lines[b].map((c) => (
                  <li key={c.label} className="flex items-start justify-between gap-3">
                    <span>
                      {c.emoji} {c.label}
                    </span>
                    <span className="shrink-0 text-right font-semibold">{c.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="rounded-3xl bg-card p-4 text-sm shadow-soft">
            <h2 className="text-lg">Uitbetaling</h2>
            <p className="mt-2 whitespace-pre-wrap">
              {data.settings?.payout_note ||
                "Hoe en wanneer we uitbetalen, staat hier zodra het bekend is. Bij elke klant zie je wat je ermee verdient. Een commissie telt pas als de school heeft betaald (⏳ → ✅). Zegt een school op of krijgt ze geld terug, dan vervalt die commissie (✖️). Bij een maandabonnement komt er elke maand een regel bij."}
            </p>
            <p className="mt-3 rounded-2xl bg-muted p-3 text-xs">
              Je werkt als zelfstandige, op commissiebasis. Je geeft je inkomsten zelf op bij de
              Belastingdienst. Twijfel je hoe? Vraag het na bij een boekhouder.
            </p>
          </div>
        </section>
      )}

      {tab === "samen" && (
        <section className="space-y-3">
          <div className="rounded-3xl bg-[#e7f8ee] p-4 text-[#123d24] shadow-soft">
            <h2 className="text-lg">💬 Samen sparren</h2>
            <p className="mt-1 text-sm">
              In de WhatsApp-groep wissel je tips en successen uit met de andere klantenzoekers. Let
              op: in een groep ziet iedereen je telefoonnummer.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {wa.group ? (
                <a
                  href={wa.group}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-[#1f8f4e] px-4 py-2 text-sm font-semibold text-white"
                >
                  Naar de WhatsApp-groep
                </a>
              ) : (
                <span className="rounded-full bg-white/60 px-4 py-2 text-sm">
                  De groep komt eraan
                </span>
              )}
              {wa.owner && (
                <a
                  href={wa.owner}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border-2 border-[#1f8f4e] px-4 py-2 text-sm font-semibold"
                >
                  App ons direct
                </a>
              )}
            </div>
          </div>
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

/**
 * The klantenzoeker's own code and intake link for schools: a school that comes through the link, or
 * types the code in the intake, lands among their customers by itself (submit_school_intake, update-86).
 */
function IntakeLink({ link, code }: { link: string; code: string | null }) {
  return (
    <section className="space-y-2 rounded-3xl bg-secondary p-4 text-secondary-foreground">
      <h2 className="text-lg">🔗 Jouw code en link</h2>
      {code && (
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-xl bg-background/70 px-3 py-1.5 font-mono text-xl tracking-wider">
            {code}
          </code>
          <Button size="sm" variant="outline" className="rounded-full" onClick={() => void copyText(code, "Code gekopieerd 📋")}>
            Kopieer code
          </Button>
        </div>
      )}
      <p className="text-sm">
        Stuur de link naar een school of organisatie: dat is onze verkooppagina met jouw code erin.
        Doen ze daarna de intake, dan staan ze vanzelf bij jouw klanten. Bellen ze liever? Dan
        vullen ze je code in bij de intake.
      </p>
      <p className="break-all rounded-2xl bg-background/70 p-2 font-mono text-xs">{link}</p>
      <Button size="sm" className="rounded-full" onClick={() => void copyText(link, "Link gekopieerd 📋")}>
        Kopieer link
      </Button>
    </section>
  );
}

/**
 * Everything to explain the lesson packages, per market (onderwijs or jeugd en welzijn): what a licence
 * is, the packages that fit, a ready message and answers to common questions. No prices.
 */
function SalesMaterial({ name, code, fallback }: { name: string; code: string | null; fallback: string }) {
  const [market, setMarket] = useState<Market>("onderwijs");
  const m = MARKETS[market];
  // Straight to the right entrance of the sales page: scholen or jongerenorganisaties.
  const link = code ? salesLinkFor(code, market === "onderwijs" ? "scholen" : "jongerenwerk") : fallback;
  const pitch = pitchMessage(name, link, market);
  return (
    <section className="space-y-3">
      <div role="tablist" aria-label="Markt" className="grid grid-cols-2 gap-2">
        {(Object.keys(MARKETS) as Market[]).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={market === k}
            onClick={() => setMarket(k)}
            className={`rounded-2xl border-2 p-3 text-left text-sm ${market === k ? "border-primary bg-primary/10" : "border-input"}`}
          >
            <span className="block font-semibold">
              {MARKETS[k].emoji} {MARKETS[k].label}
            </span>
          </button>
        ))}
      </div>
      <div className="rounded-3xl bg-warm p-4 text-blush shadow-soft">
        <p className="text-sm">
          <b>Voor wie:</b> {m.who}.
        </p>
        <p className="mt-1 text-sm">
          <b>Jouw verhaal:</b> {m.pitch}.
        </p>
      </div>
      <div className="rounded-3xl bg-card p-4 shadow-soft">
        <h2 className="text-lg">🔑 Wat is een licentie?</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {licenseExplained(market).map((x) => (
            <li key={x.text}>
              {x.emoji} {x.text}
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-2">
        <h2 className="text-lg">📦 De pakketten</h2>
        {packagesFor(market).map((p) => (
          <div key={p.id} className="rounded-3xl bg-card p-4 text-sm shadow-soft">
            <p className="font-semibold">
              {p.emoji} {p.name}
            </p>
            <p className="mt-1">{p.who}</p>
            <p className="text-muted-foreground">{p.why}</p>
          </div>
        ))}
        <p className="rounded-2xl bg-muted p-3 text-xs">
          Prijzen noem je nooit zelf. Die bespreken wij in het gesprek, passend bij het pakket.
        </p>
      </div>
      <div className="space-y-2 rounded-3xl bg-secondary p-4 text-secondary-foreground">
        <h2 className="text-lg">✉️ Kant-en-klaar bericht</h2>
        <p className="whitespace-pre-wrap rounded-2xl bg-background/70 p-3 text-sm">{pitch}</p>
        <Button size="sm" className="rounded-full" onClick={() => void copyText(pitch, "Bericht gekopieerd 📋")}>
          Kopieer bericht
        </Button>
      </div>
      <div className="space-y-2">
        <h2 className="text-lg">❓ Wat ze vaak vragen</h2>
        {salesFaq(market).map((f) => (
          <details key={f.q} className="rounded-3xl bg-card p-4 text-sm shadow-soft">
            <summary className="cursor-pointer font-semibold">{f.q}</summary>
            <p className="mt-2 text-muted-foreground">{f.a}</p>
          </details>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <a
          href="https://ceritaproject.nl/voor-organisaties"
          target="_blank"
          rel="noreferrer"
          className="rounded-full border-2 border-primary px-4 py-2 text-sm font-semibold"
        >
          Pagina voor organisaties
        </a>
        <a
          href="https://ceritaproject.nl/lessen"
          target="_blank"
          rel="noreferrer"
          className="rounded-full border-2 border-primary px-4 py-2 text-sm font-semibold"
        >
          Gratis proeflessen
        </a>
      </div>
    </section>
  );
}

const EMPTY: LeadInput = {
  brand: "project",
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

/** Pass on a school or organisation that wants to get to know the lesson packages. */
function LeadForm({ uid, onDone }: { uid: string; onDone: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<LeadInput>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set =
    (k: keyof LeadInput) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setF({ ...f, [k]: e.target.value });
  const brand = "project" as const;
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
      brand,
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
    toast.success(`Doorgegeven! ${BRANDS[brand].name} neemt contact op 🎉`);
    setF(EMPTY);
    void qc.invalidateQueries({ queryKey: ["partner-portal"] });
    onDone();
  }
  const field = "mt-1 w-full rounded-2xl border border-input bg-background px-3 py-2.5 text-sm";
  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <h2 className="text-lg">School doorgeven</h2>
      <label className="block text-sm font-semibold">
        Naam van de school of organisatie *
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
            <OrgTypeOptions />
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
          Mijn contactpersoon weet dat {BRANDS[brand].name} contact opneemt en vindt dat goed. *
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
