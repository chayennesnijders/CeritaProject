import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import type { Database } from "@/integrations/supabase/types";
import { dutchToday, makeCode, schoolYearEnd, teacherLimitFor } from "@/lib/lessons";
import { MARKETS, marketOf, orgTypeLabel, waNumber } from "@/lib/partner";
import { wayLabel } from "@/lib/assignments";
import {
  ADVICE_LABELS,
  contactWayLabel,
  intakeReply,
  intakeSummary,
  type IntakeAnswers,
} from "@/lib/school-intake";

type Intake = Database["public"]["Tables"]["school_intakes"]["Row"];

export const INTAKE_STATUS = {
  nieuw: "🆕 Nieuw",
  beantwoord: "💬 Beantwoord",
  code_gestuurd: "🔑 Code gestuurd",
  klant: "🎉 Klant",
  geen_interesse: "🙅 Geen interesse",
} as const;

/**
 * Beheer → Intakes: every school or organisation that did the intake on the website, with its answers,
 * the advice and how it wants to hear from us. Answer with a ready message by mail or WhatsApp (or call),
 * and make a school code in one tap when it fits.
 */
export function IntakesAdmin() {
  const [filter, setFilter] = useState<"open" | "alle">("open");
  const { data, error } = useQuery({
    queryKey: ["intakes-admin"],
    queryFn: async () => {
      const [i, p] = await Promise.all([
        supabase
          .from("school_intakes")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(300),
        supabase.from("partners").select("user_id, name"),
      ]);
      if (i.error) throw i.error;
      return { intakes: i.data ?? [], partners: p.data ?? [] };
    },
  });
  if (error)
    return (
      <p className="text-sm text-muted-foreground">
        Plak eerst update-83 in Supabase, dan verschijnen de intakes hier.
      </p>
    );
  if (!data) return <p className="text-sm text-muted-foreground">Laden…</p>;
  const shown = data.intakes.filter(
    (i) => filter === "alle" || ["nieuw", "beantwoord", "code_gestuurd"].includes(i.status),
  );
  const partnerName = (id: string | null) =>
    id ? (data.partners.find((p) => p.user_id === id)?.name ?? "een klantenzoeker") : null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg">🏫 Intakes van scholen en organisaties</h2>
      <p className="text-xs text-muted-foreground">
        Ze deden de intake op ceritaproject.nl/intake. Stuur ze een bericht zoals ze het willen en
        een schoolcode als het past.
      </p>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1 text-xs font-semibold">
        {(
          [
            ["open", "Nog bezig"],
            ["alle", "Alle"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setFilter(id)}
            className={`rounded-xl px-2 py-2 ${filter === id ? "bg-primary text-primary-foreground" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      {shown.length === 0 && (
        <p className="text-sm text-muted-foreground">Geen intakes in deze lijst.</p>
      )}
      {shown.map((i) => (
        <IntakeCard key={i.id} intake={i} via={partnerName(i.via_partner)} />
      ))}
    </section>
  );
}

function IntakeCard({ intake: i, via }: { intake: Intake; via: string | null }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState(i.status);
  const [note, setNote] = useState(i.admin_note ?? "");
  const [showAnswers, setShowAnswers] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["intakes-admin"] });
  const message = intakeReply(i, i.license_code);
  const phone = i.phone ? waNumber(i.phone) : "";

  async function save(patch: Partial<Intake> = {}) {
    const { error } = await supabase
      .from("school_intakes")
      .update({ status, admin_note: note.trim() || null, ...patch })
      .eq("id", i.id);
    if (error) toast.error("Opslaan lukte niet.");
    void refresh();
    return !error;
  }
  async function makeLicense() {
    for (let tries = 0; tries < 3; tries++) {
      const code = makeCode(crypto.getRandomValues(new Uint8Array(8)));
      const { error } = await supabase.from("school_licenses").insert({
        school: i.organisation,
        contact: `${i.contact_name} · ${i.email}`,
        valid_until: schoolYearEnd(dutchToday()),
        max_teachers: teacherLimitFor(i.advice),
        code,
      });
      if (!error) {
        const ok = await supabase
          .from("school_intakes")
          .update({ license_code: code })
          .eq("id", i.id);
        toast[ok.error ? "error" : "success"](
          ok.error
            ? `Code ${code} gemaakt, maar niet bij de intake bewaard.`
            : `Schoolcode ${code} gemaakt (tot 31 juli, ${teacherLimitFor(i.advice)} docenten). Stuur hem nu mee.`,
        );
        void refresh();
        return;
      }
      if (error.code !== "23505") {
        toast.error(error.message);
        return;
      }
    }
    toast.error("Een code maken lukte niet. Probeer het nog eens.");
  }
  // Mark the intake as answered (or code sent) when a message goes out.
  const sent = () => {
    const next = i.license_code ? "code_gestuurd" : "beantwoord";
    if (i.status === "nieuw" || (next === "code_gestuurd" && i.status === "beantwoord")) {
      setStatus(next);
      void save({ status: next });
    }
  };
  const subject = encodeURIComponent(`CeritaProject voor ${i.organisation}`);
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{i.organisation}</p>
          <p className="text-xs text-muted-foreground">
            {MARKETS[marketOf(i.org_type) ?? "welzijn"].emoji} {orgTypeLabel(i.org_type)} · {i.city} ·{" "}
            {new Date(i.created_at).toLocaleDateString("nl-NL")}
            {via ? ` · via ${via}` : ""}
          </p>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
          {INTAKE_STATUS[i.status as keyof typeof INTAKE_STATUS] ?? i.status}
        </span>
      </div>
      <p className="text-xs">
        👤 {i.contact_name}
        {i.contact_role ? ` (${i.contact_role})` : ""} · {i.email}
        {i.phone ? ` · ${i.phone}` : ""}
      </p>
      <p className="rounded-2xl bg-secondary p-2 text-xs font-semibold text-secondary-foreground">
        Wil het liefst:{" "}
        {i.contact_ways?.length ? i.contact_ways.map(wayLabel).join(" · ") : contactWayLabel(i.preferred)}
        {i.province ? ` · ${i.province}` : ""}
        {i.share_ok ? " · partner mag benaderen ✓" : ""}
        {i.advice
          ? ` · advies: ${ADVICE_LABELS[i.advice] ?? i.advice}`
          : ""}
      </p>
      {i.notes && <p className="whitespace-pre-wrap text-xs">💬 {i.notes}</p>}
      <button onClick={() => setShowAnswers(!showAnswers)} className="text-xs underline">
        {showAnswers ? "Antwoorden verbergen" : "Antwoorden bekijken"}
      </button>
      {showAnswers && (
        <ul className="space-y-1 text-xs">
          {intakeSummary(i.answers as IntakeAnswers | null).map((s) => (
            <li key={s.question}>
              <span className="opacity-75">{s.question}</span> <b>{s.answer}</b>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <a
          href={`mailto:${i.email}?subject=${subject}&body=${encodeURIComponent(message)}`}
          onClick={sent}
          className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
        >
          ✉️ Mail
        </a>
        {phone && (
          <a
            href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
            onClick={sent}
            className="rounded-full bg-[#1f8f4e] px-3 py-1.5 text-xs font-semibold text-white"
          >
            💬 WhatsApp
          </a>
        )}
        {i.phone && (
          <a
            href={`tel:${i.phone}`}
            className="rounded-full border border-input px-3 py-1.5 text-xs font-semibold"
          >
            📞 Bellen
          </a>
        )}
        {i.license_code ? (
          <span className="rounded-full bg-muted px-3 py-1.5 font-mono text-xs font-semibold">
            🔑 {i.license_code}
          </span>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="h-auto rounded-full px-3 py-1.5 text-xs"
            onClick={() => void makeLicense()}
          >
            🔑 Maak schoolcode
          </Button>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">
        De knoppen openen je mail of WhatsApp met een bericht dat al klaarstaat
        {i.license_code ? ", met de schoolcode erin" : ""}. Pas het gerust aan.
      </p>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Status"
          className="h-10 rounded-xl border border-input bg-background px-2 text-xs"
        >
          {Object.entries(INTAKE_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          className="rounded-full"
          onClick={() => void save().then((ok) => ok && toast.success("Opgeslagen."))}
        >
          Opslaan
        </Button>
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        placeholder="Notitie voor jezelf (mag leeg)"
        className="h-10 w-full rounded-xl border border-input bg-background px-2 text-xs"
      />
    </article>
  );
}
