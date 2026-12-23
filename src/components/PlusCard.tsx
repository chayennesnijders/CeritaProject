import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { X } from "lucide-react";
import { looseDb } from "@/lib/loose-db";
import {
  PLUS_ANSWERS,
  PLUS_FREE,
  PLUS_HIDE_KEY,
  PLUS_PRICES,
  PLUS_WISHES,
  plusHidden,
  type PlusAnswer,
  type PlusPrice,
} from "@/lib/parent-plus";

/** A short question whether parents would want CeritaProject Plus. Nothing is paid or locked. */
export function PlusCard({ uid }: { uid: string }) {
  const qc = useQueryClient();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try {
      setHidden(plusHidden(localStorage.getItem(PLUS_HIDE_KEY), Date.now()));
    } catch {
      setHidden(false);
    }
  }, []);
  const { data, isError } = useQuery({
    queryKey: ["parent-premium", uid],
    queryFn: async () => {
      const { data, error } = await looseDb
        .from("parent_premium")
        .select("answer")
        .eq("user_id", uid)
        .maybeSingle();
      if (error) throw error;
      return (data as { answer: PlusAnswer } | null) ?? null;
    },
  });
  const [answer, setAnswer] = useState<PlusAnswer | null>(null);
  const [price, setPrice] = useState<PlusPrice | null>(null);
  const [wishes, setWishes] = useState<string[]>([]);

  if (hidden || isError || data === undefined || data) return null;

  function later() {
    try {
      localStorage.setItem(PLUS_HIDE_KEY, String(Date.now()));
    } catch {
      /* no storage */
    }
    setHidden(true);
  }
  async function send() {
    if (!answer) return;
    const { error } = await looseDb
      .from("parent_premium")
      .upsert({
        user_id: uid,
        answer,
        price: answer === "nee" ? null : price,
        wishes,
        updated_at: new Date().toISOString(),
      });
    if (error) {
      toast.error("Versturen lukte niet.");
      return;
    }
    toast.success("Dank je wel! Hier hebben we echt iets aan 💛");
    void qc.invalidateQueries({ queryKey: ["parent-premium", uid] });
  }
  const chip = (on: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-semibold ${on ? "bg-primary text-primary-foreground" : "bg-card"}`;

  return (
    <section className="relative space-y-3 rounded-3xl bg-secondary p-4 text-secondary-foreground shadow-soft">
      <button
        onClick={later}
        aria-label="Niet nu"
        className="absolute right-3 top-3 p-1 opacity-70"
      >
        <X className="size-4" />
      </button>
      <div className="pr-6">
        <p className="text-[11px] font-bold uppercase tracking-wider">Denk je mee?</p>
        <p className="font-semibold">Zou je CeritaProject Plus willen?</p>
        <p className="mt-1 text-xs">
          Alles wat je nu gebruikt blijft gratis. We onderzoeken of ouders extra’s willen. Er
          verandert nu niets en je betaalt niets.
        </p>
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer font-semibold">Wat blijft altijd gratis?</summary>
        <ul className="mt-1 list-disc pl-5">
          {PLUS_FREE.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </details>
      <div className="flex flex-wrap gap-2">
        {PLUS_ANSWERS.map((a) => (
          <button
            key={a.id}
            onClick={() => setAnswer(a.id)}
            aria-pressed={answer === a.id}
            className={chip(answer === a.id)}
          >
            {a.label}
          </button>
        ))}
      </div>
      {answer && answer !== "nee" && (
        <>
          <div>
            <p className="mb-1 text-xs font-semibold">
              Wat zou je het meest helpen? (tik alles aan)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PLUS_WISHES.map((w) => {
                const on = wishes.includes(w.id);
                return (
                  <button
                    key={w.id}
                    onClick={() =>
                      setWishes(on ? wishes.filter((x) => x !== w.id) : [...wishes, w.id])
                    }
                    aria-pressed={on}
                    className={chip(on)}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold">Wat zou het je per maand waard zijn?</p>
            <div className="flex flex-wrap gap-1.5">
              {PLUS_PRICES.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPrice(p.id)}
                  aria-pressed={price === p.id}
                  className={chip(price === p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      {answer && (
        <button
          onClick={() => void send()}
          className="w-full rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Versturen
        </button>
      )}
      <p className="text-[11px] opacity-80">We zien alleen totalen, nooit wie wat antwoordde.</p>
    </section>
  );
}
