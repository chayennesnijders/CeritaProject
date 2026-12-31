import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { celebrate } from "@/lib/celebrate";
import {
  PACES,
  WELCOME_SLIDES,
  showFirstSteps,
  stepsFor,
  type Pace,
  type StepId,
} from "@/lib/first-steps";

const KEY = {
  hidden: "cerita-first-steps-hidden",
  intro: "cerita-first-steps-intro",
  pace: "cerita-first-steps-pace",
  party: "cerita-first-steps-party",
};
const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* not remembered on this device */
  }
};

const has = async (q: PromiseLike<{ count: number | null }>) => ((await q).count ?? 0) > 0;
const one = { count: "exact" as const, head: true };

/**
 * Home, for young members: a short welcome, a choice of what suits them and four small optional
 * first steps. Reads only the member's own rows. Nobody has to chat.
 */
export function FirstSteps() {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const p = me?.profile;
  const young = !!p?.birthdate && !p?.is_parent && !me?.isCoach;
  const preview = !!me?.isAdmin;
  const [hidden, setHidden] = useState(true);
  const [introSeen, setIntroSeen] = useState(true);
  const [pace, setPace] = useState<Pace | null>(null);
  const [slide, setSlide] = useState(0);
  const [justChose, setJustChose] = useState(false);
  useEffect(() => {
    setHidden(read(KEY.hidden) === "1");
    setIntroSeen(read(KEY.intro) === "1");
    setPace((PACES.find((x) => x.id === read(KEY.pace))?.id as Pace | undefined) ?? null);
  }, []);

  const { data: done } = useQuery({
    queryKey: ["first-steps", uid],
    enabled: !!uid && (young || preview),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const [mood, reads, support, reacted, posts, comments] = await Promise.all([
        has(supabase.from("mood_entries").select("day", one).eq("user_id", uid!)),
        has(supabase.from("article_reads").select("article_id", one).eq("user_id", uid!)),
        has(
          supabase
            .from("story_support" as never)
            .select("kind", one)
            .eq("user_id" as never, uid! as never) as unknown as PromiseLike<{
            count: number | null;
          }>,
        ),
        has(supabase.from("article_reactions").select("kind", one).eq("user_id", uid!)),
        has(supabase.from("posts").select("id", one).eq("author_id", uid!)),
        has(supabase.from("post_comments").select("id", one).eq("author_id", uid!)),
      ]);
      const out = new Set<StepId>();
      if (mood) out.add("stemming");
      if (reads) out.add("lezen");
      if (support || reacted) out.add("steun");
      if (posts || comments) out.add("groep");
      return out;
    },
  });

  const all = !!done && done.size === 4;
  useEffect(() => {
    if (all && read(KEY.party) !== "1") {
      write(KEY.party, "1");
      celebrate("groot");
    }
  }, [all]);

  if (!uid || !done || !(young || preview)) return null;
  if (!preview && !showFirstSteps({ createdAt: p?.created_at, done, hidden })) return null;
  if (preview && hidden) return null;

  const hide = () => {
    setHidden(true);
    write(KEY.hidden, "1");
  };
  const card = "relative space-y-3 rounded-3xl bg-card p-5 shadow-soft animate-in fade-in";
  const close = (
    <button
      type="button"
      onClick={hide}
      aria-label="Verbergen"
      className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-muted-foreground"
    >
      ✕
    </button>
  );
  const tag = preview && (
    <p className="pr-8 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
      Voorbeeld voor beheer · zo zien nieuwe jongeren dit
    </p>
  );

  // 1. A short welcome for members who have not done anything yet.
  if (done.size === 0 && !introSeen) {
    const s = WELCOME_SLIDES[slide]!;
    const last = slide === WELCOME_SLIDES.length - 1;
    return (
      <section className={card} aria-label="Welkom">
        {close}
        {tag}
        <div
          key={slide}
          className="space-y-2 pr-6 text-center animate-in fade-in slide-in-from-right-4"
        >
          <p className="text-5xl">{s.emoji}</p>
          <h2 className="text-xl">{s.title}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{s.text}</p>
        </div>
        <div className="flex justify-center gap-1.5" aria-hidden>
          {WELCOME_SLIDES.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${i === slide ? "w-5 bg-primary" : "w-1.5 bg-muted"}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            if (!last) return setSlide((n) => n + 1);
            setIntroSeen(true);
            write(KEY.intro, "1");
          }}
          className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground active:scale-95"
        >
          {last ? "Laten we beginnen" : "Verder"}
        </button>
      </section>
    );
  }

  // 2. What suits you? Every answer is fine.
  if (!pace) {
    return (
      <section className={card} aria-label="Wat past bij jou">
        {close}
        {tag}
        <h2 className="pr-8 text-xl">Wat past bij jou? 🌱</h2>
        <p className="text-sm text-muted-foreground">
          Niet iedereen wil meteen praten en dat is helemaal oké. Kies wat nu goed voelt.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {PACES.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => {
                setPace(x.id);
                setJustChose(true);
                write(KEY.pace, x.id);
              }}
              className="flex flex-col items-center gap-1 rounded-2xl bg-muted p-3 text-center text-sm font-semibold active:scale-95"
            >
              <span className="text-2xl">{x.emoji}</span>
              {x.label}
            </button>
          ))}
        </div>
      </section>
    );
  }

  // 3. The small steps, in the order that suits the chosen way.
  const steps = stepsFor(pace);
  const next = steps.find((s) => !done.has(s.id));
  const chosen = PACES.find((x) => x.id === pace)!;
  return (
    <section className={card} aria-label="Jouw eerste stappen">
      {close}
      {tag}
      <div className="pr-8">
        <h2 className="text-xl">Jouw eerste stappen ✨</h2>
        <p className="text-sm text-muted-foreground">
          {justChose ? chosen.reply : `${done.size} van de 4 gedaan. Alles mag, niks moet.`}
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all duration-700"
          style={{ width: `${Math.max(6, done.size * 25)}%` }}
        />
      </div>
      <ul className="space-y-2">
        {steps.map((s) => {
          const ok = done.has(s.id);
          const isNext = s.id === next?.id;
          return (
            <li
              key={s.id}
              className={`flex items-start gap-3 rounded-2xl p-3 ${isNext ? "bg-secondary text-secondary-foreground" : "bg-muted/60"} ${ok ? "opacity-70" : ""}`}
            >
              <span
                className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm ${ok ? "bg-primary text-primary-foreground" : "bg-card"}`}
              >
                {ok ? "✓" : s.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-semibold ${ok ? "line-through" : ""}`}>
                  {s.title}
                </span>
                {!ok && <span className="block text-xs opacity-80">{s.why}</span>}
                {isNext &&
                  (s.to === "/home" ? (
                    <button
                      type="button"
                      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                      className="mt-2 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    >
                      {s.cta} ↑
                    </button>
                  ) : (
                    <Link
                      to={s.to}
                      className="mt-2 inline-block rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    >
                      {s.cta} →
                    </Link>
                  ))}
              </span>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={hide}
        className="w-full text-center text-xs text-muted-foreground underline"
      >
        Ik kijk liever rustig rond. Lezen en mijn stemming bijhouden is ook meedoen.
      </button>
    </section>
  );
}
