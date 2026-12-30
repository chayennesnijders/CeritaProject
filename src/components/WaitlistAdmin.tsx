import { useState } from "react";
import { heardCounts } from "@/lib/heard-from";
import { MAILS, rate, type MailId } from "@/lib/mail-clicks";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { countBySource, sourceLabel, storeLabel, WAITLIST_STORES } from "@/lib/waitlist";
import { PIONEER_PLACES } from "@/lib/pet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useServerFn } from "@tanstack/react-start";
import { sendLaunchMails } from "@/lib/launch-mail.functions";
import { FEEDBACK_REASONS } from "@/lib/peek-mail";

/**
 * Beheer → Overzicht: the waiting list. Counts per phone, copy the addresses (Android first), mark
 * them as mailed, and take someone off the list (with an in-app confirmation).
 */
export function WaitlistAdmin() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const [confirmCleanup, setConfirmCleanup] = useState(false);
  const [who, setWho] = useState<"alle" | "jongere" | "ouder">("alle");
  const { data: all = [], error } = useQuery({
    queryKey: ["waitlist"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("waitlist")
        .select("id, email, age, store, parent_ok, source, created_at, mailed_at, kind")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  // Young people and parents share the list; the choice above filters everything below.
  const rows = who === "alle" ? all : all.filter((r) => (r.kind ?? "jongere") === who);
  const week = Date.now() - 7 * 86400000;
  const recent = rows.filter((r) => new Date(r.created_at).getTime() > week).length;
  const toMail = (store: string) =>
    rows.filter((r) => !r.mailed_at && (r.store === store || r.store === "beide"));

  async function copy(list: typeof rows, label: string) {
    if (!list.length) {
      toast("Niemand om te mailen.");
      return;
    }
    await navigator.clipboard.writeText(list.map((r) => r.email).join(", "));
    toast.success(`${list.length} adressen (${label}) gekopieerd. Zet ze in BCC!`);
  }
  async function markMailed(list: typeof rows) {
    if (!list.length) return;
    const { error: err } = await supabase
      .from("waitlist")
      .update({ mailed_at: new Date().toISOString() })
      .in(
        "id",
        list.map((r) => r.id),
      );
    toast[err ? "error" : "success"](err ? err.message : `${list.length} gemarkeerd als gemaild`);
    qc.invalidateQueries({ queryKey: ["waitlist"] });
  }
  async function remove(id: string) {
    const { data, error: err } = await supabase.from("waitlist").delete().eq("id", id).select("id");
    setConfirm(null);
    if (err || !data?.length) {
      toast.error(err?.message ?? "Verwijderen lukte niet");
      return;
    }
    toast.success("Van de wachtlijst gehaald");
    qc.invalidateQueries({ queryKey: ["waitlist"] });
  }

  // The privacy statement promises: after the mail, you come off the list.
  async function removeMailed() {
    const { data, error: err } = await supabase
      .from("waitlist")
      .delete()
      .not("mailed_at", "is", null)
      .select("id");
    setConfirmCleanup(false);
    if (err) {
      toast.error(err.message);
      return;
    }
    toast.success(`${data?.length ?? 0} gemailde adressen van de lijst gehaald`);
    qc.invalidateQueries({ queryKey: ["waitlist"] });
  }
  const mailed = rows.filter((r) => r.mailed_at).length;

  const shown = rows.filter((r) => r.email.includes(q.trim().toLowerCase())).slice(0, 30);
  return (
    <section className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
      <h2 className="text-lg">📝 Wachtlijst</h2>
      <PioneerSwitch />
      <div className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1 text-xs font-semibold">
        {(
          [
            ["alle", `Alle (${all.length})`],
            [
              "jongere",
              `🧑 Jongeren (${all.filter((r) => (r.kind ?? "jongere") === "jongere").length})`,
            ],
            ["ouder", `👨‍👩‍👧 Ouders (${all.filter((r) => r.kind === "ouder").length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setWho(k)}
            className={`rounded-full px-2 py-2 ${who === k ? "bg-primary text-primary-foreground" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      {error ? (
        <p className="text-sm text-destructive">
          Laden lukte niet. Zijn update-32 en update-60 al in Supabase geplakt?
        </p>
      ) : (
        <>
          <AccountsFromWaitlist />
          <div className="grid grid-cols-2 gap-2 text-center text-sm">
            <div className="rounded-2xl bg-muted p-3">
              <span className="block text-2xl font-bold text-primary">{rows.length}</span>op de
              lijst
            </div>
            <div className="rounded-2xl bg-muted p-3">
              <span className="block text-2xl font-bold text-primary">{recent}</span>deze week
            </div>
            {WAITLIST_STORES.map((s) => (
              <div key={s.id} className="rounded-2xl bg-muted p-3 last:col-span-2">
                <span className="block text-xl font-bold">
                  {rows.filter((r) => r.store === s.id).length}
                </span>
                {s.emoji} {s.label}
              </div>
            ))}
          </div>
          <div className="space-y-1.5 rounded-2xl bg-muted p-3">
            <p className="text-sm font-semibold">Waar komen ze vandaan?</p>
            {countBySource(rows).map((x) => (
              <div key={x.source} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{x.label}</span>
                <span className="font-bold">{x.count}</span>
                <span className="w-10 text-right text-xs text-muted-foreground">
                  {Math.round((x.count / rows.length) * 100)}%
                </span>
              </div>
            ))}
            {rows.length === 0 && <p className="text-xs text-muted-foreground">Nog niemand.</p>}
            <p className="pt-1 text-[11px] text-muted-foreground">
              Zet achter je link waar je hem deelt, bijvoorbeeld app.ceritaproject.nl/wachtlijst
              <strong>?bron=whatsapp</strong>. Dan zie je het hier.
            </p>
          </div>
          <HeardFromStats />
          <LaunchMailCard
            open={{
              jongere: all.filter((r) => (r.kind ?? "jongere") === "jongere" && !r.mailed_at)
                .length,
              ouder: all.filter((r) => r.kind === "ouder" && !r.mailed_at).length,
            }}
          />
          <ReminderCard />
          <PeekMailCard />
          <AppStoreMailCard />
          <MailClickStats />
          <FeedbackResults />
          <p className="text-xs text-muted-foreground">
            Mailen: kopieer de adressen en zet ze in je mail in <strong>BCC</strong>, zodat niemand
            elkaars adres ziet. Daarna tik je op "gemaild", zodat je niemand twee keer mailt.
          </p>
          <div className="grid gap-2">
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 rounded-full"
                onClick={() => copy(toMail("play"), "Android")}
              >
                🤖 Kopieer Android ({toMail("play").length})
              </Button>
              <Button
                variant="ghost"
                className="rounded-full"
                onClick={() => markMailed(toMail("play"))}
              >
                gemaild
              </Button>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 rounded-full"
                onClick={() => copy(toMail("apple"), "iPhone")}
              >
                🍎 Kopieer iPhone ({toMail("apple").length})
              </Button>
              <Button
                variant="ghost"
                className="rounded-full"
                onClick={() => markMailed(toMail("apple"))}
              >
                gemaild
              </Button>
            </div>
          </div>
          {mailed > 0 &&
            (confirmCleanup ? (
              <div className="flex items-center gap-2 rounded-2xl bg-muted p-2 text-sm">
                <span className="flex-1">
                  {mailed} gemailde adressen weghalen? Let op: wie nog geen account heeft, verliest
                  dan zijn plek voor Riti. Wacht hiermee tot de meesten een account hebben.
                </span>
                <Button
                  size="sm"
                  variant="destructive"
                  className="rounded-full"
                  onClick={removeMailed}
                >
                  Ja
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  onClick={() => setConfirmCleanup(false)}
                >
                  Nee
                </Button>
              </div>
            ) : (
              <button className="text-xs underline" onClick={() => setConfirmCleanup(true)}>
                Haal de {mailed} gemailde adressen van de lijst (dat beloven we in de
                privacyverklaring)
              </button>
            ))}
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Zoek een e-mailadres…"
            className="rounded-2xl"
          />
          <div className="space-y-1">
            {shown.map((r) => (
              <div key={r.id} className="rounded-2xl bg-muted p-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-semibold">{r.email}</span>
                  {confirm === r.id ? (
                    <>
                      <button
                        className="font-semibold text-destructive"
                        onClick={() => remove(r.id)}
                      >
                        Ja, weg
                      </button>
                      <button onClick={() => setConfirm(null)}>Nee</button>
                    </>
                  ) : (
                    <button className="underline" onClick={() => setConfirm(r.id)}>
                      Verwijderen
                    </button>
                  )}
                </div>
                <p className="text-muted-foreground">
                  {r.kind === "ouder" ? "👨‍👩‍👧 ouder" : `${r.age} jaar`} · {storeLabel(r.store)}
                  {` · ${sourceLabel(r.source)}`} ·{" "}
                  {new Date(r.created_at).toLocaleDateString("nl-NL")}
                  {r.mailed_at ? " · ✉️ gemaild" : ""}
                </p>
              </div>
            ))}
            {rows.length === 0 && <p className="text-sm text-muted-foreground">Nog niemand.</p>}
          </div>
        </>
      )}
    </section>
  );
}

/**
 * Riti for the first 500 young people (waitlist and existing accounts, update-77): open it once everyone
 * has heard the app is online. Until then pioneers see that their place is waiting.
 */
function PioneerSwitch() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["pioneer-settings"],
    queryFn: async () => {
      const [s, left] = await Promise.all([
        supabase.from("pioneer_settings").select("open").maybeSingle(),
        supabase.rpc("pioneer_places_left"),
      ]);
      if (s.error) return null; // update-77 not run yet
      return { open: !!s.data?.open, left: left.data ?? null };
    },
  });
  if (!data) return null;
  const toggle = async () => {
    const { error } = await supabase.rpc("set_pioneers_open", { _open: !data.open });
    toast[error ? "error" : "success"](
      error ? error.message : !data.open ? "Riti staat open 🧸" : "Riti staat weer dicht",
    );
    void qc.invalidateQueries({ queryKey: ["pioneer-settings"] });
    void qc.invalidateQueries({ queryKey: ["exclusive-unlocks"] });
  };
  const taken = data.left === null ? null : PIONEER_PLACES - data.left;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-secondary p-3 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          🧸 Riti voor de eerste {PIONEER_PLACES} {data.open ? "· open" : "· nog dicht"}
        </p>
        <p className="text-xs text-muted-foreground">
          {taken !== null &&
            `${taken} van de ${PIONEER_PLACES} plekken bezet (wachtlijst en accounts samen). `}
          Zet dit open als iedereen gemaild is dat de app online staat.
        </p>
      </div>
      <Button
        size="sm"
        className="rounded-full"
        variant={data.open ? "outline" : "default"}
        onClick={() => void toggle()}
      >
        {data.open ? "Weer dicht" : "Riti openzetten"}
      </Button>
    </div>
  );
}

/**
 * The launch mail ("De app is er!") straight from here through Resend: first an example to yourself,
 * then per group, one mail per address in batches; sent rows are marked mailed, so nobody gets it twice.
 */
type ReminderOpen = {
  jongere: number;
  ouder: number;
  met_account: number;
  herinnerd: number;
  adressen?: number;
  adressen_met_account?: number;
  zonder_account_jongere?: number;
  zonder_account_ouder?: number;
};

function useReminderOpen() {
  return useQuery({
    queryKey: ["waitlist-reminder-open"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("waitlist_reminder_open" as never);
      if (error) throw error;
      return data as unknown as ReminderOpen;
    },
  });
}

/** How many waitlist e-mail addresses made an account and how many did not (update-108; only numbers). */
function AccountsFromWaitlist() {
  const { data, isError } = useReminderOpen();
  if (isError || !data) return null;
  if (data.adressen === undefined)
    return (
      <p className="rounded-2xl bg-muted p-3 text-xs">
        📬 Wil je zien hoeveel mailadressen nog geen account hebben? Plak update-108 in Supabase →
        SQL Editor en klik Run.
      </p>
    );
  const total = data.adressen;
  const withAcc = data.adressen_met_account ?? 0;
  const without = total - withAcc;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return (
    <div className="space-y-2 rounded-2xl border-2 border-primary bg-card p-3 text-sm">
      <p className="font-semibold">📬 Account gemaakt?</p>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-xl bg-muted p-2">
          <span className="block text-2xl font-bold text-destructive">{without}</span>
          nog geen account ({pct(without)}%)
        </div>
        <div className="rounded-xl bg-muted p-2">
          <span className="block text-2xl font-bold text-primary">{withAcc}</span>
          wel een account ({pct(withAcc)}%)
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Zonder account: 🧑 {data.zonder_account_jongere ?? 0} jongeren · 👨‍👩‍👧{" "}
        {data.zonder_account_ouder ?? 0} ouders. Van {total} verschillende mailadressen op de
        wachtlijst (dubbele adressen tellen één keer). Een account telt mee als het met hetzelfde
        mailadres is gemaakt.
      </p>
    </div>
  );
}

/** The one reminder for waitlist addresses that made no account yet (update-101). */
function ReminderCard() {
  const { data, isError } = useReminderOpen();
  if (isError)
    return (
      <p className="rounded-2xl bg-muted p-3 text-xs">
        🔔 Herinnering sturen: plak eerst update-101 in Supabase → SQL Editor en klik Run.
      </p>
    );
  if (!data) return null;
  return <LaunchMailCard open={data} reminder info={data} />;
}

function LaunchMailCard({
  open,
  reminder = false,
  peek = false,
  appstore = false,
  info,
}: {
  open: { jongere: number; ouder: number };
  reminder?: boolean;
  peek?: boolean;
  appstore?: boolean;
  info?: { met_account: number; herinnerd: number };
}) {
  const qc = useQueryClient();
  const send = useServerFn(sendLaunchMails);
  const [busy, setBusy] = useState<string | null>(null);
  const [sure, setSure] = useState<"jongere" | "ouder" | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  async function test(kind: "jongere" | "ouder") {
    setBusy(`test-${kind}`);
    try {
      const r = await send({ data: { kind, test: true, reminder, peek, appstore } });
      toast.success(`Voorbeeld verstuurd naar ${r.to}. Kijk ook even in je spam.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Versturen lukte niet.");
    } finally {
      setBusy(null);
    }
  }
  async function all(kind: "jongere" | "ouder") {
    setSure(null);
    setBusy(kind);
    let total = 0;
    try {
      for (let round = 0; round < 200; round++) {
        const r = await send({ data: { kind, reminder, peek, appstore } });
        total += r.sent;
        setProgress(`${total} verstuurd, nog ${r.left} te gaan…`);
        if (!r.left || !r.sent) break;
      }
      toast.success(`Klaar: ${total} mails verstuurd.`);
    } catch (e) {
      toast.error(
        `${e instanceof Error ? e.message : "Versturen lukte niet."} (${total} waren al verstuurd.)`,
      );
    } finally {
      setBusy(null);
      setProgress(null);
      void qc.invalidateQueries({ queryKey: ["waitlist"] });
      void qc.invalidateQueries({ queryKey: ["waitlist-reminder-open"] });
      void qc.invalidateQueries({ queryKey: ["waitlist-peek-open"] });
      void qc.invalidateQueries({ queryKey: ["waitlist-appstore-open"] });
    }
  }
  const groups = [
    ["jongere", "🧑 Jongeren"],
    ["ouder", "👨‍👩‍👧 Ouders"],
  ] as const;
  return (
    <div className="space-y-2 rounded-2xl border-2 border-primary bg-secondary p-3 text-sm text-secondary-foreground">
      <p className="font-semibold">
        {appstore
          ? '🍎 App Store-mail: "CeritaProject staat nu in de App Store"'
          : peek
            ? '👀 Derde mail: "Er gebeurt van alles op CeritaProject"'
            : reminder
              ? '🔔 Herinnering: "Je plek staat nog klaar"'
              : '🚀 Lanceermail: "De app is er!"'}
      </p>
      {appstore ? (
        <p className="text-xs">
          Kort, met één grote App Store-knop. Alleen naar wie op de wachtlijst iPhone of "weet ik
          niet" koos en nog geen account heeft. Android-mensen krijgen niets en niemand krijgt hem
          twee keer. Stuur eerst een voorbeeld naar jezelf.
        </p>
      ) : peek ? (
        <p className="text-xs">
          Geen herinnering maar een kijkje: echte cijfers uit de app (verhalen gelezen,
          groepsberichten, stemming) en één korte vraag: "Wat houdt je tegen?". Alleen naar wie nog
          geen account heeft, en niemand krijgt hem twee keer. Er gaat niets vanzelf: jij verstuurt
          hem. Stuur eerst een voorbeeld naar jezelf.
        </p>
      ) : reminder ? (
        <p className="text-xs">
          Eén herinnering, alleen naar wie met dat e-mailadres nog geen account heeft. Wie al een
          account maakte, krijgt niets. Niemand krijgt hem twee keer.
          {info && ` ${info.met_account} van de wachtlijst hebben al een account.`}
          {info && info.herinnerd > 0 && ` ${info.herinnerd} kregen de herinnering al.`}
        </p>
      ) : (
        <p className="text-xs">
          Iedereen krijgt een eigen mail (niemand ziet een ander adres), met uitleg voor de telefoon
          die hij koos. Op de iPhone staat de uitleg voor het beginscherm, tot de app in de App
          Store staat. Stuur eerst een voorbeeld naar jezelf.
        </p>
      )}
      {groups.map(([kind, label]) => (
        <div key={kind} className="space-y-1.5 rounded-xl bg-card p-2 text-foreground">
          <p className="font-semibold">
            {label}: {open[kind]}{" "}
            {appstore
              ? "met iPhone zonder account"
              : reminder || peek
                ? "zonder account"
                : "nog niet gemaild"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={!!busy}
              onClick={() => void test(kind)}
            >
              {busy === `test-${kind}` ? "Bezig…" : "Voorbeeld naar mij"}
            </Button>
            {sure === kind ? (
              <>
                <Button
                  size="sm"
                  className="rounded-full"
                  disabled={!!busy}
                  onClick={() => void all(kind)}
                >
                  Ja, verstuur naar {open[kind]}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  onClick={() => setSure(null)}
                >
                  Nee
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                className="rounded-full"
                disabled={!!busy || open[kind] === 0}
                onClick={() => setSure(kind)}
              >
                {busy === kind ? "Bezig…" : "Versturen"}
              </Button>
            )}
          </div>
        </div>
      ))}
      {progress && <p className="text-xs font-semibold">{progress}</p>}
    </div>
  );
}

type PeekOpen = { jongere: number; ouder: number; verstuurd: number; account_na_mail: number };

/** The third mail (update-112): sent by hand, only to addresses without an account. */
export function PeekMailCard() {
  const { data, isError } = useQuery({
    queryKey: ["waitlist-peek-open"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("waitlist_peek_open" as never);
      if (error) throw error;
      return data as unknown as PeekOpen;
    },
  });
  if (isError)
    return (
      <p className="rounded-2xl bg-muted p-3 text-xs">
        👀 Derde mail sturen: plak eerst update-112 in Supabase → SQL Editor en klik Run.
      </p>
    );
  if (!data) return null;
  return (
    <div className="space-y-2">
      <LaunchMailCard open={data} peek />
      {data.verstuurd > 0 && (
        <p className="text-xs text-muted-foreground">
          {data.verstuurd} kregen de derde mail. Daarvan maakten er {data.account_na_mail} daarna
          een account.
        </p>
      )}
    </div>
  );
}

/** The App Store mail (update-129): sent by hand, only to the iPhone group without an account. */
export function AppStoreMailCard() {
  const { data, isError } = useQuery({
    queryKey: ["waitlist-appstore-open"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("waitlist_appstore_open" as never);
      if (error) throw error;
      return data as unknown as PeekOpen;
    },
  });
  if (isError)
    return (
      <p className="rounded-2xl bg-muted p-3 text-xs">
        🍎 App Store-mail sturen: plak eerst update-129 in Supabase → SQL Editor en klik Run.
      </p>
    );
  if (!data) return null;
  return (
    <div className="space-y-2">
      <LaunchMailCard open={data} appstore />
      {data.verstuurd > 0 && (
        <p className="text-xs text-muted-foreground">
          {data.verstuurd} kregen de App Store-mail. Daarvan maakten er {data.account_na_mail}{" "}
          daarna een account.
        </p>
      )}
    </div>
  );
}

type FeedbackStats = {
  reasons: Record<string, number>;
  notes: { reason: string; note: string; kind: string; at: string }[];
};

/** The answers to "Wat houdt je tegen?": totals per answer and the notes, never who wrote them. */
export function FeedbackResults() {
  const { data } = useQuery({
    queryKey: ["waitlist-feedback"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("waitlist_feedback_stats" as never);
      if (error) return null;
      return data as unknown as FeedbackStats;
    },
  });
  if (!data) return null;
  const total = Object.values(data.reasons).reduce((a, b) => a + b, 0);
  if (total === 0)
    return (
      <p className="rounded-2xl bg-muted p-3 text-xs">
        💭 Wat houdt ze tegen? Hier verschijnen de antwoorden zodra mensen reageren op de derde
        mail.
      </p>
    );
  const top = Math.max(1, ...Object.values(data.reasons));
  return (
    <div className="space-y-2 rounded-2xl border-2 border-primary bg-card p-3 text-sm">
      <p className="font-semibold">💭 Wat houdt ze tegen? ({total} antwoorden)</p>
      <ul className="space-y-1.5">
        {FEEDBACK_REASONS.map((r) => {
          const n = data.reasons[r.id] ?? 0;
          return (
            <li key={r.id} className="relative overflow-hidden rounded-xl px-3 py-1.5">
              <span
                className="absolute inset-y-0 left-0 rounded-xl bg-primary/15"
                style={{ width: `${(n / top) * 100}%` }}
                aria-hidden
              />
              <span className="relative flex justify-between gap-3">
                <span>{r.label}</span>
                <span className="tabular-nums text-muted-foreground">
                  {n} ({Math.round((n / total) * 100)}%)
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {data.notes.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs font-semibold">
            Toelichtingen ({data.notes.length})
          </summary>
          <ul className="mt-2 space-y-1.5">
            {data.notes.map((n, i) => (
              <li key={i} className="rounded-xl bg-muted p-2 text-xs">
                <span className="font-semibold">
                  {n.kind === "ouder" ? "👨‍👩‍👧" : "🧑"}{" "}
                  {FEEDBACK_REASONS.find((r) => r.id === n.reason)?.label ?? n.reason}:
                </span>{" "}
                {n.note}
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-xs text-muted-foreground">
        Je ziet alleen de antwoorden, niet wie ze gaf.
      </p>
    </div>
  );
}

type MailStat = {
  kind: "jongere" | "ouder";
  mail: MailId;
  sent: number;
  clicked: number;
  account: number;
  clicked_no_account: number;
};

/**
 * What the waitlist mails did (update-115): per mail how many were mailed, tapped a button and have an
 * account now. Only totals, never who; opens are not counted because they are not reliable.
 */
export function MailClickStats() {
  const { data, error } = useQuery({
    queryKey: ["waitlist-mail-stats"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("waitlist_mail_stats" as never);
      if (error) throw error;
      return (data ?? []) as unknown as MailStat[];
    },
  });
  if (error)
    return (
      <p className="rounded-2xl bg-muted p-3 text-xs">
        📬 Draai update-115 in Supabase om te zien wat je mails doen.
      </p>
    );
  if (!data) return null;
  const rows = MAILS.map((m) => {
    const of = data.filter((d) => d.mail === m.id);
    const sum = (k: keyof Omit<MailStat, "kind" | "mail">) => of.reduce((a, d) => a + d[k], 0);
    return {
      ...m,
      sent: sum("sent"),
      clicked: sum("clicked"),
      account: sum("account"),
      waiting: sum("clicked_no_account"),
    };
  }).filter((r) => r.sent > 0);
  return (
    <div className="space-y-2 rounded-2xl border-2 border-primary bg-card p-3 text-sm">
      <p className="font-semibold">📬 Wat deden je mails?</p>
      {rows.length === 0 && (
        <p className="text-xs text-muted-foreground">Nog geen mails verstuurd.</p>
      )}
      {rows.map((r) => (
        <div key={r.id} className="space-y-1 rounded-xl bg-muted p-2">
          <p className="text-xs font-semibold">{r.label}</p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <MailNum n={r.sent} label="gemaild" />
            <MailNum n={r.clicked} label={`klikten (${rate(r.clicked, r.sent)})`} />
            <MailNum n={r.account} label={`hebben account (${rate(r.account, r.sent)})`} />
          </div>
          {r.waiting > 0 && (
            <p className="text-xs">
              👀 <strong>{r.waiting}</strong> klikten wel maar hebben nog geen account.
            </p>
          )}
        </div>
      ))}
      <p className="text-[11px] text-muted-foreground">
        Alleen aantallen, nooit wie. Openen tellen we niet mee: iPhones en mailscanners openen elke
        mail vanzelf. Kliks tellen pas voor mails die na update-115 zijn verstuurd.
      </p>
    </div>
  );
}

function MailNum({ n, label }: { n: number; label: string }) {
  return (
    <div>
      <p className="text-lg font-bold tabular-nums">{n}</p>
      <p className="text-[11px] leading-tight text-muted-foreground">{label}</p>
    </div>
  );
}

/** "Waar ken je CeritaProject van?" (update-116): totals per choice, never who. */
export function HeardFromStats() {
  const { data, error } = useQuery({
    queryKey: ["admin-heard-stats"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_heard_stats" as never);
      if (error) throw error;
      return data as unknown as {
        waitlist: Record<string, number>;
        accounts: Record<string, number>;
        other?: { text: string; n: number }[];
      };
    },
  });
  if (error)
    return (
      <p className="rounded-2xl bg-muted p-3 text-xs">
        📣 Draai update-116 in Supabase om te zien waar mensen CeritaProject van kennen.
      </p>
    );
  if (!data) return null;
  const both: Record<string, number> = { ...data.waitlist };
  for (const [k, n] of Object.entries(data.accounts)) both[k] = (both[k] ?? 0) + n;
  const { total, rows } = heardCounts(both);
  const top = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="space-y-2 rounded-2xl border-2 border-primary bg-card p-3 text-sm">
      <p className="font-semibold">📣 Waar kennen ze CeritaProject van? ({total})</p>
      {total === 0 ? (
        <p className="text-xs text-muted-foreground">
          Nog geen antwoorden. Iedereen die zich vanaf nu aanmeldt (wachtlijst of account) kiest het
          hier.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.id} className="relative overflow-hidden rounded-xl px-3 py-1.5">
              <span
                className="absolute inset-y-0 left-0 rounded-xl bg-primary/15"
                style={{ width: `${(r.count / top) * 100}%` }}
                aria-hidden
              />
              <span className="relative flex items-baseline justify-between gap-3">
                <span className="whitespace-nowrap">
                  {r.emoji} {r.label}
                </span>
                <span className="whitespace-nowrap tabular-nums">
                  {r.count}{" "}
                  <span className="text-muted-foreground">
                    ({Math.round((r.count / Math.max(total, 1)) * 100)}%)
                  </span>
                </span>
              </span>
              <span className="relative block text-[11px] text-muted-foreground">
                wachtlijst {data.waitlist[r.id] ?? 0} · account {data.accounts[r.id] ?? 0}
              </span>
              {r.id === "anders" && (data.other?.length ?? 0) > 0 && (
                <ul className="relative mt-1.5 space-y-0.5 border-l-2 border-primary/40 pl-2 text-xs">
                  {data.other!.map((o) => (
                    <li key={o.text} className="flex justify-between gap-3">
                      <span className="break-words">"{o.text}"</span>
                      <span className="tabular-nums text-muted-foreground">{o.n}×</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-muted-foreground">Alleen aantallen, nooit wie.</p>
    </div>
  );
}
