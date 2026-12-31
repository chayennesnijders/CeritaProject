import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { celebrate } from "@/lib/celebrate";
import { STORY_SUPPORT, type SupportKind } from "@/lib/first-steps";

type Data = { counts: Record<string, number>; mine: Set<string> };

/**
 * Under a story: give support with a fixed kind message (anonymous; everyone sees only how often
 * each message was given) and, for members who may use the community, talk about it in a group.
 * Nobody has to: reading is enough.
 */
export function StorySupport({
  articleId,
  title,
  uid,
  canTalk,
}: {
  articleId: string;
  title: string;
  uid: string | undefined;
  canTalk: boolean;
}) {
  const qc = useQueryClient();
  const key = ["story-support", articleId, uid];
  const { data, isError } = useQuery({
    queryKey: key,
    enabled: !!uid,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Data> => {
      const [c, m] = await Promise.all([
        supabase.rpc("story_support_counts" as never, { _article: articleId } as never),
        supabase
          .from("story_support" as never)
          .select("kind")
          .eq("article_id" as never, articleId as never)
          .eq("user_id" as never, uid! as never),
      ]);
      if (c.error) throw c.error;
      const counts: Record<string, number> = {};
      for (const r of (c.data ?? []) as { kind: string; n: number }[]) counts[r.kind] = r.n;
      const mine = new Set(((m.data ?? []) as { kind: string }[]).map((r) => r.kind));
      return { counts, mine };
    },
  });

  async function toggle(kind: SupportKind) {
    if (!uid || !data) return;
    const on = data.mine.has(kind);
    // Show it at once; put it back when the server says no.
    const next: Data = {
      counts: { ...data.counts, [kind]: Math.max(0, (data.counts[kind] ?? 0) + (on ? -1 : 1)) },
      mine: new Set(data.mine),
    };
    if (on) next.mine.delete(kind);
    else next.mine.add(kind);
    qc.setQueryData(key, next);
    const res = on
      ? await supabase
          .from("story_support" as never)
          .delete()
          .eq("article_id" as never, articleId as never)
          .eq("user_id" as never, uid as never)
          .eq("kind" as never, kind as never)
      : await supabase
          .from("story_support" as never)
          .insert({ article_id: articleId, user_id: uid, kind } as never);
    if (res.error) {
      qc.setQueryData(key, data);
      toast.error("Dat lukte even niet. Probeer het zo nog eens.");
      return;
    }
    if (!on) celebrate("klein", { set: "hartjes" });
    void qc.invalidateQueries({ queryKey: ["first-steps", uid] });
  }

  const total = Object.values(data?.counts ?? {}).reduce((a, b) => a + b, 0);

  return (
    <>
      {!isError && (
        <section className="mt-6 rounded-3xl bg-card p-5 shadow-soft">
          <p className="text-center font-semibold">💌 Stuur steun</p>
          <p className="text-center text-xs text-muted-foreground">
            Kies een bericht voor wie dit schreef. Het is anoniem: iedereen ziet alleen hoe vaak het
            is gestuurd, nooit van wie.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {STORY_SUPPORT.map((s) => {
              const on = !!data?.mine.has(s.kind);
              const n = data?.counts[s.kind] ?? 0;
              return (
                <button
                  key={s.kind}
                  type="button"
                  onClick={() => void toggle(s.kind)}
                  aria-pressed={on}
                  disabled={!data}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm transition-all active:scale-90 ${on ? "bg-primary text-primary-foreground" : "bg-muted"}`}
                >
                  <span>{s.emoji}</span>
                  <span className="font-semibold">{s.text}</span>
                  {n > 0 && <span className="text-xs opacity-80">{n}</span>}
                </button>
              );
            })}
          </div>
          {total > 0 && (
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Al {total}× steun gestuurd bij dit verhaal 💛
            </p>
          )}
        </section>
      )}
      {canTalk && (
        <section className="mt-4 rounded-3xl bg-secondary p-5 text-secondary-foreground shadow-soft">
          <p className="font-semibold">💬 Wil je hierover praten?</p>
          <p className="mt-1 text-sm opacity-90">
            In je groep zitten alleen jongeren van jouw leeftijd. Vertel wat dit verhaal met je
            doet: je hoeft niets over jezelf te delen. Liever niet? Ook goed, je steun telt al.
          </p>
          <Link
            to="/community"
            search={{ verhaal: articleId, titel: title.slice(0, 80) }}
            className="mt-3 inline-block rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Praat erover in je groep →
          </Link>
        </section>
      )}
    </>
  );
}
