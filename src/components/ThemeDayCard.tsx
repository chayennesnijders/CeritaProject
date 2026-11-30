import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  THEME_ABOUT,
  themeDaysOn,
  themeHeading,
  themeTip,
  themeWhen,
  type ThemeAudience,
} from "@/lib/theme-days";

/**
 * Today's special day as a card on the home screen, for one audience. Tapping it explains what the day
 * is about. On the bigger days it also opens once by itself (remembered per device and day, so it
 * never nags).
 */
export function ThemeDayCard({ day, audience }: { day: string; audience: ThemeAudience }) {
  const today = themeDaysOn(day).find((t) => themeTip(t, audience));
  const [popup, setPopup] = useState(false);
  const key = today ? `cerita-themadag-${day}-${audience}` : null;

  useEffect(() => {
    if (!today?.popup || !key) return;
    try {
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, "1");
        setPopup(true);
      }
    } catch {
      // No storage: then just the card.
    }
  }, [today?.popup, key]);

  if (!today) return null;
  const tip = themeTip(today, audience);
  return (
    <>
      <button
        type="button"
        onClick={() => setPopup(true)}
        className="flex w-full items-start gap-3 rounded-3xl border-2 border-primary/60 bg-card p-4 text-left shadow-soft transition active:scale-[0.99]"
      >
        <span className="text-3xl">{today.emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-primary">
            {themeHeading(today, day)}
          </span>
          <span className="mt-1 block text-sm">{tip}</span>
          {today.help && (
            <span className="mt-2 block text-xs text-muted-foreground">{today.help}</span>
          )}
          <span className="mt-2 block text-xs font-semibold text-primary">
            Meer over deze dag →
          </span>
        </span>
      </button>
      <Dialog open={popup} onOpenChange={setPopup}>
        <DialogContent className="max-w-sm rounded-3xl text-center">
          <div className="text-5xl">{today.emoji}</div>
          <DialogHeader>
            <DialogTitle className="text-center">{today.title}</DialogTitle>
            <DialogDescription className="text-center text-xs font-semibold uppercase tracking-wider text-primary">
              {themeWhen(today, day)}
            </DialogDescription>
          </DialogHeader>
          {THEME_ABOUT[today.title] && (
            <p className="text-left text-sm">{THEME_ABOUT[today.title]}</p>
          )}
          <div className="rounded-2xl bg-secondary p-3 text-left text-sm">
            <p className="text-xs font-bold">
              💡{" "}
              {audience === "jongeren"
                ? "Tip voor jou"
                : audience === "ouders"
                  ? "Tip voor ouders"
                  : "Tip voor de klas"}
            </p>
            <p className="mt-1">{tip}</p>
          </div>
          {today.help && <p className="text-sm text-muted-foreground">{today.help}</p>}
          <Button className="w-full rounded-full" onClick={() => setPopup(false)}>
            Dankjewel 💛
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
