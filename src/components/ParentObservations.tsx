import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { looseDb } from "@/lib/loose-db";
import { supabase } from "@/integrations/supabase/client";
import { celebrate } from "@/lib/celebrate";
import {
  OBS_FEELS,
  OBS_MOMENTS,
  OBS_TAGS,
  parentPatterns,
  topTags,
  type ObsFeel,
  type ObsMoment,
  type Observation,
} from "@/lib/parent-patterns";

type Row = Observation & { id: string; note: string; created_at: string };

/**
 * Mijn observaties: what a parent notices about their child, with gentle weekly patterns.
 * Only for the parent (parent_observations, owner-only). A pattern is never a diagnosis.
 */
export function ParentObservations({ uid, today }: { uid: string; today: string }) {
  const qc = useQueryClient();
  const since = new Date(Date.parse(today) - 29 * 86_400_000).toISOString().slice(0, 10);
  const { data, isError } = useQuery({
    queryKey: ["parent-observations", uid],
    queryFn: async () => {
      const [obs, moods] = await Promise.all([
        looseDb
          .from("parent_observations")
          .select("id, day, moment, feel, tags, note, created_at")
          .eq("user_id", uid)
          .gte("day", since)
          .order("day", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase.from("mood_entries").select("day, mood").eq("user_id", uid).gte("day", since),
      ]);
      if (obs.error) throw obs.error;
      return { rows: (obs.data ?? []) as Row[], moods: moods.data ?? [] };
    },
  });
  const [moment, setMoment] = useState<ObsMoment>(() => {
    const h = new Date().getHours();
    return h < 12 ? "ochtend" : h < 17 ? "middag" : h < 23 ? "avond" : "nacht";
  });
  const [feel, setFeel] = useState<ObsFeel | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);

  if (isError)
    return (
      <p className="rounded-3xl bg-card p-4 text-sm text-muted-foreground shadow-soft">
        Observaties zijn er bijna. Probeer het later nog eens.
      </p>
    );
  const rows = data?.rows ?? [];
  const patterns = parentPatterns(rows, data?.moods ?? [], today);
  const top = topTags(rows, today);

  async function save() {
    if (!feel) return;
    const { error } = await looseDb
      .from("parent_observations")
      .insert({ user_id: uid, day: today, moment, feel, tags, note: note.trim().slice(0, 500) });
    if (error) {
      toast.error("Opslaan lukte niet.");
      return;
    }
    celebrate("klein", { set: "hartjes" });
    toast.success("Genoteerd, alleen voor jou");
    setFeel(null);
    setTags([]);
    setNote("");
    void qc.invalidateQueries({ queryKey: ["parent-observations", uid] });
  }
  async function remove(id: string) {
    const { data: gone, error } = await looseDb
      .from("parent_observations")
      .delete()
      .eq("id", id)
      .select("id");
    setConfirm(null);
    if (error || !gone?.length) {
      toast.error("Verwijderen lukte niet.");
      return;
    }
    void qc.invalidateQueries({ queryKey: ["parent-observations", uid] });
  }

  const chip = (on: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-semibold transition active:scale-95 ${on ? "bg-primary text-primary-foreground" : "bg-muted"}`;

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
        <div>
          <p className="font-semibold">Wat viel je op bij je kind?</p>
          <p className="text-xs text-muted-foreground">
            Kort noteren helpt om later patronen te zien. Alleen jij ziet dit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {OBS_MOMENTS.map((m) => (
            <button
              key={m.id}
              onClick={() => setMoment(m.id)}
              aria-pressed={moment === m.id}
              className={chip(moment === m.id)}
            >
              {m.emoji} {m.label}
            </button>
          ))}
        </div>
        <div>
          <p className="mb-1.5 text-sm">Hoe was dit moment?</p>
          <div className="grid grid-cols-3 gap-2">
            {OBS_FEELS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFeel(f.id)}
                aria-pressed={feel === f.id}
                className={`flex flex-col items-center rounded-2xl py-2 ${feel === f.id ? "bg-secondary" : "bg-muted"}`}
              >
                <span className="text-2xl">{f.emoji}</span>
                <span className="text-xs font-semibold">{f.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-sm">Wat zag je? (mag ook niets)</p>
          <div className="flex flex-wrap gap-1.5">
            {OBS_TAGS.map((t) => {
              const on = tags.includes(t);
              return (
                <button
                  key={t}
                  onClick={() =>
                    setTags(on ? tags.filter((x) => x !== t) : [...tags, t].slice(0, 8))
                  }
                  aria-pressed={on}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${on ? "bg-primary text-primary-foreground" : "bg-muted"}`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          rows={2}
          placeholder="Wat gebeurde er? (optioneel, namen zijn niet nodig)"
          className="w-full rounded-2xl border bg-background p-3 text-sm"
        />
        <button
          onClick={() => void save()}
          disabled={!feel}
          className="w-full rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40"
        >
          Noteren
        </button>
      </section>

      {patterns.length > 0 && (
        <section className="space-y-2">
          {patterns.map((p) => (
            <div
              key={p.key}
              className="rounded-3xl bg-secondary p-4 text-sm text-secondary-foreground shadow-soft"
            >
              <p className="font-semibold">💡 {p.text}</p>
              <p className="mt-1">{p.ask}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {p.key === "ouder-zwaar" ? (
                  <Link
                    to="/rust"
                    className="rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-foreground"
                  >
                    🫧 Even rust
                  </Link>
                ) : (
                  <Link
                    to="/thuis"
                    className="rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-foreground"
                  >
                    💗 Denk erover na met Cerita Thuis
                  </Link>
                )}
                <Link
                  to="/handleidingen"
                  className="rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-foreground"
                >
                  📚 Bibliotheek
                </Link>
              </div>
            </div>
          ))}
          <p className="px-2 text-[11px] text-muted-foreground">
            Een patroon is geen diagnose. Het is alleen een uitnodiging om eens te kijken wat er
            speelt.
          </p>
        </section>
      )}

      {top.length > 0 && (
        <p className="rounded-3xl bg-card p-4 text-sm shadow-soft">
          <b>Deze week noteerde je vaak:</b> {top.map((t) => `${t.tag} (${t.n}×)`).join(" · ")}
          <span className="mt-1 block text-xs text-muted-foreground">
            Alleen wat jij opschreef. Het zegt niet waarom je kind zich zo voelde.
          </span>
        </p>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
          Laatste 30 dagen
        </h2>
        {rows.length === 0 && (
          <p className="rounded-3xl bg-card p-4 text-center text-sm text-muted-foreground shadow-soft">
            Nog niets genoteerd.
          </p>
        )}
        {rows.map((r) => {
          const m = OBS_MOMENTS.find((x) => x.id === r.moment);
          const f = OBS_FEELS.find((x) => x.id === r.feel);
          return (
            <div key={r.id} className="rounded-2xl bg-card p-3 text-sm shadow-soft">
              {confirm === r.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex-1">Deze notitie verwijderen?</span>
                  <button
                    onClick={() => void remove(r.id)}
                    className="rounded-full bg-destructive px-3 py-1 text-xs font-semibold text-destructive-foreground"
                  >
                    Verwijderen
                  </button>
                  <button
                    onClick={() => setConfirm(null)}
                    className="rounded-full bg-muted px-3 py-1 text-xs font-semibold"
                  >
                    Nee
                  </button>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <span className="text-xl">{f?.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {new Date(r.day).toLocaleDateString("nl-NL", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      · {m?.label.toLowerCase()}
                    </p>
                    {r.tags.length > 0 && (
                      <p className="text-xs text-muted-foreground">{r.tags.join(" · ")}</p>
                    )}
                    {r.note && <p className="mt-1 whitespace-pre-wrap break-words">{r.note}</p>}
                  </div>
                  <button
                    aria-label="Verwijderen"
                    onClick={() => setConfirm(r.id)}
                    className="p-1 text-muted-foreground"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
