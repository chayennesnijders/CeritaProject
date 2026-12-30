import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { notifyAppStore } from "@/lib/push.functions";
import { APP_STORE_PUSH } from "@/lib/app-store-push";

/** Beheer: one push that the app is in the App Store, to iPhone users of the web app. Sent once. */
export function AppStorePushCard() {
  const send = useServerFn(notifyAppStore);
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data } = useQuery({
    queryKey: ["app-store-push"],
    queryFn: () => send({ data: { check: true } }),
  });
  async function go() {
    setBusy(true);
    try {
      const r = await send({ data: {} });
      toast.success(`Melding verstuurd naar ${r.people} van de ${r.targets} mensen.`);
      setConfirm(false);
      qc.invalidateQueries({ queryKey: ["app-store-push"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Versturen lukte niet.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <h2 className="font-display text-lg font-bold text-primary">
        🍎 Melding: de app staat in de App Store
      </h2>
      <p className="text-sm text-muted-foreground">
        Gaat alleen naar mensen die CeritaProject op een iPhone of iPad via de website of het
        beginscherm gebruiken en de App Store-app nog niet hebben
        {data ? ` (nu ${data.targets} mensen)` : ""}. Wie op dat moment stille uren heeft, krijgt
        hem niet, dus stuur hem overdag.
      </p>
      <p className="rounded-2xl bg-muted p-3 text-sm">
        <b>{APP_STORE_PUSH.title}</b>
        <br />
        {APP_STORE_PUSH.body}
      </p>
      {data?.sentAt ? (
        <p className="text-sm font-semibold">
          ✓ Verstuurd op {new Date(data.sentAt).toLocaleString("nl-NL")}
        </p>
      ) : !confirm ? (
        <Button className="rounded-full" onClick={() => setConfirm(true)}>
          🔔 Stuur de App Store-melding
        </Button>
      ) : (
        <div className="space-y-2 rounded-2xl border-2 border-primary p-3 text-sm">
          <p>Deze melding gaat één keer naar iPhone-gebruikers zonder de app. Versturen?</p>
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
