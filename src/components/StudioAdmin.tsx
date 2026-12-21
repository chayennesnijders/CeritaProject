import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { amountLabel, parseAmount } from "@/lib/partner";
import {
  ageOn,
  CATEGORIES,
  categoryLabel,
  controlNumbers,
  goalLabel,
  MATCH_STATUS,
  MIN_HOURLY,
  orgKindLabel,
  payTypeLabel,
  payWhenLabel,
  REPORT_REASONS,
  statusOf,
  TRAVEL,
} from "@/lib/studio";
import type { Database } from "@/integrations/supabase/types";
import { chip, errText, field, ListingFacts } from "@/components/StudioParts";

type T = Database["public"]["Tables"];
export type StudioView =
  | "controle"
  | "organisaties"
  | "jongeren"
  | "opdrachten"
  | "matches"
  | "meldingen"
  | "instellingen";
type View = StudioView;

/**
 * Beheer → CeritaStudio: the control centre of the marketplace (update-93). Check every organisation,
 * profile and opdracht against the golden rule (a clear link with young people, fair pay), confirm
 * matches and register payments, and handle reports.
 */
/** Everything the control centre shows, shared by Beheer → CeritaStudio and the separate /studio-beheer. */
export function useStudioAdminData() {
  return useQuery({
    queryKey: ["studio-admin"],
    queryFn: async () => {
      const [o, t, l, m, r, s, e] = await Promise.all([
        supabase.from("studio_orgs").select("*").order("updated_at", { ascending: false }),
        supabase.from("studio_talents").select("*").order("updated_at", { ascending: false }),
        supabase.from("studio_listings").select("*").order("updated_at", { ascending: false }),
        supabase.from("studio_matches").select("*").order("created_at", { ascending: false }),
        supabase
          .from("studio_reports")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(300),
        supabase.from("studio_settings").select("*").maybeSingle(),
        supabase.rpc("studio_admin_emails"),
      ]);
      if (o.error) throw o.error;
      return {
        orgs: o.data ?? [],
        talents: t.data ?? [],
        listings: l.data ?? [],
        matches: m.data ?? [],
        reports: r.data ?? [],
        settings: s.data,
        emails: new Map((e.data ?? []).map((x) => [x.user_id, x.email])),
      };
    },
  });
}

/**
 * Beheer → CeritaStudio. With `only`, one screen without the tabs and counters (used by /studio-beheer,
 * where every part has its own screen).
 */
export function StudioAdmin({ only }: { only?: StudioView } = {}) {
  const [chosen, setView] = useState<View>("controle");
  const view = only ?? chosen;
  const { data, error } = useStudioAdminData();
  if (error)
    return (
      <p className="text-sm text-muted-foreground">
        Plak eerst update-93 in Supabase, dan verschijnt CeritaStudio hier.
      </p>
    );
  if (!data) return <p className="text-sm text-muted-foreground">Laden…</p>;
  const n = controlNumbers(data);
  const openReports = data.reports.filter((r) => r.status === "nieuw").length;
  const orgName = (id: string) => data.orgs.find((o) => o.user_id === id)?.name ?? "Organisatie";
  const talentName = (id: string) =>
    data.talents.find((t) => t.user_id === id)?.display_name ?? "Jongere";
  const views: [View, string][] = [
    [
      "controle",
      `🔍 Te controleren${n.aanvragen + n.profielen ? ` (${n.aanvragen + n.profielen})` : ""}`,
    ],
    ["organisaties", "🏢 Organisaties"],
    ["jongeren", "🙋 Jongeren"],
    ["opdrachten", "📋 Opdrachten"],
    ["matches", `🤝 Matches${n.bevestigen ? ` (${n.bevestigen})` : ""}`],
    ["meldingen", `🚩 Meldingen${openReports ? ` (${openReports})` : ""}`],
    ["instellingen", "⚙️ Instellingen"],
  ];
  const waiting = {
    orgs: data.orgs.filter((o) => o.status === "wacht"),
    talents: data.talents.filter((t) => t.status === "wacht"),
    listings: data.listings.filter((l) => l.status === "wacht"),
  };
  return (
    <section className="space-y-3">
      {!only && (
        <>
          <h2 className="text-lg">✨ CeritaStudio · controlecentrum</h2>
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            {(
              [
                ["Nieuwe aanvragen", n.aanvragen],
                ["Te beoordelen profielen", n.profielen],
                ["Actieve opdrachten", n.actief],
                ["Afgeronde matches", n.afgerond],
              ] as const
            ).map(([label, v]) => (
              <div key={label} className="rounded-2xl bg-card p-3 shadow-soft">
                <p className="font-display text-2xl">{v}</p>
                <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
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
        </>
      )}
      {view === "controle" && (
        <div className="space-y-2">
          {waiting.orgs.length + waiting.talents.length + waiting.listings.length === 0 && (
            <p className="text-sm text-muted-foreground">Niets te controleren. 🎉</p>
          )}
          {waiting.orgs.map((o) => (
            <OrgCard key={o.user_id} o={o} email={data.emails.get(o.user_id)} />
          ))}
          {waiting.listings.map((l) => (
            <ListingCard
              key={l.id}
              l={l}
              org={orgName(l.org_id)}
              orgOk={data.orgs.some((o) => o.user_id === l.org_id && o.status === "goedgekeurd")}
            />
          ))}
          {waiting.talents.map((t) => (
            <TalentCard key={t.user_id} t={t} email={data.emails.get(t.user_id)} />
          ))}
        </div>
      )}
      {view === "organisaties" &&
        data.orgs.map((o) => <OrgCard key={o.user_id} o={o} email={data.emails.get(o.user_id)} />)}
      {view === "jongeren" &&
        data.talents.map((t) => (
          <TalentCard key={t.user_id} t={t} email={data.emails.get(t.user_id)} />
        ))}
      {view === "opdrachten" &&
        data.listings.map((l) => (
          <ListingCard
            key={l.id}
            l={l}
            org={orgName(l.org_id)}
            orgOk={data.orgs.some((o) => o.user_id === l.org_id && o.status === "goedgekeurd")}
          />
        ))}
      {view === "matches" && (
        <div className="space-y-2">
          {data.matches.length === 0 && (
            <p className="text-sm text-muted-foreground">Nog geen matches.</p>
          )}
          {data.matches.map((m) => (
            <MatchCard
              key={m.id}
              m={m}
              title={data.listings.find((l) => l.id === m.listing_id)?.title ?? "Opdracht"}
              org={orgName(m.org_id)}
              talent={talentName(m.talent_id)}
            />
          ))}
        </div>
      )}
      {view === "meldingen" && (
        <Reports
          rows={data.reports}
          label={(r) =>
            r.target_type === "org"
              ? `🏢 ${orgName(r.target_id)}`
              : r.target_type === "talent"
                ? `🙋 ${talentName(r.target_id)}`
                : r.target_type === "listing"
                  ? `📋 ${data.listings.find((l) => l.id === r.target_id)?.title ?? "Opdracht"}`
                  : "🤝 Match"
          }
          reporter={(id) =>
            data.orgs.some((o) => o.user_id === id) ? orgName(id) : talentName(id)
          }
        />
      )}
      {view === "instellingen" && <Settings settings={data.settings} />}
    </section>
  );
}

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["studio-admin"] });
}

/** Approve, reject with a reason, ask for more, block or unblock. */
function Review({
  kind,
  id,
  status,
}: {
  kind: "org" | "talent" | "listing";
  id: string;
  status: string;
}) {
  const refresh = useRefresh();
  const [note, setNote] = useState("");
  async function decide(d: string) {
    const { error } = await supabase.rpc("studio_admin_review", {
      _kind: kind,
      _id: id,
      _decision: d,
      _note: note,
    });
    if (error) {
      toast.error(errText(error));
      return;
    }
    toast.success("Verwerkt.");
    setNote("");
    void refresh();
  }
  const blocked = status === "geblokkeerd" || (kind === "listing" && status === "gesloten");
  return (
    <div className="space-y-2 border-t border-border pt-2">
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
        placeholder="Reden of vraag (nodig bij afkeuren, aanvullen en blokkeren)"
        className={field}
      />
      <div className="flex flex-wrap gap-2">
        {!["goedgekeurd", "open"].includes(status) && !blocked && (
          <Button size="sm" className="rounded-full" onClick={() => decide("goedkeuren")}>
            ✅ Goedkeuren
          </Button>
        )}
        {!blocked && (
          <>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={() => decide("info")}
            >
              💬 Aanvullen vragen
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={() => decide("afkeuren")}
            >
              ✖️ Afkeuren
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="rounded-full text-destructive"
              onClick={() => decide("blokkeren")}
            >
              {kind === "listing" ? "🔒 Sluiten" : "⛔ Blokkeren"}
            </Button>
          </>
        )}
        {blocked && kind !== "listing" && (
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => decide("deblokkeren")}
          >
            Deblokkeren (terug naar controle)
          </Button>
        )}
      </div>
    </div>
  );
}

function Badge({ status }: { status: string }) {
  const st = statusOf(status);
  return (
    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
      {st.emoji} {st.label}
    </span>
  );
}

function OrgCard({ o, email }: { o: T["studio_orgs"]["Row"]; email?: string | undefined }) {
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold">🏢 {o.name}</p>
          <p className="text-xs text-muted-foreground">
            {orgKindLabel(o.kind)} · {o.city}
            {o.province ? `, ${o.province}` : ""}
            {email ? (
              <>
                {" · "}
                <a className="underline" href={`mailto:${email}`}>
                  {email}
                </a>
              </>
            ) : null}
          </p>
        </div>
        <Badge status={o.status} />
      </div>
      {o.website && (
        <a className="text-xs underline" href={o.website} target="_blank" rel="noreferrer noopener">
          {o.website}
        </a>
      )}
      <p className="text-xs">{o.about}</p>
      <div className="rounded-2xl bg-secondary/60 p-2 text-xs">
        <p className="font-semibold">💛 Link met jongeren</p>
        <p>{o.youth_goals.map(goalLabel).join(" · ") || "—"}</p>
        <p className="mt-1">{o.youth_link || "—"}</p>
      </div>
      <p className="text-xs text-muted-foreground">
        Regels geaccepteerd: {o.rules_ok ? "ja" : "nee"}
      </p>
      {o.admin_note && (
        <p className="text-xs text-muted-foreground">Laatste bericht: {o.admin_note}</p>
      )}
      <Review kind="org" id={o.user_id} status={o.status} />
    </article>
  );
}

function TalentCard({ t, email }: { t: T["studio_talents"]["Row"]; email?: string | undefined }) {
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold">
            🙋 {t.display_name}, {ageOn(t.birthdate)}
          </p>
          <p className="text-xs text-muted-foreground">
            {t.city}
            {t.province ? `, ${t.province}` : ""} · {TRAVEL.find((x) => x.id === t.travel)?.label}
            {email ? (
              <>
                {" · "}
                <a className="underline" href={`mailto:${email}`}>
                  {email}
                </a>
              </>
            ) : null}
          </p>
        </div>
        <Badge status={t.status} />
      </div>
      <p className="text-xs">{t.categories.map(categoryLabel).join(" · ")}</p>
      <p className="text-xs">{t.about}</p>
      {t.experience && <p className="text-xs text-muted-foreground">Ervaring: {t.experience}</p>}
      <p className="text-xs">
        Kan: {t.skills.join(", ") || "—"} · 🗓️ {t.availability || "—"}
        {t.rate_wish ? ` · 💶 ${t.rate_wish}` : ""}
      </p>
      {t.portfolio.length > 0 && (
        <ul className="text-xs">
          {t.portfolio.map((u) => (
            <li key={u}>
              🔗{" "}
              <a className="underline" href={u} target="_blank" rel="noreferrer noopener">
                {u}
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        {t.visible ? "Zichtbaar voor organisaties" : "Niet zichtbaar voor organisaties"} · regels:{" "}
        {t.rules_ok ? "ja" : "nee"}
      </p>
      <Review kind="talent" id={t.user_id} status={t.status} />
    </article>
  );
}

function ListingCard({
  l,
  org,
  orgOk,
}: {
  l: T["studio_listings"]["Row"];
  org: string;
  orgOk: boolean;
}) {
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold">📋 {l.title}</p>
          <p className="text-xs text-muted-foreground">
            {org}
            {!orgOk && " · ⚠️ organisatie nog niet goedgekeurd"}
          </p>
        </div>
        <Badge status={l.status} />
      </div>
      <ListingFacts l={l} />
      <p className="text-xs">{l.description}</p>
      <p className="text-xs">
        <b>Taken:</b> {l.tasks}
      </p>
      <div className="rounded-2xl bg-secondary/60 p-2 text-xs">
        <p className="font-semibold">💛 Link met jongeren</p>
        <p>{l.youth_goals.map(goalLabel).join(" · ") || "—"}</p>
        <p className="mt-1">{l.youth_link || "—"}</p>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Check: echte link met jongeren? eerlijke vergoeding? veilige plek en duidelijke afspraken?
      </p>
      <Review kind="listing" id={l.id} status={l.status} />
    </article>
  );
}

function MatchCard({
  m,
  title,
  org,
  talent,
}: {
  m: T["studio_matches"]["Row"];
  title: string;
  org: string;
  talent: string;
}) {
  const refresh = useRefresh();
  const [amount, setAmount] = useState(
    m.agreed_amount != null ? String(m.agreed_amount).replace(".", ",") : "",
  );
  const [note, setNote] = useState("");
  const st = MATCH_STATUS[m.status as keyof typeof MATCH_STATUS] ?? MATCH_STATUS.voorgesteld;
  async function set(status: string) {
    const value = amount.trim() ? parseAmount(amount) : null;
    if (amount.trim() && value == null) {
      toast.error("Vul een geldig bedrag in.");
      return;
    }
    const { error } = await supabase.rpc("studio_admin_match", {
      _id: m.id,
      _status: status,
      _amount: value,
      _note: note,
    });
    if (error) {
      toast.error(errText(error));
      return;
    }
    toast.success("Verwerkt.");
    void refresh();
  }
  async function paid(col: "org_paid_at" | "talent_paid_at") {
    const { error } = await supabase
      .from("studio_matches")
      .update(
        col === "org_paid_at"
          ? { org_paid_at: m.org_paid_at ? null : new Date().toISOString() }
          : { talent_paid_at: m.talent_paid_at ? null : new Date().toISOString() },
      )
      .eq("id", m.id);
    if (error) {
      toast.error(errText(error));
      return;
    }
    void refresh();
  }
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <p className="font-semibold">{title}</p>
      <p className="text-xs text-muted-foreground">
        🏢 {org} ↔ 🙋 {talent}
      </p>
      <p className="text-xs font-semibold">
        {st.emoji} {st.label}
      </p>
      <ul className="rounded-2xl bg-muted p-2 text-xs">
        <li>
          💶 {m.pay_type ? payTypeLabel(m.pay_type) : "—"}
          {m.agreed_amount != null
            ? ` · ${amountLabel(m.agreed_amount)}${m.pay_type === "uur" ? " per uur" : ""}`
            : ""}
          {m.fee_amount != null
            ? ` · platformvergoeding ${amountLabel(m.fee_amount)} (${m.fee_percent}%)`
            : ""}
        </li>
        <li>📅 Betalen: {payWhenLabel(m.pay_when) || "—"}</li>
        <li>🧰 {m.work_terms || "—"}</li>
        <li>↩️ {m.cancel_terms || "—"}</li>
        <li className="font-semibold">
          {m.org_ok_at ? "✅" : "⏳"} {org} · {m.talent_ok_at ? "✅" : "⏳"} {talent}
        </li>
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <input
          inputMode="decimal"
          className={field}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Bedrag aanpassen (na bevestigen)"
          aria-label="Bedrag aanpassen"
        />
        <input
          className={field}
          value={note}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Notitie voor beide (mag leeg)"
          aria-label="Notitie"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {m.status === "voorgesteld" && (
          <Button
            size="sm"
            className="rounded-full"
            disabled={!m.org_ok_at || !m.talent_ok_at}
            onClick={() => set("bevestigd")}
          >
            {m.org_ok_at && m.talent_ok_at
              ? "🤝 Bevestigen (contact vrijgeven)"
              : "⏳ Wacht tot allebei akkoord"}
          </Button>
        )}
        {m.status === "bevestigd" && (
          <Button size="sm" className="rounded-full" onClick={() => set("afgerond")}>
            🏁 Afgerond
          </Button>
        )}
        {m.status !== "geannuleerd" && m.status !== "afgerond" && (
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => set("geannuleerd")}
          >
            ✖️ Annuleren
          </Button>
        )}
        {m.status !== "voorgesteld" && (
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => set(m.status)}
          >
            Bedrag/notitie opslaan
          </Button>
        )}
      </div>
      {["bevestigd", "afgerond"].includes(m.status) && (
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => paid("org_paid_at")}
            className={chip(!!m.org_paid_at)}
          >
            {m.org_paid_at ? "✓ Organisatie heeft betaald" : "Organisatie heeft betaald"}
          </button>
          <button
            type="button"
            onClick={() => paid("talent_paid_at")}
            className={chip(!!m.talent_paid_at)}
          >
            {m.talent_paid_at ? "✓ Jongere is betaald" : "Jongere is betaald"}
          </button>
        </div>
      )}
    </article>
  );
}

function Reports({
  rows,
  label,
  reporter,
}: {
  rows: T["studio_reports"]["Row"][];
  label: (r: T["studio_reports"]["Row"]) => string;
  reporter: (id: string) => string;
}) {
  const refresh = useRefresh();
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Geen meldingen.</p>;
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <article
          key={r.id}
          className={`space-y-1 rounded-3xl bg-card p-4 text-sm shadow-soft ${r.status === "afgehandeld" ? "opacity-60" : ""}`}
        >
          <p className="font-semibold">{label(r)}</p>
          <p className="text-xs">
            🚩 {REPORT_REASONS.find((x) => x.id === r.reason)?.label ?? r.reason} · door{" "}
            {reporter(r.reporter)} · {new Date(r.created_at).toLocaleDateString("nl-NL")}
          </p>
          {r.details && <p className="text-xs text-muted-foreground">{r.details}</p>}
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={async () => {
              await supabase
                .from("studio_reports")
                .update({ status: r.status === "nieuw" ? "afgehandeld" : "nieuw" })
                .eq("id", r.id);
              void refresh();
            }}
          >
            {r.status === "nieuw" ? "Afgehandeld" : "Weer openen"}
          </Button>
        </article>
      ))}
    </div>
  );
}

function Settings({ settings }: { settings: T["studio_settings"]["Row"] | null }) {
  const refresh = useRefresh();
  const [cats, setCats] = useState<string[]>(
    settings?.open_categories ?? CATEGORIES.map((c) => c.id),
  );
  const [fee, setFee] = useState(String(settings?.fee_percent ?? 15).replace(".", ","));
  const startMin = (settings?.min_hourly as Record<string, number> | undefined) ?? MIN_HOURLY;
  const [mins, setMins] = useState<Record<string, string>>(
    Object.fromEntries(
      ["18", "19", "20", "21"].map((a) => [a, String(startMin[a] ?? "").replace(".", ",")]),
    ),
  );
  const [minFrom, setMinFrom] = useState(settings?.min_hourly_from ?? "2027-01-01");
  async function save() {
    const f = parseAmount(fee);
    if (f == null || f > 50) {
      toast.error("Vul een percentage van 0 tot 50 in.");
      return;
    }
    const table: Record<string, number> = {};
    for (const a of ["18", "19", "20", "21"]) {
      const v = parseAmount(mins[a] ?? "");
      if (v == null || v <= 0) {
        toast.error(`Vul het minimumuurloon voor ${a} jaar in.`);
        return;
      }
      table[a] = v;
    }
    const { error } = await supabase
      .from("studio_settings")
      .update({
        open_categories: cats,
        fee_percent: f,
        min_hourly: table,
        min_hourly_from: minFrom,
        updated_at: new Date().toISOString(),
      })
      .eq("id", true);
    if (error) {
      toast.error(errText(error));
      return;
    }
    toast.success("Opgeslagen.");
    void refresh();
  }
  return (
    <div className="space-y-3 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <p className="font-semibold">Welke soorten opdrachten staan open?</p>
      <div className="flex flex-wrap gap-1">
        {CATEGORIES.map((c) => {
          const on = cats.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCats(on ? cats.filter((x) => x !== c.id) : [...cats, c.id])}
              className={chip(on)}
            >
              {c.emoji} {c.label}
            </button>
          );
        })}
      </div>
      <label className="block">
        Platformvergoeding bij betaalde opdrachten (%)
        <input
          inputMode="decimal"
          className={field}
          value={fee}
          onChange={(e) => setFee(e.target.value)}
        />
        <span className="mt-1 block text-xs text-muted-foreground">
          Wordt vastgezet als je een match bevestigt. Dit is een testprijs.
        </span>
      </label>
      <fieldset>
        <legend className="font-semibold">⏱️ Minimumuurloon (bruto, per leeftijd)</legend>
        <div className="mt-1 grid grid-cols-4 gap-2">
          {["18", "19", "20", "21"].map((a) => (
            <label key={a} className="text-xs">
              {a === "21" ? "21+" : a} jaar
              <input
                inputMode="decimal"
                className={field}
                value={mins[a] ?? ""}
                onChange={(e) => setMins({ ...mins, [a]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <label className="mt-2 block text-xs">
          Geldt vanaf
          <input
            type="date"
            className={field}
            value={minFrom}
            onChange={(e) => setMinFrom(e.target.value)}
          />
        </label>
        <span className="mt-1 block text-xs text-muted-foreground">
          Een uurtarief op CeritaStudio is nooit lager. De overheid past het elk jaar op 1 januari
          en 1 juli aan: werk het dan hier bij (rijksoverheid.nl → minimumloon).
        </span>
      </fieldset>
      <Button className="rounded-full" onClick={save}>
        Opslaan
      </Button>
    </div>
  );
}
