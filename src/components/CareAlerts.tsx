import { useState } from "react";
import { TriggerText } from "@/components/TriggerText";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { notifyCareStep } from "@/lib/push.functions";
import { HelpLines } from "@/components/HelpLines";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export type CareAlert = {
  id: string;
  created_at: string;
  source: string;
  excerpt: string;
  status: string;
  author_id: string | null;
  author_name: string | null;
  author_username: string | null;
  author_age: number | null;
  claimed_by: string | null;
  claimed_name: string | null;
  claimed_at: string | null;
  handled_name: string | null;
  handled_at: string | null;
  handled_note: string | null;
};

const SOURCE: Record<string, string> = {
  post: "Bericht in een groep",
  comment: "Reactie in een groep",
  dm: "Privégesprek",
  vraag: "Anonieme vraag",
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("nl-NL", {
    timeZone: "Europe/Amsterdam",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export function useCareAlerts(enabled = true) {
  return useQuery({
    queryKey: ["care-alerts"],
    enabled,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("care_alerts" as never);
      if (error) return null;
      return (data ?? []) as unknown as CareAlert[];
    },
  });
}

/**
 * Care signals (words about suicide or self-harm) for coaches and admins (update-111): one person
 * picks a signal up, reaches out and writes down what they did; admins hear it straight away.
 */
export function CareAlerts({ forAdmin = false }: { forAdmin?: boolean }) {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const qc = useQueryClient();
  const { data, isLoading } = useCareAlerts(!!uid);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  if (isLoading) return null;
  if (data == null)
    return forAdmin ? null : (
      <p className="rounded-2xl bg-muted p-3 text-sm">
        Zorgsignalen laden niet. Vraag de beheerder om update-111 in Supabase te draaien.
      </p>
    );
  const open = data.filter((a) => a.status === "open");
  const done = data.filter((a) => a.status !== "open");
  if (forAdmin && data.length === 0) return null;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["care-alerts"] });
    qc.invalidateQueries({ queryKey: ["safety-alerts"] });
    qc.invalidateQueries({ queryKey: ["coach-open"] });
    qc.invalidateQueries({ queryKey: ["admin-news"] });
  };

  async function claim(a: CareAlert) {
    setBusy(a.id);
    const { error } = await supabase.rpc("claim_care_alert" as never, { _id: a.id } as never);
    setBusy(null);
    if (error) return void toast.error(error.message);
    toast.success("Jij pakt dit op 💛");
    notifyCareStep({ data: { alertId: a.id, step: "opgepakt" } }).catch(() => {});
    refresh();
  }

  async function handle(a: CareAlert) {
    const note = (notes[a.id] ?? "").trim();
    if (!forAdmin && note.length < 5)
      return void toast.error("Schrijf kort op wat je hebt gedaan.");
    setBusy(a.id);
    const { error } = await supabase.rpc(
      "handle_care_alert" as never,
      { _id: a.id, _note: note } as never,
    );
    setBusy(null);
    if (error) return void toast.error(error.message);
    toast.success("Afgehandeld. Dankjewel 💛");
    notifyCareStep({ data: { alertId: a.id, step: "afgehandeld" } }).catch(() => {});
    refresh();
  }

  return (
    <section
      className={`space-y-3 rounded-3xl bg-card p-5 shadow-soft ${open.length ? "border-2 border-destructive" : ""}`}
    >
      <h2 className="text-lg">🆘 Zorgsignalen{open.length ? ` (${open.length} open)` : ""}</h2>
      {open.length > 0 && (
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>
            Iemand schreef iets over zelfmoord of zichzelf pijn doen en kreeg meteen hulpnummers te
            zien. Zo help je:
          </p>
          <ol className="list-decimal space-y-0.5 pl-4">
            <li>Tik op "Ik pak dit op", dan weet iedereen dat jij het doet.</li>
            <li>
              Stuur een lief, rustig bericht via Berichten. Vraag hoe het gaat en luister. Je hoeft
              niets op te lossen.
            </li>
            <li>Wijs op 113 (0800-0113) of de Kindertelefoon (0800-0432).</li>
            <li>Bij direct gevaar: bel 112 en laat het de beheerder meteen weten.</li>
            <li>Schrijf kort op wat je hebt gedaan en tik op "Afgehandeld".</li>
          </ol>
        </div>
      )}
      {open.length === 0 && (
        <p className="text-sm text-muted-foreground">Er staan geen open zorgsignalen. 💛</p>
      )}

      {open.map((a) => {
        const mine = a.claimed_by === uid;
        const other = !!a.claimed_by && !mine;
        return (
          <div key={a.id} className="space-y-2 rounded-2xl bg-muted p-3 text-sm">
            <p className="text-xs font-semibold text-muted-foreground">
              {SOURCE[a.source] ?? a.source} · {when(a.created_at)}
            </p>
            <p className="font-semibold">
              {a.author_name ?? "Lid"}
              {a.author_username && (
                <span className="ml-1 font-normal text-muted-foreground">@{a.author_username}</span>
              )}
              {a.author_age != null && (
                <span className="ml-1 rounded-full bg-card px-1.5 text-[10px]">
                  {a.author_age} jaar
                </span>
              )}
            </p>
            <TriggerText text={a.excerpt} />
            <p className="text-xs">
              {a.claimed_by
                ? `🎓 ${mine ? "Jij pakt" : `${a.claimed_name ?? "Iemand"} pakt`} dit op sinds ${when(a.claimed_at ?? a.created_at)}`
                : "⏳ Nog niemand heeft dit opgepakt"}
            </p>
            {!a.claimed_by && (
              <Button
                size="sm"
                className="rounded-full"
                disabled={busy === a.id}
                onClick={() => claim(a)}
              >
                🙋 Ik pak dit op
              </Button>
            )}
            {(mine || (forAdmin && other)) && (
              <div className="space-y-2">
                {mine && a.author_username && (
                  <Link to="/berichten" className="text-xs font-semibold text-primary underline">
                    Stuur @{a.author_username} een bericht via Berichten
                  </Link>
                )}
                <Textarea
                  value={notes[a.id] ?? ""}
                  onChange={(e) => setNotes((n) => ({ ...n, [a.id]: e.target.value }))}
                  maxLength={600}
                  rows={2}
                  placeholder={
                    forAdmin && other
                      ? "Wat is er gedaan? (je handelt dit af namens de coach)"
                      : "Wat heb je gedaan? Bijvoorbeeld: bericht gestuurd, gaat iets beter, 113 genoemd."
                  }
                  className="rounded-2xl bg-card"
                />
                <Button
                  size="sm"
                  className="rounded-full"
                  disabled={busy === a.id}
                  onClick={() => handle(a)}
                >
                  ✓ Afgehandeld
                </Button>
              </div>
            )}
          </div>
        );
      })}

      {done.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold">
            Afgehandeld, laatste 14 dagen ({done.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {done.map((a) => (
              <li key={a.id} className="rounded-2xl bg-muted p-3">
                <p className="text-xs text-muted-foreground">
                  {a.author_name ?? "Lid"} · signaal {when(a.created_at)}
                </p>
                <p className="font-semibold">
                  ✅ {a.handled_name ?? "Onbekend"} · {a.handled_at && when(a.handled_at)}
                </p>
                {a.handled_note && <p className="whitespace-pre-wrap">{a.handled_note}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}

      <details className="text-xs">
        <summary className="cursor-pointer font-semibold">Hulpnummers om door te geven</summary>
        <div className="mt-2">
          <HelpLines compact />
        </div>
      </details>
    </section>
  );
}
