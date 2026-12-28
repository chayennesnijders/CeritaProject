import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SiteLayout } from "@/components/SiteLayout";
import { Riti } from "@/components/Riti";
import {
  EXAMPLE_TOKEN,
  SURVEY_TEXT_MAX,
  cleanAnswer,
  formal,
  isStars,
  isSurveyKind,
  surveyProblem,
} from "@/lib/survey";

/**
 * The answer page of the one-week survey (update-120). Public, no login. The link carries only a
 * random code; the answer is saved only when the person taps "Verstuur", so mail scanners that
 * open links never answer for someone. Sending again changes the earlier answer.
 */
export const Route = createFileRoute("/enquete")({
  validateSearch: (s: Record<string, unknown>): { t?: string; s?: number } => {
    const stars = Number(s["s"]);
    return {
      ...(typeof s["t"] === "string" ? { t: s["t"].slice(0, 40) } : {}),
      ...(isStars(stars) ? { s: stars } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Een week CeritaProject — CeritaProject" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SurveyPage,
});

function SurveyPage() {
  const { t, s } = Route.useSearch();
  const example = t === EXAMPLE_TOKEN;
  const [stars, setStars] = useState<number | null>(s ?? null);
  const [liked, setLiked] = useState("");
  const [better, setBetter] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const { data: info, isLoading } = useQuery({
    queryKey: ["survey-info", t],
    enabled: !!t && !example,
    queryFn: async () => {
      const { data } = await supabase.rpc("survey_info" as never, { _token: t } as never);
      return (data ?? { ok: false }) as unknown as { ok: boolean; kind?: string; done?: boolean };
    },
  });
  const u = !example && isSurveyKind(info?.kind) && formal(info.kind);

  async function send() {
    if (surveyProblem({ stars }) || !t) return;
    if (example) return setState("done");
    setState("busy");
    const { data, error } = await supabase.rpc(
      "submit_survey" as never,
      {
        _token: t,
        _stars: stars,
        _liked: cleanAnswer(liked),
        _better: cleanAnswer(better),
      } as never,
    );
    setState(error || data !== true ? "error" : "done");
  }

  return (
    <SiteLayout>
      <div className="mx-auto max-w-lg space-y-5 px-4 py-10">
        <div className="flex justify-center">
          <Riti size={90} expression={state === "done" ? "blij" : "neutraal"} />
        </div>
        {state === "done" ? (
          <div className="space-y-3 text-center">
            <h1 className="text-2xl font-bold">Dankjewel! 💗</h1>
            <p className="text-muted-foreground">
              {example
                ? "Dit was het voorbeeld, er is niets bewaard."
                : u
                  ? "Uw antwoord helpt ons echt om CeritaProject beter te maken. Wilt u nog iets aanpassen? Open de link uit de mail dan nog een keer."
                  : "Je antwoord helpt ons echt om CeritaProject beter te maken. Wil je nog iets aanpassen? Open de link uit de mail dan nog een keer."}
            </p>
          </div>
        ) : !t ? (
          <p className="text-center text-muted-foreground">
            Deze link werkt alleen vanuit de mail. Open hem nog eens vanuit je mail.
          </p>
        ) : !example && isLoading ? (
          <p className="text-center text-muted-foreground">Even laden…</p>
        ) : !example && !info?.ok ? (
          <p className="text-center text-muted-foreground">
            Deze link klopt niet (meer). Open hem nog eens vanuit je mail.
          </p>
        ) : (
          <>
            <div className="space-y-1 text-center">
              <h1 className="text-2xl font-bold">Een week CeritaProject</h1>
              <p className="text-sm text-muted-foreground">
                {u
                  ? "Drie korte vragen. Alleen de sterren zijn nodig, de rest mag u leeg laten."
                  : "Drie korte vragen. Alleen de sterren zijn nodig, de rest mag je leeg laten."}
              </p>
              {info?.done && (
                <p className="text-xs text-muted-foreground">
                  {u
                    ? "U heeft al geantwoord. Als u opnieuw verstuurt, passen we uw antwoord aan."
                    : "Je hebt al geantwoord. Als je opnieuw verstuurt, passen we je antwoord aan."}
                </p>
              )}
            </div>
            <fieldset className="space-y-2 text-center">
              <legend className="mb-2 w-full font-semibold">
                1. {u ? "Hoeveel sterren geeft u CeritaProject?" : "Hoeveel sterren geef je ons?"}
              </legend>
              <div className="flex justify-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${n} ${n === 1 ? "ster" : "sterren"}`}
                    aria-pressed={stars === n}
                    onClick={() => setStars(n)}
                    className={`text-4xl transition-transform active:scale-90 ${stars !== null && n <= stars ? "" : "opacity-25 grayscale"}`}
                  >
                    ⭐
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="space-y-1">
              <label htmlFor="liked" className="font-semibold">
                2. {u ? "Wat vindt u er tot nu toe van?" : "Wat vind je er tot nu toe van?"}
              </label>
              <textarea
                id="liked"
                value={liked}
                onChange={(e) => setLiked(e.target.value)}
                maxLength={SURVEY_TEXT_MAX}
                rows={3}
                className="w-full rounded-2xl border border-input bg-background p-3"
                placeholder={
                  u ? "Wat valt u op, wat is fijn?" : "Wat vind je fijn, wat valt je op?"
                }
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="better" className="font-semibold">
                3. Wat kan er beter?
              </label>
              <textarea
                id="better"
                value={better}
                onChange={(e) => setBetter(e.target.value)}
                maxLength={SURVEY_TEXT_MAX}
                rows={3}
                className="w-full rounded-2xl border border-input bg-background p-3"
                placeholder="Schrijf geen namen of telefoonnummers."
              />
            </div>
            {state === "error" && (
              <p role="alert" className="text-sm text-destructive">
                Versturen lukte niet. Probeer het nog een keer.
              </p>
            )}
            <button
              type="button"
              disabled={!!surveyProblem({ stars }) || state === "busy"}
              onClick={() => void send()}
              className="w-full rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground disabled:opacity-50"
            >
              {state === "busy" ? "Bezig…" : "Verstuur"}
            </button>
            <p className="text-center text-xs text-muted-foreground">
              Alleen het team van CeritaProject leest de antwoorden, zonder te zien wie wat schreef.
            </p>
          </>
        )}
      </div>
    </SiteLayout>
  );
}
