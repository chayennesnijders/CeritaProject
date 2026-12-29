import { useEffect, useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SURVEY_LATER_KEY,
  SURVEY_TEXT_MAX,
  cleanAnswer,
  formal,
  isSurveyKind,
  surveyProblem,
  surveyStory,
  surveyWaiting,
  type SurveyKind,
} from "@/lib/survey";

/**
 * The one-week survey as a pop-up (update-121). It shows when an admin switched it on and this
 * account has not answered yet; "Later" waits a day on this device. With `preview` (Beheer) it
 * opens the same pop-up for the admin and saves nothing.
 */
export function SurveyPopup() {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const [open, setOpen] = useState(false);
  const { data } = useQuery({
    queryKey: ["my-survey", uid],
    enabled: !!uid,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_survey" as never);
      if (error) return { show: false } as { show: boolean; kind?: string };
      return data as unknown as { show: boolean; kind?: string };
    },
  });
  useEffect(() => {
    if (!data?.show || !isSurveyKind(data.kind)) return;
    if (surveyWaiting(localStorage.getItem(SURVEY_LATER_KEY), Date.now())) return;
    // A moment after opening the app, so it does not jump in front of everything at once.
    const t = setTimeout(() => setOpen(true), 2500);
    return () => clearTimeout(t);
  }, [data]);
  // Keep the dialog mounted until it is closed: after sending, my_survey says show=false while the
  // thank-you is still on screen, and unmounting an open dialog leaves the whole app untappable.
  const kindRef = useRef<SurveyKind | null>(null);
  if (data?.show && isSurveyKind(data.kind)) kindRef.current = data.kind;
  const kind = kindRef.current;
  if (!kind || (!open && !(data?.show && isSurveyKind(data.kind)))) return null;
  return (
    <SurveyDialog
      kind={kind}
      open={open}
      onClose={(later) => {
        if (later) localStorage.setItem(SURVEY_LATER_KEY, String(Date.now()));
        setOpen(false);
      }}
    />
  );
}

export function SurveyDialog({
  kind,
  open,
  onClose,
  preview = false,
}: {
  kind: SurveyKind;
  open: boolean;
  onClose: (later: boolean) => void;
  preview?: boolean;
}) {
  const qc = useQueryClient();
  const [stars, setStars] = useState<number | null>(null);
  const [liked, setLiked] = useState("");
  const [better, setBetter] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const u = formal(kind);
  const story = surveyStory(kind);

  useEffect(() => {
    if (open) {
      setStars(null);
      setLiked("");
      setBetter("");
      setState("idle");
    }
  }, [open]);

  async function send() {
    if (surveyProblem({ stars })) return;
    if (preview) return setState("done");
    setState("busy");
    const { error } = await supabase.rpc(
      "submit_my_survey" as never,
      { _stars: stars, _liked: cleanAnswer(liked), _better: cleanAnswer(better) } as never,
    );
    if (error) {
      setState("idle");
      toast.error(error.message);
      return;
    }
    setState("done");
    void qc.invalidateQueries({ queryKey: ["my-survey"] });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose(state !== "done")}>
      <DialogContent className="max-h-[90dvh] max-w-sm overflow-y-auto rounded-3xl">
        {state === "done" ? (
          <div className="space-y-3 py-4 text-center">
            <DialogHeader>
              <DialogTitle className="text-center text-2xl">Dankjewel! 💗</DialogTitle>
              <DialogDescription className="text-center">
                {preview
                  ? "Dit was het voorbeeld, er is niets bewaard."
                  : u
                    ? "Uw antwoord helpt ons echt om CeritaProject beter te maken."
                    : "Je antwoord helpt ons echt om CeritaProject beter te maken."}
              </DialogDescription>
            </DialogHeader>
            <Button className="rounded-full" onClick={() => onClose(false)}>
              Sluiten
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-2xl">{story.title}</DialogTitle>
              <DialogDescription asChild>
                <div className="space-y-2 text-left text-sm">
                  {story.lines.map((l) => (
                    <p key={l}>{l}</p>
                  ))}
                </div>
              </DialogDescription>
            </DialogHeader>
            <fieldset className="space-y-1 text-center">
              <legend className="mb-1 w-full text-sm font-semibold">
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
            <label className="block space-y-1">
              <span className="text-sm font-semibold">
                2. {u ? "Wat vindt u er tot nu toe van?" : "Wat vind je er tot nu toe van?"}
              </span>
              <textarea
                value={liked}
                onChange={(e) => setLiked(e.target.value)}
                maxLength={SURVEY_TEXT_MAX}
                rows={2}
                className="w-full rounded-2xl border border-input bg-background p-3 text-sm"
                placeholder={
                  u ? "Wat valt u op, wat is fijn?" : "Wat vind je fijn, wat valt je op?"
                }
              />
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">3. Wat kan er beter?</span>
              <textarea
                value={better}
                onChange={(e) => setBetter(e.target.value)}
                maxLength={SURVEY_TEXT_MAX}
                rows={2}
                className="w-full rounded-2xl border border-input bg-background p-3 text-sm"
                placeholder="Eerlijk mag, ook als iets niet fijn was."
              />
            </label>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 rounded-full"
                onClick={() => onClose(true)}
              >
                Later
              </Button>
              <Button
                className="flex-1 rounded-full"
                disabled={!!surveyProblem({ stars }) || state === "busy"}
                onClick={() => void send()}
              >
                {state === "busy" ? "Bezig…" : "Verstuur"}
              </Button>
            </div>
            <p className="text-center text-[11px] text-muted-foreground">
              Alleen sterren is genoeg. Wij zien niet wie wat schreef.
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
