import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { orgTypeLabel } from "@/lib/partner";
import { TRIAL_STATUS, trialCounts, trialMailto, trialStatus, type TrialStatus } from "@/lib/trials";

type Signup = Database["public"]["Tables"]["trial_signups"]["Row"];

/** Beheer → Proeflessen: who gave their e-mail for the free trial lessons and what they downloaded. */
export function TrialsAdmin() {
  const [filter, setFilter] = useState<string>("open");
  const { data, error } = useQuery({
    queryKey: ["trials-admin"],
    queryFn: async () => {
      const [s, d, l] = await Promise.all([
        supabase.from("trial_signups").select("*").order("created_at", { ascending: false }).limit(1000),
        supabase.from("trial_downloads").select("signup_id, lesson_id, created_at").limit(5000),
        supabase.from("lessons").select("id, title, emoji"),
      ]);
      if (s.error) throw s.error;
      return { signups: s.data ?? [], downloads: d.data ?? [], lessons: l.data ?? [] };
    },
  });
  if (error)
    return (
      <p className="rounded-3xl bg-card p-4 text-sm shadow-soft">
        Plak eerst <b>supabase/update-89-proeflessen.sql</b> in Supabase → SQL Editor en klik Run.
      </p>
    );
  if (!data) return <p className="text-sm text-muted-foreground">Laden…</p>;
  const lessonOf = (id: string | null) => data.lessons.find((l) => l.id === id);
  const rows = data.signups.map((s) => {
    const mine = data.downloads.filter((d) => d.signup_id === s.id);
    const lessons = [...new Set(mine.map((d) => d.lesson_id))]
      .map(lessonOf)
      .filter((l): l is NonNullable<typeof l> => !!l);
    return { ...s, downloads: mine.length, lessons };
  });
  const c = trialCounts(rows);
  const shown = rows.filter((r) =>
    filter === "open" ? r.status === "nieuw" : filter === "alle" ? true : r.status === filter,
  );
  return (
    <section className="space-y-3">
      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          ["Aangemeld", c.total],
          ["Gedownload", c.downloaded],
          ["Nog benaderen", c.open],
          ["Klant", c.customers],
        ].map(([label, n]) => (
          <div key={label} className="rounded-3xl bg-card p-3 shadow-soft">
            <p className="font-display text-2xl">{n}</p>
            <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <select
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
        aria-label="Welke laten zien"
      >
        <option value="open">🆕 Nog benaderen</option>
        <option value="alle">Iedereen</option>
        {(Object.keys(TRIAL_STATUS) as TrialStatus[])
          .filter((k) => k !== "nieuw")
          .map((k) => (
            <option key={k} value={k}>
              {TRIAL_STATUS[k].emoji} {TRIAL_STATUS[k].label}
            </option>
          ))}
      </select>
      {shown.length === 0 && <p className="text-sm text-muted-foreground">Niemand in deze lijst.</p>}
      {shown.map((r) => (
        <TrialCard key={r.id} r={r} />
      ))}
    </section>
  );
}

function TrialCard({
  r,
}: {
  r: Signup & { downloads: number; lessons: { id: string; title: string; emoji: string | null }[] };
}) {
  const qc = useQueryClient();
  const [note, setNote] = useState(r.admin_note ?? "");
  const st = trialStatus(r.status);
  async function save(patch: Partial<Signup>) {
    const { error } = await supabase.from("trial_signups").update(patch).eq("id", r.id);
    toast[error ? "error" : "success"](error ? "Opslaan lukte niet." : "Opgeslagen.");
    void qc.invalidateQueries({ queryKey: ["trials-admin"] });
  }
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{r.name || r.email}</p>
          <p className="text-xs text-muted-foreground">
            {[r.organisation, r.org_type ? orgTypeLabel(r.org_type) : null, new Date(r.created_at).toLocaleDateString("nl-NL")]
              .filter(Boolean)
              .join(" · ")}
            {r.ref_code ? ` · via ${r.ref_code}` : ""}
          </p>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
          {st.emoji} {st.label}
        </span>
      </div>
      <p className="text-xs">
        ✉️{" "}
        <a className="underline" href={`mailto:${r.email}`}>
          {r.email}
        </a>
        {r.contact_ok ? " · mag benaderd worden ✓" : " · geen toestemming voor contact"}
      </p>
      <p className="text-xs">
        📥{" "}
        {r.lessons.length
          ? r.lessons.map((l) => `${l.emoji ?? "📘"} ${l.title}`).join(", ")
          : "Nog niets gedownload"}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <select
          value={r.status}
          onChange={(e) => void save({ status: e.target.value })}
          className="h-10 rounded-xl border border-input bg-background px-2 text-xs"
          aria-label="Status"
        >
          {(Object.keys(TRIAL_STATUS) as TrialStatus[]).map((k) => (
            <option key={k} value={k}>
              {TRIAL_STATUS[k].emoji} {TRIAL_STATUS[k].label}
            </option>
          ))}
        </select>
        {r.contact_ok ? (
          <a
            href={trialMailto(r)}
            onClick={() => r.status === "nieuw" && void save({ status: "benaderd" })}
            className="flex h-10 items-center justify-center rounded-xl bg-primary px-2 text-xs font-semibold text-primary-foreground"
          >
            Stuur een mail
          </a>
        ) : (
          <span className="flex h-10 items-center justify-center rounded-xl bg-muted px-2 text-xs">
            Geen contact
          </span>
        )}
      </div>
      <div className="flex gap-2">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          placeholder="Notitie (alleen voor jou)"
          className="h-10 min-w-0 flex-1 rounded-xl border border-input bg-background px-2 text-xs"
        />
        <Button size="sm" variant="outline" className="h-10 rounded-full" onClick={() => void save({ admin_note: note.trim() || null })}>
          Bewaar
        </Button>
      </div>
    </article>
  );
}
