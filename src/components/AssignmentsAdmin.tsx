import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { OrgTypeOptions } from "@/components/OrgTypeOptions";
import { BRANDS, brandName, orgTypeLabel, PARTNER_BRANDS } from "@/lib/partner";
import {
  ASSIGNMENT_STATUS,
  assignmentStatus,
  CONTACT_WAYS,
  CONTACT_DAYS,
  inviteStatus,
  performance,
  timeLeft,
  PROVINCES,
  wayLabel,
} from "@/lib/assignments";

type Assignment = Database["public"]["Tables"]["assignments"]["Row"];
type Invite = Database["public"]["Tables"]["assignment_invites"]["Row"];

/**
 * Beheer → Opdrachten (update-90): which assignments are open, who was invited and who took it, plus
 * looking again for klantenzoekers and adding an assignment by hand (for any brand klantenzoekers sell).
 */
export function AssignmentsAdmin() {
  const [filter, setFilter] = useState("open");
  const [adding, setAdding] = useState(false);
  const { data, error } = useQuery({
    queryKey: ["assignments-admin"],
    queryFn: async () => {
      // First tidy up: invitations older than 24 hours lapse, assignments without contact after 3
      // days go back to the pool, open ones look for new klantenzoekers.
      await supabase.rpc("sweep_assignments");
      const [a, i, p, pr, l] = await Promise.all([
        supabase.from("assignments").select("*").order("created_at", { ascending: false }).limit(500),
        supabase.from("assignment_invites").select("*").limit(3000),
        supabase.from("partners").select("user_id, name, active"),
        supabase.from("partner_prefs").select("user_id, paused"),
        supabase.from("partner_leads").select("id, status"),
      ]);
      if (a.error) throw a.error;
      return {
        list: a.data ?? [],
        invites: i.data ?? [],
        partners: p.data ?? [],
        prefs: pr.data ?? [],
        withPrefs: (pr.data ?? []).length,
        leads: l.data ?? [],
      };
    },
  });
  if (error)
    return (
      <p className="rounded-3xl bg-card p-4 text-sm shadow-soft">
        Plak eerst <b>supabase/update-90-opdrachten.sql</b> in Supabase → SQL Editor en klik Run.
      </p>
    );
  if (!data) return <p className="text-sm text-muted-foreground">Laden…</p>;
  const nameOf = (uid: string | null) => data.partners.find((p) => p.user_id === uid)?.name ?? "Klantenzoeker";
  const shown = data.list.filter((a) => filter === "alle" || a.status === filter);
  const count = (s: string) => data.list.filter((a) => a.status === s).length;
  return (
    <section className="space-y-3">
      <h2 className="text-lg">📋 Opdrachten</h2>
      <p className="text-xs text-muted-foreground">
        Scholen die in de intake ‘een partner mag mij benaderen’ aanvinken, worden een opdracht. Hooguit
        3 passende klantenzoekers krijgen een uitnodiging en hebben 24 uur om te reageren; wie het eerst
        aanneemt, krijgt hem en moet binnen 3 dagen contact opnemen.{" "}
        {data.withPrefs} van de {data.partners.filter((p) => p.active).length} actieve klantenzoekers
        hebben hun voorkeuren ingesteld.
      </p>
      <div className="grid grid-cols-3 gap-2 text-center">
        {(Object.keys(ASSIGNMENT_STATUS) as (keyof typeof ASSIGNMENT_STATUS)[]).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            aria-pressed={filter === s}
            className={`rounded-3xl p-3 shadow-soft ${filter === s ? "bg-primary text-primary-foreground" : "bg-card"}`}
          >
            <p className="font-display text-2xl">{count(s)}</p>
            <p className="text-[11px] font-semibold">
              {ASSIGNMENT_STATUS[s].emoji} {ASSIGNMENT_STATUS[s].label}
            </p>
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" className="rounded-full" onClick={() => setFilter("alle")}>
          Alles tonen
        </Button>
        <Button size="sm" className="rounded-full" onClick={() => setAdding(!adding)}>
          {adding ? "Sluiten" : "+ Opdracht toevoegen"}
        </Button>
      </div>
      {adding && <NewAssignment onDone={() => setAdding(false)} />}
      <details className="rounded-3xl bg-card p-4 text-sm shadow-soft">
        <summary className="cursor-pointer font-semibold">📈 Prestaties per klantenzoeker</summary>
        <p className="mt-2 text-xs text-muted-foreground">
          Om je netwerk goed te houden, niet om mensen af te rekenen. Wie opdrachten liet teruggaan of de
          laatste 30 dagen al veel kreeg, komt later aan de beurt.
        </p>
        <div className="mt-2 space-y-1">
          {data.partners
            .filter((p) => p.active)
            .map((p) => {
              const s = performance(p.user_id, data.invites, data.list, data.leads);
              const paused = data.prefs.find((x) => x.user_id === p.user_id)?.paused;
              return (
                <p key={p.user_id} className="text-xs">
                  <b>{p.name}</b>
                  {paused ? " ⏸️" : ""}: {s.invited} uitnodigingen · {s.accepted} aangenomen ·{" "}
                  {s.conversations} gesprekken · {s.customers} klanten
                  {s.lapsed ? ` · ${s.lapsed}× te laat` : ""}
                  {s.returned ? ` · ${s.returned}× teruggegeven` : ""}
                </p>
              );
            })}
        </div>
      </details>
      {shown.length === 0 && <p className="text-sm text-muted-foreground">Niets in deze lijst.</p>}
      {shown.map((a) => (
        <AssignmentCard
          key={a.id}
          a={a}
          invites={data.invites.filter((i) => i.assignment_id === a.id)}
          nameOf={nameOf}
        />
      ))}
    </section>
  );
}

function AssignmentCard({
  a,
  invites,
  nameOf,
}: {
  a: Assignment;
  invites: Invite[];
  nameOf: (uid: string | null) => string;
}) {
  const qc = useQueryClient();
  const st = assignmentStatus(a.status);
  async function rematch() {
    const { data, error } = await supabase.rpc("admin_rematch_assignment", { _id: a.id });
    if (error) toast.error("Dat lukte niet.");
    else toast.success(data ? `${data} nieuwe uitnodiging(en) verstuurd.` : "Geen nieuwe passende klantenzoekers gevonden.");
    void qc.invalidateQueries({ queryKey: ["assignments-admin"] });
  }
  async function close() {
    const { error } = await supabase.from("assignments").update({ status: "gesloten" }).eq("id", a.id);
    toast[error ? "error" : "success"](error ? "Dat lukte niet." : "Gesloten.");
    void qc.invalidateQueries({ queryKey: ["assignments-admin"] });
  }
  return (
    <article className="space-y-2 rounded-3xl bg-card p-4 text-sm shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{a.organisation}</p>
          <p className="text-xs text-muted-foreground">
            {brandName(a.brand)} · {orgTypeLabel(a.org_type)} · {a.city}
            {a.province ? ` · ${a.province}` : ""} · {new Date(a.created_at).toLocaleDateString("nl-NL")}
          </p>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
          {st.emoji} {a.status === "toegewezen" ? `Aangenomen door ${nameOf(a.partner_id)}` : st.label}
        </span>
      </div>
      <p className="text-xs">Wil graag: {a.contact_ways.map(wayLabel).join(" · ")}</p>
      <p className="text-xs">
        👤 {a.contact_name} · {a.email ?? ""} {a.phone ?? ""}
      </p>
      {a.question && <p className="text-xs text-muted-foreground">💬 {a.question}</p>}
      {a.status === "toegewezen" && (
        <p className="text-xs">
          {a.contacted_at
            ? `✅ Contact opgenomen op ${new Date(a.contacted_at).toLocaleDateString("nl-NL")}`
            : `⏰ Nog geen contact (${a.assigned_at ? timeLeft(new Date(new Date(a.assigned_at).getTime() + CONTACT_DAYS * 86_400_000)) : ""})`}
        </p>
      )}
      <ul className="space-y-0.5 text-xs">
        {invites.length === 0 && <li className="text-muted-foreground">Nog geen passende klantenzoeker gevonden.</li>}
        {invites.map((i) => (
          <li key={i.partner_id}>
            {inviteStatus(i.status)}: {nameOf(i.partner_id)}
          </li>
        ))}
      </ul>
      {a.status === "open" && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" className="rounded-full" onClick={() => void rematch()}>
            Opnieuw zoeken
          </Button>
          <Button size="sm" variant="outline" className="rounded-full" onClick={() => void close()}>
            Sluiten (zelf oppakken)
          </Button>
        </div>
      )}
    </article>
  );
}

function NewAssignment({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    brand: PARTNER_BRANDS[0] as string,
    organisation: "",
    org_type: "",
    city: "",
    province: "",
    contact_name: "",
    email: "",
    phone: "",
    question: "",
  });
  const [ways, setWays] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value });
  async function save() {
    if (f.organisation.trim().length < 2 || !f.org_type || f.city.trim().length < 2 || f.contact_name.trim().length < 2) {
      toast.error("Vul organisatie, soort, plaats en contactpersoon in.");
      return;
    }
    if (!ways.length) {
      toast.error("Kies minstens één manier van contact.");
      return;
    }
    if (!f.email.trim() && !f.phone.trim()) {
      toast.error("Vul een e-mailadres of telefoonnummer in.");
      return;
    }
    const { error } = await supabase.from("assignments").insert({
      brand: f.brand,
      organisation: f.organisation.trim(),
      org_type: f.org_type,
      city: f.city.trim(),
      province: f.province || null,
      contact_ways: ways,
      question: f.question.trim() || null,
      contact_name: f.contact_name.trim(),
      email: f.email.trim().toLowerCase() || null,
      phone: f.phone.trim() || null,
    });
    toast[error ? "error" : "success"](error ? "Toevoegen lukte niet." : "Toegevoegd. Passende klantenzoekers krijgen een uitnodiging.");
    if (!error) {
      void qc.invalidateQueries({ queryKey: ["assignments-admin"] });
      onDone();
    }
  }
  const field = "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm";
  return (
    <div className="space-y-2 rounded-3xl bg-secondary p-4 text-sm text-secondary-foreground">
      <p className="text-xs">Alleen met toestemming van de organisatie om benaderd te worden.</p>
      <select className={field} value={f.brand} onChange={set("brand")} aria-label="Merk">
        {PARTNER_BRANDS.map((b) => (
          <option key={b} value={b}>
            {BRANDS[b].emoji} {BRANDS[b].name}
          </option>
        ))}
      </select>
      <input className={field} placeholder="Naam organisatie" value={f.organisation} onChange={set("organisation")} maxLength={120} />
      <select className={field} value={f.org_type} onChange={set("org_type")} aria-label="Soort">
        <OrgTypeOptions />
      </select>
      <div className="grid grid-cols-2 gap-2">
        <input className={field} placeholder="Plaats" value={f.city} onChange={set("city")} maxLength={80} />
        <select className={field} value={f.province} onChange={set("province")} aria-label="Provincie">
          <option value="">Provincie…</option>
          {PROVINCES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>
      <input className={field} placeholder="Contactpersoon" value={f.contact_name} onChange={set("contact_name")} maxLength={80} />
      <div className="grid grid-cols-2 gap-2">
        <input className={field} placeholder="E-mail" value={f.email} onChange={set("email")} maxLength={200} />
        <input className={field} placeholder="Telefoon" value={f.phone} onChange={set("phone")} maxLength={30} />
      </div>
      <div className="flex flex-wrap gap-1">
        {CONTACT_WAYS.map((w) => (
          <button
            key={w.id}
            type="button"
            aria-pressed={ways.includes(w.id)}
            onClick={() => setWays(ways.includes(w.id) ? ways.filter((x) => x !== w.id) : [...ways, w.id])}
            className={`rounded-full border px-2 py-1 text-xs ${ways.includes(w.id) ? "border-primary bg-primary/20 font-semibold" : "border-input"}`}
          >
            {w.emoji} {w.label}
          </button>
        ))}
      </div>
      <textarea
        className="w-full rounded-xl border border-input bg-background p-3 text-sm"
        rows={2}
        placeholder="Vraag van de organisatie (mag leeg)"
        value={f.question}
        onChange={set("question")}
        maxLength={1000}
      />
      <Button className="w-full rounded-full" onClick={() => void save()}>
        Opdracht toevoegen
      </Button>
    </div>
  );
}
