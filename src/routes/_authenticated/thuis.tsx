import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, MessageSquarePlus, Phone, Send, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { looseDb } from "@/lib/loose-db";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { limitStage, visibleWhileStreaming } from "@/lib/ceritabuddy";
import {
  parseThuisReply,
  THUIS_LINKS,
  THUIS_MAX_MESSAGE,
  THUIS_NAME,
  THUIS_STARTERS,
  THUIS_STYLES,
  type ThuisStarterId,
  type ThuisStyle,
} from "@/lib/cerita-thuis";
import { PARENT_HELP, telHref } from "@/lib/parent";
import { listStamp } from "@/lib/chat-dates";

type Search = { over?: string; gesprek?: string; terug?: boolean };

export const Route = createFileRoute("/_authenticated/thuis")({
  head: () => ({ meta: [{ title: "Cerita Thuis — CeritaProject voor ouders" }] }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s["over"] === "string" && s["over"] ? { over: s["over"].slice(0, 120) } : {}),
    ...(typeof s["gesprek"] === "string" && s["gesprek"] ? { gesprek: s["gesprek"] } : {}),
    ...(s["terug"] === true || s["terug"] === "1" || s["terug"] === 1 ? { terug: true } : {}),
  }),
  component: ThuisPage,
});

type Msg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  safety: boolean;
  created_at: string;
};
type Status = { enabled: boolean; daily_limit: number; used_today: number };
type Prefs = { accepted_at: string | null; style: ThuisStyle };

/** Cerita Thuis: the AI conversation partner for parents. Conversations are only for the parent. */
function ThuisPage() {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const search = Route.useSearch();
  const qc = useQueryClient();
  const [convId, setConvId] = useState<string | null>(search.gesprek ?? null);
  const [chatKey, setChatKey] = useState(0);
  const [showList, setShowList] = useState(false);

  const { data: prefs, isLoading } = useQuery({
    queryKey: ["thuis-prefs", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await looseDb
        .from("thuis_prefs")
        .select("accepted_at, style")
        .eq("user_id", uid!)
        .maybeSingle();
      if (error) return { installed: false, prefs: null };
      return { installed: true, prefs: (data as Prefs | null) ?? null };
    },
  });
  const { data: status } = useQuery({
    queryKey: ["thuis-status", uid],
    enabled: !!uid,
    queryFn: async () => ((await looseDb.rpc("thuis_status")).data as Status | null) ?? null,
  });

  async function savePrefs(patch: Partial<Prefs>) {
    const { error } = await looseDb.from("thuis_prefs").upsert({
      user_id: uid,
      accepted_at: prefs?.prefs?.accepted_at ?? null,
      style: prefs?.prefs?.style ?? "rustig",
      ...patch,
    });
    if (error) {
      toast.error("Dat lukte niet. Probeer het nog eens.");
      return false;
    }
    await qc.invalidateQueries({ queryKey: ["thuis-prefs", uid] });
    return true;
  }

  if (!uid || isLoading) return <p className="pt-6 text-sm text-muted-foreground">Laden…</p>;
  if (prefs && !prefs.installed)
    return (
      <p className="mt-4 rounded-3xl bg-card p-5 text-sm shadow-soft">
        Cerita Thuis is nog niet klaar. Probeer het later nog eens.
      </p>
    );
  if (status && !status.enabled)
    return (
      <div className="mt-4 space-y-2 rounded-3xl bg-card p-5 text-center text-sm shadow-soft">
        <p className="text-3xl">💗</p>
        <p className="font-semibold">{THUIS_NAME} staat even uit</p>
        <p className="text-muted-foreground">
          Probeer het later nog eens. In de bibliotheek vind je ondertussen korte lessen.
        </p>
        <Link
          to="/handleidingen"
          className="inline-block rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground"
        >
          📚 Naar de bibliotheek
        </Link>
      </div>
    );
  if (!prefs?.prefs?.accepted_at)
    return (
      <Intro
        style={prefs?.prefs?.style ?? "rustig"}
        onAccept={(style) => savePrefs({ accepted_at: new Date().toISOString(), style })}
      />
    );

  const style = prefs.prefs.style;
  return (
    <div className="flex flex-col gap-3 pt-2">
      <header className="flex items-center gap-2">
        {showList ? (
          <button
            onClick={() => setShowList(false)}
            className="flex items-center gap-1 text-sm text-primary"
          >
            <ArrowLeft className="size-4" /> Terug
          </button>
        ) : (
          <>
            <span className="grid size-11 place-items-center rounded-full bg-secondary text-2xl">
              💗
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="truncate pb-0.5 font-display text-xl leading-normal">{THUIS_NAME}</h1>
              <p className="truncate text-[11px] text-muted-foreground">
                AI · denkt met je mee · geen hulpverlener
              </p>
            </div>
          </>
        )}
        <div className="ml-auto flex gap-1.5">
          {!showList && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={() => setShowList(true)}
            >
              Gesprekken
            </Button>
          )}
          <Button
            size="icon"
            className="rounded-full"
            aria-label="Nieuw gesprek"
            title="Nieuw gesprek"
            onClick={() => {
              setConvId(null);
              setChatKey((k) => k + 1);
              setShowList(false);
            }}
          >
            <MessageSquarePlus className="size-4" />
          </Button>
        </div>
      </header>
      {showList ? (
        <ConversationList
          uid={uid}
          current={convId}
          style={style}
          onStyle={(s) => void savePrefs({ style: s })}
          onOpen={(id) => {
            setConvId(id);
            setChatKey((k) => k + 1);
            setShowList(false);
          }}
          onDeleted={(id) => {
            if (id === null || id === convId) {
              setConvId(null);
              setChatKey((k) => k + 1);
            }
          }}
        />
      ) : (
        <Chat
          key={chatKey}
          uid={uid}
          convId={convId}
          onConversation={setConvId}
          status={status ?? null}
          lesson={chatKey === 0 ? (search.over ?? null) : null}
          followUp={chatKey === 0 && !!search.terug && !!search.gesprek}
        />
      )}
    </div>
  );
}

/** First visit: what Cerita Thuis is and isn't, what happens with messages, and the answer style. */
function Intro({
  style: initial,
  onAccept,
}: {
  style: ThuisStyle;
  onAccept: (s: ThuisStyle) => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false);
  const [style, setStyle] = useState<ThuisStyle>(initial);
  return (
    <div className="space-y-4 pt-2">
      <div className="text-center">
        <p className="text-5xl">💗</p>
        <h1 className="mt-1 font-display text-2xl">{THUIS_NAME}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Een plek om even stil te staan bij wat er speelt. Niet perfect opvoeden, wel blijven
          begrijpen.
        </p>
      </div>
      <div className="space-y-3 rounded-3xl bg-card p-5 text-sm shadow-soft">
        <p className="font-semibold">Zo denkt {THUIS_NAME} met je mee</p>
        <p>
          👂 Eerst luisteren en doorvragen, dan samen kijken naar jouw kant en die van je kind, en
          daarna één kleine stap.
        </p>
        <p>
          🔎 <b>Geen conclusies over je kind.</b> {THUIS_NAME} weet niet wat je kind voelt en
          onderzoekt alleen mogelijkheden met je. Geen diagnoses.
        </p>
        <p>
          🤖 <b>Een AI</b>, geen mens, psycholoog of hulpverlener. Het kan zich vergissen.
        </p>
        <p>
          🔒 <b>Je gesprekken zijn alleen van jou.</b> Ook de makers van de app lezen ze niet. Je
          kunt ze altijd verwijderen; na 90 dagen zonder activiteit verdwijnen ze vanzelf.
        </p>
        <p>
          🌍 Om te antwoorden gaan je berichten naar Anthropic, het bedrijf achter de AI Claude.
          Alleen de leeftijdsgroep van je kind gaat mee, nooit een naam. Anthropic traint er niet
          mee en verwijdert ze standaard binnen 30 dagen. Noem liever geen namen of adressen.
        </p>
        <p>
          🆘 Bij direct gevaar bel je 112. Bij zorgen over veiligheid thuis: Veilig Thuis
          (0800-2000).
        </p>
      </div>
      <div className="space-y-2 rounded-3xl bg-card p-4 shadow-soft">
        <p className="text-sm font-semibold">Hoe wil je dat {THUIS_NAME} antwoordt?</p>
        <div className="grid grid-cols-2 gap-2">
          {THUIS_STYLES.map((s) => (
            <button
              key={s.id}
              onClick={() => setStyle(s.id)}
              aria-pressed={style === s.id}
              className={`rounded-2xl p-3 text-left text-sm font-semibold ${style === s.id ? "bg-primary text-primary-foreground" : "bg-muted"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Je kunt dit later veranderen bij Gesprekken.
        </p>
      </div>
      <Button
        className="w-full rounded-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await onAccept(style);
          setBusy(false);
        }}
      >
        Ik snap het, laten we beginnen
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Meer lees je in de{" "}
        <Link to="/privacy" className="underline">
          privacyverklaring
        </Link>
        .
      </p>
    </div>
  );
}

function ConversationList({
  uid,
  current,
  style,
  onStyle,
  onOpen,
  onDeleted,
}: {
  uid: string;
  current: string | null;
  style: ThuisStyle;
  onStyle: (s: ThuisStyle) => void;
  onOpen: (id: string) => void;
  onDeleted: (id: string | null) => void;
}) {
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState<string | null>(null);
  const { data: convs, isLoading } = useQuery({
    queryKey: ["thuis-convs", uid],
    queryFn: async () =>
      ((
        await looseDb
          .from("thuis_conversations")
          .select("id, title, updated_at")
          .order("updated_at", { ascending: false })
      ).data ?? []) as { id: string; title: string; updated_at: string }[],
  });
  async function remove(id: string | "alles") {
    const q = looseDb.from("thuis_conversations").delete();
    const { data, error } = await (id === "alles" ? q.eq("user_id", uid) : q.eq("id", id)).select(
      "id",
    );
    setConfirm(null);
    if (error || !data?.length) {
      toast.error("Verwijderen lukte niet.");
      return;
    }
    toast.success(id === "alles" ? "Al je gesprekken zijn verwijderd." : "Gesprek verwijderd.");
    onDeleted(id === "alles" ? null : id);
    void qc.invalidateQueries({ queryKey: ["thuis-convs", uid] });
    qc.removeQueries({ queryKey: ["thuis-msgs"] });
  }

  return (
    <div className="space-y-2">
      <section className="space-y-2 rounded-3xl bg-card p-4 shadow-soft">
        <p className="text-sm font-semibold">Hoe antwoordt {THUIS_NAME}?</p>
        <div className="grid grid-cols-2 gap-2">
          {THUIS_STYLES.map((s) => (
            <button
              key={s.id}
              onClick={() => onStyle(s.id)}
              aria-pressed={style === s.id}
              className={`rounded-2xl p-2.5 text-sm font-semibold ${style === s.id ? "bg-primary text-primary-foreground" : "bg-muted"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>
      <h2 className="pt-2 text-lg">Mijn gesprekken</h2>
      {isLoading && <p className="text-sm text-muted-foreground">Laden…</p>}
      {!isLoading && !convs?.length && (
        <p className="rounded-3xl bg-card p-5 text-center text-sm text-muted-foreground shadow-soft">
          Je hebt nog geen gesprekken.
        </p>
      )}
      {convs?.map((c) => (
        <div
          key={c.id}
          className={`rounded-3xl bg-card p-3 shadow-soft ${c.id === current ? "ring-2 ring-primary/60" : ""}`}
        >
          {confirm === c.id ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="flex-1">Dit gesprek verwijderen? Dit kan niet terug.</span>
              <Button
                size="sm"
                variant="destructive"
                className="rounded-full"
                onClick={() => void remove(c.id)}
              >
                Verwijderen
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                onClick={() => setConfirm(null)}
              >
                Nee
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button onClick={() => onOpen(c.id)} className="min-w-0 flex-1 text-left">
                <p className="truncate font-semibold">{c.title}</p>
                <p className="text-xs text-muted-foreground">{listStamp(c.updated_at)}</p>
              </button>
              <button
                aria-label="Verwijderen"
                title="Verwijderen"
                onClick={() => setConfirm(c.id)}
                className="p-1.5 text-muted-foreground"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          )}
        </div>
      ))}
      {!!convs?.length &&
        (confirm === "alles" ? (
          <div className="flex flex-wrap items-center gap-2 rounded-3xl bg-card p-3 text-sm shadow-soft">
            <span className="flex-1">Al je gesprekken met {THUIS_NAME} verwijderen?</span>
            <Button
              size="sm"
              variant="destructive"
              className="rounded-full"
              onClick={() => void remove("alles")}
            >
              Alles verwijderen
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={() => setConfirm(null)}
            >
              Nee
            </Button>
          </div>
        ) : (
          <button
            onClick={() => setConfirm("alles")}
            className="w-full pt-2 text-center text-xs text-muted-foreground underline"
          >
            Alle gesprekken verwijderen
          </button>
        ))}
    </div>
  );
}

function Chat({
  uid,
  convId,
  onConversation,
  status,
  lesson,
  followUp,
}: {
  uid: string;
  convId: string | null;
  onConversation: (id: string) => void;
  status: Status | null;
  lesson: string | null;
  followUp: boolean;
}) {
  const qc = useQueryClient();
  const [text, setText] = useState(
    lesson ? `Ik las de les ‘${lesson}’. Bij ons speelt…` : followUp ? "Het gaat nu " : "",
  );
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [stream, setStream] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ message: string; error: string; retry: boolean } | null>(
    null,
  );
  const [safety, setSafety] = useState<"none" | "zorg" | "acuut">("none");
  const [starter, setStarter] = useState<ThuisStarterId | null>(null);
  const convRef = useRef(convId);
  const firstFollowUp = useRef(followUp);

  const { data: msgs = [], isLoading } = useQuery({
    queryKey: ["thuis-msgs", convId],
    enabled: !!convId,
    staleTime: Infinity,
    queryFn: async () =>
      ((
        await looseDb
          .from("thuis_messages")
          .select("id, role, content, safety, created_at")
          .eq("conversation_id", convId!)
          .order("created_at")
      ).data ?? []) as Msg[],
  });

  useEffect(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [msgs.length, pending, stream, failed]);

  async function send(
    message: string,
    opts: { retry?: boolean; starter?: ThuisStarterId | null } = {},
  ) {
    const clean = message.trim();
    if (!clean || busy) return;
    setBusy(true);
    setFailed(null);
    setPending(opts.retry ? null : clean);
    setStream("");
    setText("");
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/thuis", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session?.access_token ?? ""}`,
        },
        body: JSON.stringify({
          conversationId: convRef.current,
          message: clean,
          starter: opts.starter ?? starter,
          lesson,
          followUp: firstFollowUp.current,
          retry: !!opts.retry,
        }),
      });
      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
        if (err.code === "consent") void qc.invalidateQueries({ queryKey: ["thuis-prefs", uid] });
        if (err.code === "duplicate") return;
        if (err.code === "limit") void qc.invalidateQueries({ queryKey: ["thuis-status", uid] });
        setFailed({
          message: clean,
          error: err.error ?? "Er ging iets mis. Probeer het nog eens.",
          retry: false,
        });
        if (!opts.retry) setText(clean);
        return;
      }
      firstFollowUp.current = false;
      const id = res.headers.get("X-Thuis-Conversation");
      if (id && !convRef.current) {
        convRef.current = id;
        qc.setQueryData(["thuis-msgs", id], []);
        onConversation(id);
      }
      setSafety((res.headers.get("X-Thuis-Safety") as "none" | "zorg" | "acuut" | null) ?? "none");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setStream(acc);
      }
      if (acc.includes("[[fout]]") || !acc.trim())
        setFailed({
          message: clean,
          error: `${THUIS_NAME} kon even niet antwoorden.`,
          retry: true,
        });
      await qc.invalidateQueries({ queryKey: ["thuis-msgs", convRef.current], refetchType: "all" });
    } catch {
      setFailed({ message: clean, error: "De verbinding viel weg.", retry: !!convRef.current });
    } finally {
      setPending(null);
      setStream(null);
      setBusy(false);
      void qc.invalidateQueries({ queryKey: ["thuis-status", uid] });
      void qc.invalidateQueries({ queryKey: ["thuis-convs", uid] });
      void qc.invalidateQueries({ queryKey: ["thuis-follow", uid] });
    }
  }

  const last = [...msgs].reverse().find((m) => m.role === "assistant");
  const lastParsed =
    last && !busy && msgs.at(-1)?.role === "assistant" ? parseThuisReply(last.content) : null;
  const anySafety = safety !== "none" || msgs.slice(-4).some((m) => m.safety);
  const remaining = status ? Math.max(0, status.daily_limit - status.used_today) : null;
  const stage = limitStage(remaining);
  const empty = !convId && !convRef.current && !pending && stream === null;

  return (
    <div className="flex flex-col gap-3">
      {empty && (
        <div className="space-y-3">
          <div className="rounded-3xl bg-card p-4 shadow-soft">
            <p className="font-semibold">
              {lesson ? "Hoe speelt dit bij jullie?" : "Waar loop je tegenaan?"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Vertel het in je eigen woorden. Je hoeft het niet mooi te formuleren.
            </p>
          </div>
          {!lesson && !followUp && (
            <div className="grid grid-cols-2 gap-2">
              {THUIS_STARTERS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setStarter(s.id);
                    void send(s.starter, { starter: s.id });
                  }}
                  className="flex items-center gap-2 rounded-2xl bg-card p-3 text-left text-xs font-semibold shadow-soft active:scale-95"
                >
                  <span className="text-xl">{s.emoji}</span>
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {convId && isLoading && <p className="text-sm text-muted-foreground">Gesprek laden…</p>}
      {followUp && convId && !isLoading && msgs.length > 0 && !pending && (
        <p className="rounded-2xl bg-secondary p-3 text-sm text-secondary-foreground">
          💗 Een paar dagen geleden spraken jullie hierover. Hoe gaat het nu?
        </p>
      )}

      {msgs.map((m) => (
        <Fragment key={m.id}>
          <Bubble
            role={m.role}
            text={m.role === "assistant" ? parseThuisReply(m.content).text : m.content}
          />
        </Fragment>
      ))}
      {pending && <Bubble role="user" text={pending} />}
      {stream !== null &&
        (visibleWhileStreaming(stream).trim() ? (
          <Bubble role="assistant" text={visibleWhileStreaming(stream).replace("[[fout]]", "")} />
        ) : (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {THUIS_NAME} denkt na…
          </p>
        ))}

      {anySafety && !busy && <SafetyCard acute={safety === "acuut"} />}

      {lastParsed && !failed && (
        <>
          {lastParsed.links.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {lastParsed.links.map((k) => (
                <Link
                  key={k}
                  to={THUIS_LINKS[k].to}
                  className="rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground"
                >
                  {THUIS_LINKS[k].emoji} {THUIS_LINKS[k].label} →
                </Link>
              ))}
            </div>
          )}
          {lastParsed.choices.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {lastParsed.choices.map((c) => (
                <button
                  key={c}
                  onClick={() => void send(c)}
                  className="rounded-full border-2 border-primary bg-card px-3 py-1.5 text-sm font-semibold active:scale-95"
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {failed && (
        <div className="rounded-2xl bg-destructive/10 p-3 text-sm">
          <p>{failed.error}</p>
          <Button
            size="sm"
            variant="outline"
            className="mt-2 rounded-full"
            onClick={() => void send(failed.message, { retry: failed.retry })}
          >
            Probeer opnieuw
          </Button>
        </div>
      )}

      <form
        className="sticky bottom-[calc(6.5rem+env(safe-area-inset-bottom,0px))] z-10 rounded-3xl bg-card p-2 shadow-soft"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        {stage === "op" && !busy && (
          <p className="mb-2 rounded-2xl bg-secondary p-3 text-xs text-secondary-foreground">
            Je berichten voor vandaag zijn op 🌙 Om 00:00 kun je weer verder. In de{" "}
            <Link to="/handleidingen" className="font-semibold underline">
              bibliotheek
            </Link>{" "}
            vind je ondertussen korte lessen.
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={1}
            value={text}
            maxLength={THUIS_MAX_MESSAGE}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(text);
              }
            }}
            placeholder="Vertel wat er speelt…"
            aria-label={`Bericht aan ${THUIS_NAME}`}
            className="max-h-32 min-h-10 min-w-0 flex-1 resize-none rounded-2xl border border-input bg-background px-3 py-2 text-sm [field-sizing:content]"
          />
          <Button
            type="submit"
            size="icon"
            disabled={busy || !text.trim() || stage === "op"}
            aria-label="Versturen"
            className="shrink-0 rounded-full"
          >
            <Send className="size-4" />
          </Button>
        </div>
        {remaining !== null && remaining <= 10 && stage !== "op" && (
          <p className="px-2 pt-1 text-[11px] text-muted-foreground">
            Nog {remaining} {remaining === 1 ? "bericht" : "berichten"} vandaag
          </p>
        )}
      </form>
    </div>
  );
}

function Bubble({ role, text }: { role: "user" | "assistant"; text: string }) {
  const mine = role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"} animate-in fade-in`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm shadow-soft ${mine ? "bg-accent" : "bg-card"}`}
      >
        {text
          .split(/(\*\*[^*]+\*\*)/g)
          .map((part, i) =>
            part.startsWith("**") && part.endsWith("**") ? (
              <strong key={i}>{part.slice(2, -2)}</strong>
            ) : (
              <Fragment key={i}>{part}</Fragment>
            ),
          )}
      </div>
    </div>
  );
}

/** Help for parents, shown when the safety layer (or the AI itself) noticed something serious. */
function SafetyCard({ acute }: { acute: boolean }) {
  return (
    <div className="space-y-2 rounded-3xl border-2 border-primary bg-card p-4 text-sm shadow-soft">
      <p className="font-semibold">Je staat er niet alleen voor 💗</p>
      {acute && (
        <p className="rounded-2xl bg-destructive/10 p-3 font-semibold">
          Is iemand nu in gevaar? Bel{" "}
          <a href="tel:112" className="underline">
            112
          </a>
          .
        </p>
      )}
      <div className="rounded-2xl bg-secondary p-3 text-secondary-foreground">
        <p className="font-semibold">Nu eerst</p>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5">
          <li>Is je kind veilig? Ga dan even naar een andere ruimte.</li>
          <li>Adem een paar keer rustig in en uit.</li>
          <li>Bel iemand die je vertrouwt of die het even kan overnemen.</li>
        </ol>
      </div>
      {[
        ...PARENT_HELP.filter((h) => h.phone),
        {
          name: "Veilig Thuis",
          what: "advies of melden bij zorgen over geweld of misbruik",
          phone: "0800-2000",
        },
      ]
        .filter((h, i, all) => all.findIndex((x) => x.name === h.name) === i)
        .map((h) => (
          <div key={h.name} className="flex items-center gap-3 rounded-2xl bg-muted p-3">
            <span className="min-w-0 flex-1">
              <b>{h.name}</b>
              <span className="block text-xs text-muted-foreground">{h.what}</span>
            </span>
            <a
              href={telHref(h.phone!)}
              className="flex shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
            >
              <Phone className="size-3.5" /> {h.phone}
            </a>
          </div>
        ))}
      <p className="text-xs text-muted-foreground">
        Je kunt ook altijd je huisarts of het CJG bellen.
      </p>
    </div>
  );
}
