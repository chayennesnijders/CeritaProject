import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { GuideCheckIn } from "@/components/GuideCheckIn";
import { GUIDES, GUIDES_SOON, guidePercent, needsCheckIn } from "@/lib/guides";
import { GUIDE_TRACK, LESSON_PREFIX, TRACKS, trackProgress } from "@/lib/parent-lessons";

export const Route = createFileRoute("/_authenticated/handleidingen/")({
  head: () => ({ meta: [{ title: "Bibliotheek voor ouders — CeritaProject" }] }),
  component: LibraryPage,
});

/**
 * The parents' library: four themes, each with short lessons (same structure every time) and the
 * practical guides (handleidingen) that belong to that theme. Progress is only for the parent.
 */
function LibraryPage() {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const { data: progress } = useQuery({
    queryKey: ["guide-progress", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase
        .from("guide_progress")
        .select("guide, step, plan, completed_at, reflection")
        .eq("user_id", uid!);
      return data ?? [];
    },
  });
  const doneLessons = new Set(
    (progress ?? [])
      .filter((r) => r.guide.startsWith(LESSON_PREFIX) && r.completed_at)
      .map((r) => r.guide.slice(LESSON_PREFIX.length)),
  );
  const [open, setOpen] = useState<string | null>(null);
  // Keep a check-in on screen after answering, so the advice stays readable.
  const [answered, setAnswered] = useState<Set<string>>(new Set());

  return (
    <div className="space-y-4 pb-6">
      <header className="space-y-1 pt-2">
        <p className="text-3xl">📚</p>
        <h1 className="text-2xl">Bibliotheek</h1>
        <p className="text-sm text-muted-foreground">
          Ontdek wat er achter gedrag kan zitten. Korte lessen van een paar minuten en praktische
          handleidingen om te oefenen. Alles wat je invult, is alleen voor jou.
        </p>
      </header>

      {uid &&
        GUIDES.map((g) => {
          const p = progress?.find((r) => r.guide === g.slug);
          return p && (answered.has(g.slug) || needsCheckIn(p, Date.now())) ? (
            <GuideCheckIn
              key={`checkin-${g.slug}`}
              guide={g}
              uid={uid}
              plan={p.plan}
              reflection={null}
              onAnswered={() => setAnswered((s) => new Set(s).add(g.slug))}
            />
          ) : null;
        })}

      {TRACKS.map((t) => {
        const tp = trackProgress(t, doneLessons);
        const guides = GUIDES.filter((g) => GUIDE_TRACK[g.slug] === t.id);
        const isOpen = open === t.id;
        return (
          <section key={t.id} className="overflow-hidden rounded-3xl bg-card shadow-soft">
            <button
              onClick={() => setOpen(isOpen ? null : t.id)}
              aria-expanded={isOpen}
              className="flex w-full items-start gap-3 p-5 text-left"
            >
              <span className="text-3xl">{t.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-snug">{t.title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{t.summary}</span>
                <span className="mt-2 block text-xs font-semibold text-primary">
                  {tp.done === tp.total
                    ? `✅ Alle ${tp.total} lessen gedaan`
                    : `${tp.done} van ${tp.total} lessen`}
                  {guides.length > 0 &&
                    ` · ${guides.length} ${guides.length === 1 ? "handleiding" : "handleidingen"}`}
                </span>
              </span>
              <span className={`text-primary transition-transform ${isOpen ? "rotate-90" : ""}`}>
                ›
              </span>
            </button>
            {tp.done > 0 && (
              <div className="mx-5 -mt-2 mb-4 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.round((tp.done / tp.total) * 100)}%` }}
                />
              </div>
            )}
            {isOpen && (
              <div className="space-y-2 border-t bg-muted/40 p-3">
                {t.lessons.map((l, i) => (
                  <Link
                    key={l.id}
                    to="/handleidingen/les/$id"
                    params={{ id: l.id }}
                    className="flex items-center gap-3 rounded-2xl bg-card p-3 transition active:scale-[0.99]"
                  >
                    <span className="text-2xl">{doneLessons.has(l.id) ? "✅" : l.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-snug">
                        {i + 1}. {l.title}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        ±{l.minutes} min · les
                      </span>
                    </span>
                    <span className="text-primary">→</span>
                  </Link>
                ))}
                {guides.map((g) => {
                  const p = progress?.find((r) => r.guide === g.slug);
                  const pct = p ? guidePercent(g, p.step, !!p.completed_at) : 0;
                  return (
                    <Link
                      key={g.slug}
                      to="/handleidingen/$slug"
                      params={{ slug: g.slug }}
                      className="flex items-center gap-3 rounded-2xl border-2 border-secondary bg-card p-3 transition active:scale-[0.99]"
                    >
                      <span className="text-2xl">{pct === 100 ? "✅" : g.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-snug">{g.title}</span>
                        <span className="block text-xs text-muted-foreground">
                          ±{g.minutes} min · handleiding met oefeningen
                          {pct > 0 && pct < 100 ? ` · ${pct}%` : ""}
                        </span>
                      </span>
                      <span className="text-primary">→</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}

      <section className="space-y-2 rounded-3xl bg-secondary p-4 text-secondary-foreground">
        <p className="font-semibold">Binnenkort</p>
        {GUIDES_SOON.map((g) => (
          <p key={g.title} className="text-sm">
            {g.emoji} {g.title}
          </p>
        ))}
      </section>
      <p className="px-2 text-center text-xs text-muted-foreground">
        De lessen geven algemene informatie en zijn geen vervanging van hulp. Maak je je zorgen?
        Praat erover met je huisarts of het CJG. Bij direct gevaar bel je 112.
      </p>
    </div>
  );
}
