import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { OrgTypeOptions } from "@/components/OrgTypeOptions";
import { PartnerAssignments } from "@/components/PartnerAssignments";
import { PartnerTraining } from "@/components/PartnerTraining";
import {
  AUDIENCES,
  PLAYBOOK,
  SALES_MESSAGE,
  salesLinkFor,
  salesMessage,
  type AudienceId,
} from "@/lib/sales-page";
import { useServerFn } from "@tanstack/react-start";
import { partnerDemoCatalog, partnerDemoFile } from "@/lib/lessons.functions";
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
  PARTNER_RULES,
  PARTNER_TIPS,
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

type Tab = "resultaten" | "opdrachten" | "doorgeven" | "materiaal" | "vergoeding" | "samen" | "training";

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
      const [p, l, pay, s, t] = await Promise.all([
        supabase
          .from("partners")
          .select("name, active, created_at, ref_code")
          .eq("user_id", uid!)
          .maybeSingle(),
        supabase
          .from("partner_leads")
          .select("*")
          .or(`partner_id.eq.${uid},sales_partner_id.eq.${uid}`)
          .order("created_at", { ascending: false }),
        supabase
          .from("partner_payouts")
          .select("*")
          .eq("partner_id", uid!)
          .order("created_at", { ascending: false }),
        supabase.from("partner_settings").select("*").maybeSingle(),
        supabase.from("partner_training").select("*").eq("user_id", uid!),
      ]);
      return {
        partner: p.data,
        leads: l.data ?? [],
        payouts: pay.data ?? [],
        settings: s.data,
        training: t.data ?? [],
      };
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
        {me?.isAdmin && (
          <div className="pt-3 text-left">
            <p className="mb-2 text-center text-xs font-semibold text-muted-foreground">
              Zo ziet de verkoopschool eruit (voorbeeld, er wordt niets opgeslagen):
            </p>
            <PartnerTraining uid={uid!} name="Voorbeeld" rows={[]} previewOnly />
          </div>
        )}
      </div>
    );
  // Leadpartner: basistraining passed (opens the portal). Salespartner: salestraining approved.
  const basisPassed = data.training.some((t) => t.level === "basis" && t.passed_at);
  const certified = data.training.some((t) => t.level === "groot" && t.approved_at);
  if (!basisPassed)
    return (
      <div className="space-y-4 pt-2">
        <section className="rounded-3xl bg-warm p-5 text-blush shadow-soft">
          <p className="text-xs uppercase tracking-widest opacity-75">Klantenzoeker · training</p>
          <h1 className="mt-1 text-2xl">Welkom {data.partner.name} 👋</h1>
          <p className="mt-1 text-sm opacity-90">
            Eerst leer je hoe CeritaStudio werkt. Na de basistoets gaat je portaal vanzelf open.
          </p>
        </section>
        <PartnerTraining uid={uid!} name={data.partner.name} rows={data.training} />
      </div>
    );
  const mine = data.leads.filter((l) => l.partner_id === uid);
  const e = earnings(data.payouts, data.leads);
  const wa = whatsappLinks(data.settings);
  const lines = commissionLines(data.settings);
  // The central sales page with their code; the old intake link only while no code exists yet.
  const code = data.partner.ref_code;
  const link = code ? salesLinkFor(code) : intakeLinkFor(null, uid!);
  const tabs: [Tab, string][] = [
    ["resultaten", "📊 Resultaat"],
    ["opdrachten", "📋 Opdrachten"],
    ["doorgeven", "➕ Doorgeven"],
    ["materiaal", "📦 Materiaal"],
    ["vergoeding", "💶 Geld"],
    ["samen", "💬 Samen"],
    ["training", certified ? "🏅 Training" : "🎓 Training"],
  ];
  return (
    <div className="space-y-4 pt-2">
      <section className="rounded-3xl bg-warm p-5 text-blush shadow-soft">
        <p className="text-xs uppercase tracking-widest opacity-75">
          {certified ? "🏅 Leadpartner + Salespartner" : "🔎 Leadpartner"}
        </p>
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
        className="grid grid-cols-4 gap-1 rounded-3xl bg-muted p-1 text-xs font-semibold"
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
              ["Doorgegeven", mine.length],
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
                    {l.partner_id === uid && l.sales_partner_id === uid
                      ? "⭐ Gevonden én verkocht · "
                      : l.sales_partner_id === uid
                        ? "🤝 Jij verkoopt · "
                        : l.sales_partner_id
                          ? "🔎 Jij vond, een salespartner verkoopt · "
                          : ""}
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

      {tab === "opdrachten" &&
        (!certified ? (
          <div className="space-y-3 rounded-3xl bg-card p-5 text-center shadow-soft">
            <p className="text-4xl">🏅</p>
            <h2 className="text-lg">Verkoopopdrachten zijn voor salespartners</h2>
            <p className="text-sm text-muted-foreground">
              Als salespartner voer je het verkoopgesprek met scholen en organisaties. Doe de salestraining
              en de toets. Na goedkeuring krijg je hier opdrachten. Verkoop je een klant die je zelf vond?
              Dan krijg je 20%.
            </p>
            <Button className="w-full" onClick={() => setTab("training")}>
              🎓 Naar de salestraining
            </Button>
          </div>
        ) : data.partner.active ? (
          <PartnerAssignments uid={uid!} settings={data.settings} />
        ) : (
          <p className="rounded-3xl bg-card p-4 text-sm shadow-soft">
            Je account staat op pauze, dus je krijgt nu geen opdrachten.
          </p>
        ))}

      {tab === "training" && (
        <PartnerTraining uid={uid!} name={data.partner.name} rows={data.training} />
      )}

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

type MaterialScreen = "menu" | "handleiding" | "berichten" | "demo" | "uitleg";

/**
 * Materiaal: four big buttons, each to its own screen: the Partner Playbook, a ready message per
 * audience, the lesson demo to show in a conversation, and the explanation per market. No prices.
 */
function SalesMaterial({ name, code, fallback }: { name: string; code: string | null; fallback: string }) {
  const [screen, setScreen] = useState<MaterialScreen>("menu");
  const menu: [MaterialScreen, string, string][] = [
    ["handleiding", "📘 Handleiding", "Zo pak je het aan, in 7 stappen"],
    ["berichten", "✉️ Berichten", "Een kant-en-klaar bericht per doelgroep"],
    ["demo", "🎬 Demo", "Laat de lessen zien in een gesprek"],
    ["uitleg", "📦 Uitleg", "Licentie, pakketten en vragen"],
  ];
  if (screen === "menu")
    return (
      <section className="grid grid-cols-2 gap-2">
        {menu.map(([id, label, hint]) => (
          <button
            key={id}
            onClick={() => setScreen(id)}
            className="rounded-3xl bg-card p-4 text-left shadow-soft transition hover:bg-secondary"
          >
            <span className="block text-lg font-semibold">{label}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>
          </button>
        ))}
      </section>
    );
  return (
    <section className="space-y-3">
      <button onClick={() => setScreen("menu")} className="rounded-full border border-input px-3 py-1.5 text-sm">
        ← Materiaal
      </button>
      {screen === "handleiding" && <Playbook />}
      {screen === "berichten" && <Messages name={name} code={code} fallback={fallback} />}
      {screen === "demo" && <Demo />}
      {screen === "uitleg" && <Explanation />}
    </section>
  );
}

function Playbook() {
  return (
    <>
      <div className="rounded-3xl bg-warm p-4 text-blush shadow-soft">
        <p className="text-lg font-semibold">{SALES_MESSAGE.line}</p>
        <p className="mt-1 text-sm">{SALES_MESSAGE.sub}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {SALES_MESSAGE.points.map((p) => (
          <div key={p.title} className="rounded-3xl bg-card p-3 text-sm shadow-soft">
            <p className="font-semibold">
              {p.emoji} {p.title}
            </p>
            <p className="text-muted-foreground">{p.text}</p>
          </div>
        ))}
      </div>
      <p className="rounded-2xl bg-muted p-3 text-xs">{SALES_MESSAGE.trial}</p>
      <h2 className="text-lg">📘 Partner Playbook</h2>
      <ol className="space-y-2">
        {PLAYBOOK.map((s, i) => (
          <li key={s.title} className="rounded-3xl bg-card p-4 text-sm shadow-soft">
            <p className="font-semibold">
              {i + 1}. {s.emoji} {s.title}
            </p>
            <p className="mt-1 text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

function Messages({ name, code, fallback }: { name: string; code: string | null; fallback: string }) {
  const [who, setWho] = useState<AudienceId>("scholen");
  const link = code ? salesLinkFor(code, who) : fallback;
  const message = salesMessage(who, name, link);
  return (
    <>
      <div role="tablist" aria-label="Doelgroep" className="grid grid-cols-2 gap-2">
        {AUDIENCES.map((a) => (
          <button
            key={a.id}
            role="tab"
            aria-selected={who === a.id}
            onClick={() => setWho(a.id)}
            className={`rounded-2xl border-2 p-2 text-left text-sm font-semibold ${who === a.id ? "border-primary bg-primary/10" : "border-input"}`}
          >
            {a.emoji} {a.label}
          </button>
        ))}
      </div>
      <p className="whitespace-pre-wrap rounded-3xl bg-card p-4 text-sm shadow-soft">{message}</p>
      <div className="flex flex-wrap gap-2">
        <Button className="rounded-full" onClick={() => void copyText(message, "Bericht gekopieerd 📋")}>
          Kopieer bericht
        </Button>
        <Button variant="outline" className="rounded-full" onClick={() => void copyText(link, "Link gekopieerd 📋")}>
          Kopieer alleen de link
        </Button>
      </div>
      <p className="rounded-2xl bg-muted p-3 text-xs">
        Pas het bericht gerust aan. Zeg eerlijk dat je namens CeritaStudio contact opneemt, noem geen
        prijzen en beloof geen resultaten.
      </p>
    </>
  );
}

/** The lesson demo: every lesson, to open and show in a conversation. Nothing is downloaded or counted. */
function Demo() {
  const catalogFn = useServerFn(partnerDemoCatalog);
  const fileFn = useServerFn(partnerDemoFile);
  const [busy, setBusy] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["partner-demo"],
    queryFn: () => catalogFn(),
  });
  async function open(fileId: string) {
    // Open the tab right away (phones block tabs opened after waiting), then point it at the file.
    const tab = window.open("", "_blank");
    setBusy(fileId);
    try {
      const { url } = await fileFn({ data: { fileId } });
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (e) {
      tab?.close();
      toast.error(e instanceof Error ? e.message : "Openen lukte niet.");
    } finally {
      setBusy(null);
    }
  }
  if (isLoading) return <p className="text-sm text-muted-foreground">Lessen laden…</p>;
  if (error || !data)
    return <p className="rounded-3xl bg-card p-4 text-sm shadow-soft">De demo laden lukte niet. Probeer het zo nog eens.</p>;
  return (
    <>
      <p className="rounded-3xl bg-secondary p-4 text-sm text-secondary-foreground">
        🎬 Hier zie je alle lessen, zoals een school ze krijgt. Open een les om hem te laten zien in
        een gesprek. Downloaden en doorsturen mag niet: verwijs voor zelf proberen naar de gratis
        proeflessen.
      </p>
      {data.lessons.map((l) => (
        <article key={l.id} className="rounded-3xl bg-card p-4 text-sm shadow-soft">
          <p className="font-semibold">
            {l.emoji} {l.title}
            {l.isFree && (
              <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">Gratis proefles</span>
            )}
          </p>
          {l.summary && <p className="mt-1 text-muted-foreground">{l.summary}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {l.files.map((f) => (
              <button
                key={f.id}
                onClick={() => void open(f.id)}
                disabled={busy === f.id}
                className="rounded-full border border-input px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
              >
                {busy === f.id ? "Openen…" : `👀 ${f.label}`}
              </button>
            ))}
            {l.files.length === 0 && <span className="text-xs text-muted-foreground">Bestanden volgen nog.</span>}
          </div>
        </article>
      ))}
      {data.lessons.length === 0 && <p className="text-sm text-muted-foreground">Er staan nog geen lessen klaar.</p>}
    </>
  );
}

function Explanation() {
  const [market, setMarket] = useState<Market>("onderwijs");
  const m = MARKETS[market];
  return (
    <>
      <div role="tablist" aria-label="Markt" className="grid grid-cols-2 gap-2">
        {(Object.keys(MARKETS) as Market[]).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={market === k}
            onClick={() => setMarket(k)}
            className={`rounded-2xl border-2 p-3 text-left text-sm font-semibold ${market === k ? "border-primary bg-primary/10" : "border-input"}`}
          >
            {MARKETS[k].emoji} {MARKETS[k].label}
          </button>
        ))}
      </div>
      <p className="rounded-3xl bg-warm p-4 text-sm text-blush shadow-soft">
        <b>Voor wie:</b> {m.who}. <b>Jouw verhaal:</b> {m.pitch}.
      </p>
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
      <h2 className="text-lg">📦 De pakketten</h2>
      {packagesFor(market).map((p) => (
        <div key={p.id} className="rounded-3xl bg-card p-4 text-sm shadow-soft">
          <p className="font-semibold">
            {p.emoji} {p.name}
          </p>
          <p className="mt-1">{p.who}</p>
        </div>
      ))}
      <p className="rounded-2xl bg-muted p-3 text-xs">Prijzen noem je nooit zelf. Die bespreken wij in het gesprek.</p>
      <h2 className="text-lg">❓ Wat ze vaak vragen</h2>
      {salesFaq(market).map((f) => (
        <details key={f.q} className="rounded-3xl bg-card p-4 text-sm shadow-soft">
          <summary className="cursor-pointer font-semibold">{f.q}</summary>
          <p className="mt-2 text-muted-foreground">{f.a}</p>
        </details>
      ))}
    </>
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
