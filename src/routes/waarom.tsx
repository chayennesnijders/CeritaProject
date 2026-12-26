import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { SiteLayout } from "@/components/SiteLayout";
import { Riti } from "@/components/Riti";
import {
  EXAMPLE_TOKEN,
  FEEDBACK_REASONS,
  isFeedbackReason,
  type FeedbackReason,
} from "@/lib/peek-mail";
import { loginFor } from "@/lib/site";

/**
 * The answer page of the third waitlist mail (update-112): "Wat houdt je tegen?". Public, no login.
 * The link carries only a random code; the answer is saved only when the person taps "Verstuur",
 * so mail scanners that open links never answer for someone.
 */
export const Route = createFileRoute("/waarom")({
  validateSearch: (s: Record<string, unknown>): { t?: string; r?: FeedbackReason } => ({
    ...(typeof s["t"] === "string" ? { t: s["t"].slice(0, 40) } : {}),
    ...(isFeedbackReason(s["r"]) ? { r: s["r"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Wat houdt je tegen? — CeritaProject" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: WhyPage,
});

function WhyPage() {
  const { t, r } = Route.useSearch();
  const [reason, setReason] = useState<FeedbackReason | null>(r ?? null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const example = t === EXAMPLE_TOKEN;

  async function send() {
    if (!reason || !t) return;
    if (example) return setState("done");
    setState("busy");
    const { data, error } = await supabase.rpc(
      "submit_waitlist_feedback" as never,
      { _token: t, _reason: reason, _note: note } as never,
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
          <div className="space-y-4 text-center">
            <h1 className="text-2xl font-bold">Dankjewel! 💗</h1>
            <p className="text-muted-foreground">
              {example
                ? "Dit was het voorbeeld, er is niets bewaard."
                : "Je antwoord helpt ons echt om CeritaProject beter te maken. We mailen je hier niet meer over."}
            </p>
            <a
              href={loginFor("jongere")}
              className="inline-block rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
            >
              Toch even kijken
            </a>
          </div>
        ) : !t ? (
          <p className="text-center text-muted-foreground">
            Deze link werkt alleen vanuit de mail. Open hem nog eens vanuit je mail.
          </p>
        ) : (
          <>
            <div className="space-y-1 text-center">
              <h1 className="text-2xl font-bold">Wat houdt je tegen?</h1>
              <p className="text-sm text-muted-foreground">
                Kies wat het beste past en tik op Verstuur. Er is geen fout antwoord.
              </p>
            </div>
            <fieldset className="space-y-2">
              <legend className="sr-only">Wat houdt je tegen?</legend>
              {FEEDBACK_REASONS.map((o) => (
                <label
                  key={o.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 ${reason === o.id ? "border-primary bg-primary/10" : "border-border"}`}
                >
                  <input
                    type="radio"
                    name="reden"
                    value={o.id}
                    checked={reason === o.id}
                    onChange={() => setReason(o.id)}
                    className="size-4 accent-[hsl(var(--primary))]"
                  />
                  {o.label}
                </label>
              ))}
            </fieldset>
            <div className="space-y-1">
              <label htmlFor="toelichting" className="text-sm font-semibold">
                Wil je er iets over vertellen? (mag ook leeg)
              </label>
              <textarea
                id="toelichting"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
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
              disabled={!reason || state === "busy"}
              onClick={() => void send()}
              className="w-full rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground disabled:opacity-50"
            >
              {state === "busy" ? "Bezig…" : "Verstuur"}
            </button>
            <p className="text-center text-xs text-muted-foreground">
              Alleen het team van CeritaProject leest de antwoorden, en dan alleen alle antwoorden
              samen, niet wie wat antwoordde.
            </p>
          </>
        )}
      </div>
    </SiteLayout>
  );
}
