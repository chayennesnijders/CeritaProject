import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { celebrate } from "@/lib/celebrate";
import { ReadAloud } from "@/components/ReadAloud";
import { useChildAges } from "@/components/ChildAgePicker";
import {
  LESSON_AGE_LABEL,
  lessonAgeTips,
  lessonById,
  lessonKey,
  lessonSpeech,
  trackOfLesson,
  type Lesson,
} from "@/lib/parent-lessons";

export const Route = createFileRoute("/_authenticated/handleidingen/les/$id")({
  head: () => ({ meta: [{ title: "Les voor ouders — CeritaProject" }] }),
  component: LessonPage,
});

function LessonPage() {
  const { id } = Route.useParams();
  const lesson = lessonById(id);
  const { data: me } = useMe();
  const uid = me?.user.id;
  if (!lesson)
    return (
      <div className="mt-6 rounded-3xl bg-card p-6 text-center shadow-soft">
        <p>Deze les bestaat niet (meer).</p>
        <Link
          to="/handleidingen"
          className="mt-3 inline-block font-semibold text-primary underline"
        >
          Naar de bibliotheek
        </Link>
      </div>
    );
  if (!uid) return null;
  return <LessonView key={lesson.id} lesson={lesson} uid={uid} />;
}

/** One lesson: always the same six parts, a tip per age and a private reflection. */
function LessonView({ lesson, uid }: { lesson: Lesson; uid: string }) {
  const qc = useQueryClient();
  const track = trackOfLesson(lesson.id)!;
  const index = track.lessons.findIndex((l) => l.id === lesson.id);
  const nextInTrack = track.lessons[index + 1] ?? null;
  const { data: ages } = useChildAges(uid);
  const bands = ages?.bands ?? [];
  const tips = lessonAgeTips(lesson, bands);

  const { data: saved } = useQuery({
    queryKey: ["guide-progress", uid, lessonKey(lesson.id)],
    queryFn: async () => {
      const { data } = await supabase
        .from("guide_progress")
        .select("plan, completed_at")
        .eq("user_id", uid)
        .eq("guide", lessonKey(lesson.id))
        .maybeSingle();
      return data;
    },
  });
  const [note, setNote] = useState("");
  useEffect(() => {
    if (saved?.plan) setNote(saved.plan);
  }, [saved?.plan]);
  const done = !!saved?.completed_at;

  async function save(complete: boolean) {
    const { error } = await supabase.from("guide_progress").upsert({
      user_id: uid,
      guide: lessonKey(lesson.id),
      step: 1,
      plan: note.trim().slice(0, 500),
      updated_at: new Date().toISOString(),
      ...(complete ? { completed_at: saved?.completed_at ?? new Date().toISOString() } : {}),
    });
    if (error) {
      toast.error("Opslaan lukte niet. Probeer het zo nog eens.");
      return;
    }
    if (complete && !done) celebrate("klein", { set: "hartjes" });
    toast.success(complete ? "Les gedaan 💛" : "Bewaard, alleen voor jou");
    void qc.invalidateQueries({ queryKey: ["guide-progress", uid] });
  }

  return (
    <article className="space-y-4 pb-8 pt-2">
      <Link to="/handleidingen" className="text-sm font-semibold text-primary">
        ← {track.emoji} {track.title}
      </Link>
      <header className="space-y-2 rounded-3xl bg-ink p-5 text-ink-foreground shadow-soft">
        <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
          Les {index + 1} van {track.lessons.length} · ±{lesson.minutes} min
        </p>
        <h1 className="text-2xl leading-tight">
          {lesson.emoji} {lesson.title}
        </h1>
        <div className="pt-1">
          <ReadAloud text={lessonSpeech(lesson, bands)} />
        </div>
      </header>

      <Part title="Wat speelt er?" emoji="💭">
        <p>{lesson.speelt}</p>
      </Part>

      <Part title="Wat kan erachter zitten?" emoji="🔎">
        <ul className="list-disc space-y-1 pl-5">
          {lesson.achter.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          Dit zijn mogelijkheden, geen conclusies. Jij en je kind weten het best wat er speelt.
        </p>
      </Part>

      <section className="rounded-3xl bg-secondary p-5 text-secondary-foreground shadow-soft">
        <p className="text-[11px] font-bold uppercase tracking-wider">🎬 Herkenbaar?</p>
        <p className="mt-1 text-lg leading-snug">{lesson.situatie}</p>
      </section>

      <Part title="Wat kun je proberen?" emoji="🌱">
        <ul className="space-y-2">
          {lesson.proberen.map((p) => (
            <li key={p} className="rounded-2xl bg-muted px-3 py-2">
              {p}
            </li>
          ))}
        </ul>
      </Part>

      <Part title={bands.length ? "Voor de leeftijd van je kind" : "Per leeftijd"} emoji="🧒">
        <div className="space-y-2">
          {tips.map((t) => (
            <p key={t.age} className="rounded-2xl bg-muted px-3 py-2">
              <b className="block text-xs text-primary">{LESSON_AGE_LABEL[t.age]}</b>
              {t.text}
            </p>
          ))}
        </div>
      </Part>

      <Part title="Om bij stil te staan" emoji="🪞">
        <p className="font-semibold">{lesson.reflectie}</p>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          rows={3}
          placeholder="Schrijf het hier op als je wilt. Alleen jij kunt dit lezen."
          className="mt-2 w-full rounded-2xl border bg-background p-3 text-sm"
        />
        {note.trim() !== (saved?.plan ?? "") && (
          <button
            onClick={() => void save(false)}
            className="mt-1 text-sm font-semibold text-primary"
          >
            Bewaren
          </button>
        )}
      </Part>

      <section className="rounded-3xl border-2 border-primary bg-card p-5 shadow-soft">
        <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
          🏡 Kleine opdracht voor thuis
        </p>
        <p className="mt-1 text-lg leading-snug">{lesson.opdracht}</p>
        <button
          onClick={() => void save(true)}
          className={`mt-4 w-full rounded-full px-4 py-2.5 text-sm font-semibold ${done ? "bg-secondary text-secondary-foreground" : "bg-primary text-primary-foreground"}`}
        >
          {done ? "✓ Les gedaan" : "Ik heb deze les gedaan"}
        </button>
      </section>

      <Link
        to="/thuis"
        search={{ over: lesson.title }}
        className="flex items-center gap-3 rounded-3xl bg-card p-4 shadow-soft"
      >
        <span className="text-2xl">💗</span>
        <span className="min-w-0 flex-1 text-sm">
          <b className="block">Speelt dit nu bij jullie?</b>
          <span className="text-muted-foreground">Denk erover na met Cerita Thuis.</span>
        </span>
        <span className="text-primary">→</span>
      </Link>

      {nextInTrack ? (
        <Link
          to="/handleidingen/les/$id"
          params={{ id: nextInTrack.id }}
          className="block rounded-full bg-muted px-4 py-3 text-center text-sm font-semibold"
        >
          Volgende les: {nextInTrack.title} →
        </Link>
      ) : (
        <Link
          to="/handleidingen"
          className="block rounded-full bg-muted px-4 py-3 text-center text-sm font-semibold"
        >
          Terug naar de bibliotheek
        </Link>
      )}
      <p className="px-2 text-center text-xs text-muted-foreground">
        Algemene informatie, geen vervanging van hulp. Maak je je zorgen? Praat met je huisarts of
        het CJG.
      </p>
    </article>
  );
}

function Part({
  title,
  emoji,
  children,
}: {
  title: string;
  emoji: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl bg-card p-5 text-sm leading-relaxed shadow-soft">
      <h2 className="mb-2 text-base font-semibold">
        {emoji} {title}
      </h2>
      {children}
    </section>
  );
}
