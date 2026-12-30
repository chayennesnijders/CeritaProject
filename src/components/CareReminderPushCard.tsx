import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { notifyCareReminder } from "@/lib/push.functions";
import { CARE_REMINDER_PUSH } from "@/lib/care-reminder";

/** Beheer: one push about the "geen crisisdienst" pop-up, sent once, after a confirmation in the app. */
export function CareReminderPushCard() {
  const send = useServerFn(notifyCareReminder);
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data } = useQuery({
    queryKey: ["care-reminder-push"],
    queryFn: () => send({ data: { check: true } }),
  });
  async function go() {
    setBusy(true);
    try {
      const r = await send({ data: {} });
      toast.success(`Melding verstuurd naar ${r.people} van de ${r.targets ?? r.people} mensen.`);
      setConfirm(false);
      qc.invalidateQueries({ queryKey: ["care-reminder-push"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Versturen lukte niet.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <h2 className="font-display text-lg font-bold text-primary">
        💛 Herinnering: geen crisisdienst
      </h2>
      <p className="text-sm text-muted-foreground">
        Jongeren en coaches zien de herinnering één keer als pop-up op Home. Met deze knop krijgen
        ze er één melding over. Mensen met stille uren op dat moment krijgen hem niet, dus stuur hem
        overdag.
      </p>
      <p className="rounded-2xl bg-muted p-3 text-sm">
        <b>{CARE_REMINDER_PUSH.title}</b>
        <br />
        {CARE_REMINDER_PUSH.body}
      </p>
      {data?.sentAt ? (
        <p className="text-sm font-semibold">
          ✓ Verstuurd op {new Date(data.sentAt).toLocaleString("nl-NL")}
        </p>
      ) : !confirm ? (
        <Button className="rounded-full" onClick={() => setConfirm(true)}>
          🔔 Stuur jongeren en coaches een melding
        </Button>
      ) : (
        <div className="space-y-2 rounded-2xl border-2 border-primary p-3 text-sm">
          <p>
            Deze melding gaat één keer naar alle jongeren en coaches met meldingen aan. Versturen?
          </p>
          <div className="flex gap-2">
            <Button size="sm" className="rounded-full" disabled={busy} onClick={() => void go()}>
              {busy ? "Versturen…" : "Ja, versturen"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
              Annuleren
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
