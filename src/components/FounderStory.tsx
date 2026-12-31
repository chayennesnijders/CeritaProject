import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  FOUNDER_STORY_COUNT,
  STAT_LABEL,
  guessOptions,
  milestoneProgress,
  storyAt,
  storyIndex,
  type FounderStats,
} from "@/lib/founder-story";

type Row = {
  accounts: number;
  ingelogd: number;
  jongeren: number;
  ouders: number;
  coaches: number;
  vandaag: number;
  deze_week: number;
  nieuw_week: number;
  posts_week: number;
  reacties_week: number;
  berichten_week: number;
  complimenten: number;
  spelletjes: number;
  diertjes: number;
  verhalen: number;
  groepen: number;
};

const toStats = (r: Row): FounderStats => ({
  accounts: r.accounts,
  loggedIn: r.ingelogd,
  youth: r.jongeren,
  parents: r.ouders,
  coaches: r.coaches,
  today: r.vandaag,
  week: r.deze_week,
  newWeek: r.nieuw_week,
  posts: r.posts_week,
  comments: r.reacties_week,
  messages: r.berichten_week,
  compliments: r.complimenten,
  games: r.spelletjes,
  pets: r.diertjes,
  stories: r.verhalen,
  groups: r.groepen,
});

/** Counts up from 0 to the number, once per value. */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 900);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown.toLocaleString("nl-NL")}</>;
}

const doneKey = (day: string) => `founder-step-${day}`;

/** Home, owner only: today's little story with live app numbers, a guess and one small step. */
export function FounderStory({ day }: { day: string }) {
  const { data: stats, error } = useQuery({
    queryKey: ["founder-numbers"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("founder_numbers" as never);
      if (error) throw error;
      const row = (data as Row[] | null)?.[0];
      return row ? toStats(row) : null;
    },
  });
  const today = storyIndex(day);
  const [index, setIndex] = useState(today);
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    try {
      setDone(localStorage.getItem(doneKey(day)) === "1");
    } catch {
      /* private mode */
    }
  }, [day]);

  if (error)
    return (
      <p className="rounded-3xl bg-warm p-4 text-sm text-blush">
        ✨ Jouw verhaal van vandaag komt terug zodra update-130 in Supabase is gedraaid.
      </p>
    );
  if (!stats) return null;

  const s = storyAt(stats, index);
  const answer = stats[s.guess];
  const options = guessOptions(answer, index);
  const goal = milestoneProgress(stats.loggedIn);
  const isToday = index === today;
  const go = (step: number) => {
    setIndex((i) => i + step);
    setPicked(null);
  };
  const toggleDone = () => {
    const next = !done;
    setDone(next);
    try {
      if (next) localStorage.setItem(doneKey(day), "1");
      else localStorage.removeItem(doneKey(day));
    } catch {
      /* private mode */
    }
  };

  return (
    <section className="relative space-y-4 overflow-hidden rounded-3xl bg-warm p-5 text-blush shadow-soft animate-in fade-in">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-4 -top-6 select-none text-[7rem] leading-none opacity-15"
      >
        {s.emoji}
      </span>

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs uppercase tracking-widest opacity-75">
          ✨ {isToday ? "Jouw verhaal van vandaag" : "Nog een verhaal"}
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Vorig verhaal"
            className="grid h-8 w-8 place-items-center rounded-full bg-white/15 text-lg active:scale-90"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Volgend verhaal"
            className="grid h-8 w-8 place-items-center rounded-full bg-white/15 text-lg active:scale-90"
          >
            ›
          </button>
        </div>
      </div>

      <h2
        key={`t${index}`}
        className="font-display text-2xl leading-tight animate-in fade-in slide-in-from-right-4"
      >
        <span className="mr-1">{s.emoji}</span>
        {s.title}
      </h2>

      <div className="grid grid-cols-3 gap-2">
        {s.tiles.map((k, i) => (
          <div
            key={`${index}-${k}`}
            className={`rounded-2xl p-3 text-center animate-in zoom-in-95 ${i === 0 ? "bg-blush text-ink" : "bg-white/15"}`}
            style={{ animationDelay: `${i * 90}ms` }}
          >
            <div className="text-lg">{STAT_LABEL[k].emoji}</div>
            <div className="font-display text-2xl leading-none">
              <CountUp value={stats[k]} />
            </div>
            <div className="mt-1 text-[11px] leading-tight opacity-80">{STAT_LABEL[k].label}</div>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-1 flex justify-between text-xs opacity-80">
          <span>🔑 {stats.loggedIn.toLocaleString("nl-NL")} ingelogd</span>
          <span>🎯 {goal.next.toLocaleString("nl-NL")}</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-blush transition-all duration-1000"
            style={{ width: `${Math.max(4, goal.percent)}%` }}
          />
        </div>
      </div>

      <p className="text-sm leading-relaxed">
        <span className="font-semibold">🏆 Wat je al bereikt hebt: </span>
        {s.now}
      </p>

      <div className="rounded-2xl bg-white/10 p-3">
        <p className="text-sm font-semibold">🤔 Raad eens: hoeveel {STAT_LABEL[s.guess].label}?</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {options.map((o) => {
            const right = o === answer;
            const state =
              picked === null
                ? "bg-white/15"
                : right
                  ? "bg-blush text-ink scale-105"
                  : o === picked
                    ? "bg-white/5 line-through opacity-60"
                    : "bg-white/10 opacity-60";
            return (
              <button
                key={o}
                type="button"
                disabled={picked !== null}
                onClick={() => setPicked(o)}
                className={`rounded-xl py-2 font-display text-lg transition-all ${state}`}
              >
                {o.toLocaleString("nl-NL")}
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <p className="mt-2 text-sm animate-in fade-in">
            {picked === answer
              ? "🎉 Goed geraden! Je kent je community."
              : `Bijna! Het zijn er ${answer.toLocaleString("nl-NL")}. 💛`}
          </p>
        )}
      </div>

      <p className="text-sm leading-relaxed">
        <span className="font-semibold">🌈 Waar het naartoe kan: </span>
        {s.dream}
      </p>

      <button
        type="button"
        onClick={isToday ? toggleDone : () => go(today - index)}
        className={`flex w-full items-start gap-3 rounded-2xl p-3 text-left text-sm transition-all ${done && isToday ? "bg-blush text-ink" : "bg-white/15"}`}
      >
        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-current text-xs">
          {done && isToday ? "✓" : ""}
        </span>
        <span>
          <span className="font-semibold">👣 Kleine stap voor vandaag: </span>
          {s.step}
          {done && isToday && (
            <span className="block pt-1 font-semibold">Gedaan! Trots op je. 🌟</span>
          )}
        </span>
      </button>

      <div className="flex justify-center gap-1" aria-hidden>
        {Array.from({ length: 7 }, (_, i) => {
          const at =
            (((index - 3 + i) % FOUNDER_STORY_COUNT) + FOUNDER_STORY_COUNT) % FOUNDER_STORY_COUNT;
          const here = i === 3;
          return (
            <span
              key={at}
              className={`h-1.5 rounded-full transition-all ${here ? "w-5 bg-blush" : "w-1.5 bg-white/25"}`}
            />
          );
        })}
      </div>
    </section>
  );
}
