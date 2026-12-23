import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, Phone, Shuffle } from "lucide-react";
import { looseDb } from "@/lib/loose-db";
import { followUpCandidate } from "@/lib/cerita-thuis";
import { LESSON_PREFIX, nextLesson } from "@/lib/parent-lessons";
import { PlusCard } from "@/components/PlusCard";
import { supabase } from "@/integrations/supabase/client";
import { Riti } from "@/components/Riti";
import { ThemeDayCard } from "@/components/ThemeDayCard";
import { TesterCard } from "@/components/TesterCard";
import { celebrate } from "@/lib/celebrate";
import { MOODS, dutchHour, greeting, moodById, type MoodId } from "@/lib/home";
import {
  nextQuestion,
  PARENT_HELP,
  PARENT_MOOD_REPLY,
  parentDay,
  telHref,
  todayProgress,
  weekDots,
} from "@/lib/parent";
import { GUIDES, needsCheckIn, nextGuideFor } from "@/lib/guides";
import { ASK_TIPS, bandInfo, bandsLabel, childQuestions, childTips } from "@/lib/child-age";
import { ChildAgePicker, useChildAges } from "@/components/ChildAgePicker";

type CheckKind = "zelf" | "kind";

/**
 * Home screen for parents and carers (and the parents' corner for young parents): today's progress,
 * one card with an assignment for yourself and a tip for your child, a question to ask your child,
 * your mood, the next guide, quick links and help numbers you can call with one tap.
 */
export function ParentHome({
  uid,
  day,
  name,
  corner = false,
}: {
  uid: string;
  day: string;
  name: string;
  corner?: boolean;
}) {
  const qc = useQueryClient();
  const hi = greeting(dutchHour());
  const today = parentDay(day);
  const { data: ages } = useChildAges(uid);
  const bands = ages?.bands ?? [];
  const tips = childTips(day, bands);
  const questions = childQuestions(bands);
  const [editAges, setEditAges] = useState(false);
  const weekAgo = new Date(new Date(day).getTime() - 6 * 86_400_000).toISOString().slice(0, 10);

  const { data: guideRows = [] } = useQuery({
    queryKey: ["guide-progress", uid],
    queryFn: async () =>
      (
        await supabase
          .from("guide_progress")
          .select("guide, step, plan, completed_at, reflection")
          .eq("user_id", uid)
      ).data ?? [],
  });
  const checkIn = GUIDES.find((g) => {
    const r = guideRows.find((x) => x.guide === g.slug);
    return r ? needsCheckIn(r, Date.now()) : false;
  });
  const next = nextGuideFor(guideRows);

  const { data } = useQuery({
    queryKey: ["parent-home", uid, day],
    queryFn: async () => {
      const [checks, mood] = await Promise.all([
        supabase.from("parent_checks").select("day, kind").eq("user_id", uid).gte("day", weekAgo),
        supabase.from("mood_entries").select("mood").eq("user_id", uid).eq("day", day).maybeSingle(),
      ]);
      return { checks: checks.data ?? [], mood: (mood.data?.mood as MoodId | undefined) ?? null };
    },
  });
  const done = (kind: CheckKind) => !!data?.checks.some((c) => c.day === day && c.kind === kind);
  const refresh = () => qc.invalidateQueries({ queryKey: ["parent-home", uid, day] });
  const progress = todayProgress({
    self: done("zelf"),
    child: done("kind"),
    mood: corner ? undefined : !!data?.mood,
  });
  const week = weekDots(day, (data?.checks ?? []).map((c) => c.day));
  const weekCount = week.filter((d) => d.done).length;

  // Celebrate once when everything for today is done.
  const wasComplete = useRef<boolean | null>(null);
  const complete = !!data && progress.done === progress.total;
  useEffect(() => {
    if (!data) return;
    if (wasComplete.current === false && complete) celebrate("groot", { set: "hartjes" });
    wasComplete.current = complete;
  }, [complete, data]);

  const [tab, setTab] = useState<CheckKind>("zelf");
  async function toggle(kind: CheckKind) {
    const wasDone = done(kind);
    const { error } = wasDone
      ? await supabase.from("parent_checks").delete().eq("user_id", uid).eq("day", day).eq("kind", kind)
      : await supabase.from("parent_checks").insert({ user_id: uid, day, kind });
    if (error) {
      toast.error("Opslaan lukte niet. Heb je update-49 al in Supabase gedraaid?");
      return;
    }
    if (!wasDone) {
      celebrate("klein", { set: "hartjes" });
      // Done with this one: show the other one if that is still open.
      const other: CheckKind = kind === "zelf" ? "kind" : "zelf";
      if (!done(other)) setTimeout(() => setTab(other), 500);
    }
    void refresh();
  }
  async function setMood(id: MoodId) {
    const { error } = await supabase.from("mood_entries").upsert({ user_id: uid, day, mood: id });
    if (error) {
      toast.error("Opslaan lukte niet.");
      return;
    }
    void refresh();
  }
  const mood = moodById(data?.mood ?? null);
  const reply = mood ? PARENT_MOOD_REPLY[mood.id] : null;

  const [question, setQuestion] = useState(() => Math.abs(Date.parse(day) / 86_400_000) | 0);
  const q = questions[question % questions.length]!;

  const [helpOpen, setHelpOpen] = useState(false);
  const chipCls =
    "shrink-0 rounded-full bg-card px-3.5 py-2 text-sm font-semibold shadow-soft transition-transform active:scale-95";
  const guideLink: string = checkIn ? "/handleidingen" : next ? `/handleidingen/${next.guide.slug}` : "/handleidingen";
  const doneLessons = new Set(
    guideRows
      .filter((r) => r.guide.startsWith(LESSON_PREFIX) && r.completed_at)
      .map((r) => r.guide.slice(LESSON_PREFIX.length)),
  );
  const lessonNext = nextLesson(doneLessons);

  // OuderBuddy: come back to a conversation from a few days ago, once.
  const { data: follow } = useQuery({
    queryKey: ["thuis-follow", uid],
    queryFn: async () => {
      const { data, error } = await looseDb
        .from("thuis_conversations")
        .select("id, title, updated_at, followed_up_at")
        .order("updated_at", { ascending: false })
        .limit(5);
      if (error) return null;
      return followUpCandidate((data ?? []) as { id: string; title: string; updated_at: string; followed_up_at: string | null }[], Date.now());
    },
  });
  async function skipFollow(id: string) {
    await looseDb.from("thuis_conversations").update({ followed_up_at: new Date().toISOString() }).eq("id", id);
    void qc.invalidateQueries({ queryKey: ["thuis-follow", uid] });
  }

  return (
    <div className="space-y-4 pt-2">
      {/* Greeting and how you are today */}
      <section className="space-y-3 rounded-3xl bg-ink p-5 text-ink-foreground shadow-soft">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
            {corner ? "Jouw ouderhoek" : "CeritaProject voor ouders"}
          </p>
          <h1 className="text-2xl leading-tight">
            {corner ? "Voor jou als ouder 💛" : `${hi.text}${name ? `, ${name}` : ""} ${hi.emoji}`}
          </h1>
        </div>
        {!corner && (
          <div id="gevoel" className="scroll-mt-20">
            <p className="text-sm font-semibold">Hoe gaat het vandaag met jou?</p>
            <div className="mt-2 grid grid-cols-5 gap-1">
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => void setMood(m.id)}
                  aria-pressed={data?.mood === m.id}
                  aria-label={m.label}
                  className={`flex flex-col items-center rounded-2xl py-1.5 transition-transform active:scale-90 ${data?.mood === m.id ? "scale-105 bg-secondary text-secondary-foreground" : "hover:bg-ink-foreground/10"}`}
                >
                  <span className="text-2xl">{m.emoji}</span>
                  <span className="mt-0.5 text-[10px] font-semibold">{m.label}</span>
                </button>
              ))}
            </div>
            {reply && (
              <div key={mood?.id} className="mt-2 animate-in fade-in rounded-2xl bg-ink-foreground/10 p-3 text-sm">
                <p>{reply.text}</p>
                <Link to={reply.to} className="mt-1 inline-block text-xs font-semibold underline">
                  {reply.link} →
                </Link>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Ask once for the age of the child(ren), so tips fit */}
      {ages?.installed && (!ages.set || editAges) && (
        <section className="space-y-3 rounded-3xl border-2 border-primary bg-card p-5 shadow-soft">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              {editAges ? "Leeftijd aanpassen" : "Eén vraag aan jou"}
            </p>
            <h2 className="text-lg leading-snug">Hoe oud is je kind?</h2>
            <p className="text-sm text-muted-foreground">Dan passen je tips, lessen en vragen bij de leeftijd van je kind.</p>
          </div>
          <ChildAgePicker uid={uid} initial={bands} first={!ages.set} onDone={() => setEditAges(false)} />
          {editAges && (
            <button onClick={() => setEditAges(false)} className="w-full text-center text-xs text-muted-foreground underline">
              Annuleren
            </button>
          )}
        </section>
      )}

      {/* One small step a day: the heart of the home screen */}
      <section
        id="vandaag"
        className={`scroll-mt-20 rounded-3xl p-5 shadow-soft transition-colors duration-300 ${done("kind") ? "bg-accent" : "bg-card"}`}
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-primary">Jouw kleine stap van vandaag</p>
        <div className="mt-1 space-y-3">
          {tips.map((t) => (
            <div key={t.band ?? "alle"}>
              {t.band && tips.length > 1 && (
                <p className="text-xs font-semibold text-muted-foreground">
                  {bandInfo(t.band).emoji} {bandInfo(t.band).label}
                </p>
              )}
              <p className="text-lg leading-snug">{t.text}</p>
            </div>
          ))}
        </div>
        <button
          onClick={() => void toggle("kind")}
          aria-pressed={done("kind")}
          className={`mt-4 w-full rounded-full px-4 py-2.5 text-sm font-semibold transition-transform active:scale-95 ${done("kind") ? "bg-secondary text-secondary-foreground" : "bg-primary text-primary-foreground"}`}
        >
          {done("kind") ? "✓ Gedaan. Wat goed van je" : "Ik heb het gedaan"}
        </button>
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex gap-1" aria-label={`${weekCount} dagen deze week`}>
            {week.map((d) => (
              <span
                key={d.day}
                title={d.label}
                className={`grid size-6 place-items-center rounded-full text-[10px] ${d.done ? "bg-secondary" : d.today ? "ring-2 ring-secondary" : d.future ? "opacity-30" : "bg-muted"}`}
              >
                {d.done ? "💛" : d.label.slice(0, 1)}
              </span>
            ))}
          </div>
          {ages?.installed && ages.set && !editAges && (
            <button onClick={() => setEditAges(true)} className="text-[11px] font-semibold text-primary underline">
              {bands.length ? `${bandsLabel(bands)} ✏️` : "Leeftijd kiezen"}
            </button>
          )}
        </div>
      </section>

      {/* OuderBuddy: think out loud, or come back to an earlier conversation */}
      {follow ? (
        <section className="space-y-2 rounded-3xl border-2 border-primary bg-card p-4 shadow-soft">
          <p className="text-[11px] font-bold uppercase tracking-wider text-primary">💗 OuderBuddy</p>
          <p className="font-semibold leading-snug">
            Een paar dagen geleden dacht je na over “{follow.title}”. Hoe gaat het nu?
          </p>
          <div className="flex gap-2">
            <Link
              to="/thuis"
              search={{ gesprek: follow.id, terug: true }}
              className="flex-1 rounded-full bg-primary px-4 py-2 text-center text-sm font-semibold text-primary-foreground"
            >
              Vertel hoe het ging
            </Link>
            <button onClick={() => void skipFollow(follow.id)} className="rounded-full bg-muted px-4 py-2 text-sm font-semibold">
              Niet nu
            </button>
          </div>
        </section>
      ) : (
        <Link to="/thuis" className="flex items-center gap-3 rounded-3xl bg-card p-4 shadow-soft transition active:scale-[0.99]">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-secondary text-2xl">💗</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Waar loop je tegenaan?</span>
            <span className="block text-xs text-muted-foreground">
              Denk even hardop met OuderBuddy. Het luistert, vraagt door en zoekt met je naar een kleine stap.
            </span>
          </span>
          <span className="text-primary">→</span>
        </Link>
      )}

      {/* A question to ask your child */}
      <section id="vraag" className="scroll-mt-20 space-y-3 rounded-3xl bg-secondary p-5 text-secondary-foreground shadow-soft">
        <p className="text-[11px] font-bold uppercase tracking-wider">
          {q.together ? "🧸 Samen doen" : "💬 Vraag het je kind eens"}
          {q.band && bands.length > 1 ? ` · ${bandInfo(q.band).label}` : ""}
        </p>
        <p key={question} className="animate-in fade-in text-lg font-semibold leading-snug">
          {q.together ? q.text : `“${q.text}”`}
        </p>
        {!q.together && q.deeper && (
          <p className="rounded-2xl bg-card/60 px-3 py-2 text-sm text-foreground">
            <span className="font-semibold">Gaat het gesprek vanzelf?</span> Vraag dan: “{q.deeper}”
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs opacity-80">
            {q.together ? "Een paar minuten samen spelen is al genoeg." : `💡 ${ASK_TIPS[question % ASK_TIPS.length]}`}
          </p>
          <button
            onClick={() => setQuestion((i) => nextQuestion(i % questions.length, Math.random, questions.length))}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-foreground active:scale-95"
          >
            <Shuffle className="size-3.5" /> {q.together ? "Iets anders" : "Andere vraag"}
          </button>
        </div>
      </section>

      {/* Something for yourself, small */}
      <section className={`rounded-3xl p-4 shadow-soft ${done("zelf") ? "bg-accent" : "bg-card"}`}>
        <div className="flex items-start gap-3">
          <span className="text-2xl">{done("zelf") ? "✅" : "🌿"}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">Voor jezelf</p>
            <p className="leading-snug">{today.self}</p>
          </div>
        </div>
        <button
          onClick={() => void toggle("zelf")}
          aria-pressed={done("zelf")}
          className="mt-3 w-full rounded-full bg-muted px-4 py-2 text-sm font-semibold active:scale-95"
        >
          {done("zelf") ? "✓ Gedaan" : "Gedaan"}
        </button>
      </section>

      {/* The library: a check-in first, then the next lesson */}
      {checkIn ? (
        <Link to={guideLink} className="block space-y-1 rounded-3xl border-2 border-primary bg-card p-4 shadow-soft">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-primary">💬 Hoe ging het met je plan?</span>
          <span className="block font-semibold leading-snug">{checkIn.title}</span>
          <span className="block text-xs text-muted-foreground">Vertel het in één tik en krijg advies dat erbij past.</span>
        </Link>
      ) : lessonNext ? (
        <Link
          to="/handleidingen/les/$id"
          params={{ id: lessonNext.lesson.id }}
          className="flex items-center gap-3 rounded-3xl bg-card p-4 shadow-soft transition active:scale-[0.99]"
        >
          <span className="text-3xl">{lessonNext.lesson.emoji}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-primary">
              📚 {lessonNext.track.title}
            </span>
            <span className="block font-semibold leading-snug">{lessonNext.lesson.title}</span>
            <span className="block text-xs text-muted-foreground">±{lessonNext.lesson.minutes} min · korte les</span>
          </span>
          <span className="text-primary">→</span>
        </Link>
      ) : (
        <Link to="/handleidingen" className="block rounded-3xl bg-card p-4 font-semibold shadow-soft">
          📚 Naar de bibliotheek →
        </Link>
      )}

      <ThemeDayCard day={day} audience="ouders" />
      <TesterCard uid={uid} />

      {/* Everything else, small */}
      <section className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Ook voor jou</h2>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <Link to="/forum" className={chipCls}>💬 Ouderforum</Link>
          <Link to="/handleidingen" className={chipCls}>📚 Bibliotheek</Link>
          <Link to="/rust" className={chipCls}>🫧 Rust</Link>
          {!corner && <Link to="/stemming" className={chipCls}>📅 Stemming en observaties</Link>}
          {!corner && <Link to="/dagboek" className={chipCls}>📔 Dagboek</Link>}
          {!corner && <Link to="/dankbaar" className={chipCls}>🫙 Dankbaar potje</Link>}
          {!corner && <Link to="/diertje" className={chipCls}>🐾 Diertje</Link>}
          {!corner && <Link to="/brieven" className={chipCls}>💌 Brief aan jezelf</Link>}
          {guideLink !== "/handleidingen" && next?.status === "verder" && (
            <Link to={guideLink} className={chipCls}>
              {next.guide.emoji} Verder ({next.pct}%)
            </Link>
          )}
        </div>
      </section>

      {!corner && <PlusCard uid={uid} />}

      {/* Help, folded in */}
      <details
        id="hulp"
        open={helpOpen}
        onToggle={(e) => setHelpOpen(e.currentTarget.open)}
        className="group scroll-mt-20 rounded-3xl bg-card p-4 shadow-soft"
      >
        <summary className="flex cursor-pointer list-none items-center gap-3">
          <span className="text-2xl">📞</span>
          <span className="flex-1">
            <span className="block font-semibold">Hulp voor jou als ouder</span>
            <span className="block text-xs text-muted-foreground">Bel met één tik. Bij direct gevaar: 112.</span>
          </span>
          <ChevronDown className="size-5 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3 space-y-2">
          {PARENT_HELP.map((h) => (
            <div key={h.name} className="flex items-center gap-3 rounded-2xl bg-muted p-3">
              <span className="min-w-0 flex-1 text-sm">
                <b>{h.name}</b>
                <span className="block text-xs text-muted-foreground">{h.what}</span>
              </span>
              {h.phone && (
                <a
                  href={telHref(h.phone)}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                >
                  <Phone className="size-3.5" /> {h.phone}
                </a>
              )}
            </div>
          ))}
        </div>
      </details>

      <details className="group rounded-3xl bg-card p-4 shadow-soft">
        <summary className="flex cursor-pointer list-none items-center gap-3">
          <span className="text-2xl">🔒</span>
          <span className="flex-1">
            <span className="block font-semibold">Jouw gegevens</span>
            <span className="block text-xs text-muted-foreground">Wat we bewaren en wie wat ziet.</span>
          </span>
          <ChevronDown className="size-5 transition-transform group-open:rotate-180" />
        </summary>
        <ul className="mt-3 space-y-2 text-sm">
          {PARENT_PRIVACY.map((line) => (
            <li key={line} className="rounded-2xl bg-muted p-3">{line}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          Alles staat in de <Link to="/privacy" className="font-semibold text-primary underline">privacyverklaring</Link>. Je kunt je account en
          gegevens altijd zelf <Link to="/account-verwijderen" className="font-semibold text-primary underline">verwijderen</Link>.
        </p>
      </details>
    </div>
  );
}

// Plain facts for parents who ask whether their data is safe (see the privacy statement).
const PARENT_PRIVACY = [
  "Je dagboek, je diertje, je antwoorden in de lessen en handleidingen, je stemmingen en je observaties zijn alleen voor jou. Ook de makers van de app lezen ze niet.",
  "Je gesprekken met OuderBuddy zijn alleen voor jou. Om te antwoorden gaan ze naar Anthropic (de AI Claude), met alleen de leeftijdsgroep van je kind.",
  "Van je kind vragen we nooit een naam of geboortedatum, alleen de leeftijdsgroep, zodat tips en vragen passen.",
  "Je ziet geen gegevens van jongeren, ook niet van je eigen kind. Zo blijft hun plek veilig.",
  "Beheerders zien alleen totalen, zoals hoeveel ouders een handleiding deden. Nooit wie wat deed.",
];
