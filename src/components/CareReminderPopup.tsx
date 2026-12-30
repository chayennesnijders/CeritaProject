import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CARE_REMINDER,
  CARE_REMINDER_KEY,
  CARE_REMINDER_LINES,
  showCareReminder,
} from "@/lib/care-reminder";

/** Once, on Home: CeritaProject is no crisis service (see src/lib/care-reminder.ts). */
export function CareReminderPopup() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let seen: string | null = null;
    try {
      seen = localStorage.getItem(CARE_REMINDER_KEY);
    } catch {
      return;
    }
    if (!showCareReminder(seen, path)) return;
    const t = setTimeout(() => {
      // Never on top of another pop-up (survey, new story): try again next time on Home.
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      setOpen(true);
    }, 4000);
    return () => clearTimeout(t);
  }, [path]);
  function close() {
    setOpen(false);
    try {
      localStorage.setItem(CARE_REMINDER_KEY, "1");
    } catch {
      /* then it shows once more */
    }
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent
        className="max-h-[90dvh] max-w-sm overflow-y-auto rounded-3xl"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-xl">{CARE_REMINDER.title}</DialogTitle>
          <DialogDescription className="sr-only">
            CeritaProject is geen crisisdienst. Hier vind je hulp die er altijd is.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm">
          {CARE_REMINDER.points.map((p) => (
            <li key={p} className="rounded-2xl bg-muted p-3">
              {p}
            </li>
          ))}
        </ul>
        <p className="text-sm font-semibold">{CARE_REMINDER.helpIntro}</p>
        <ul className="flex flex-wrap gap-2 text-xs">
          {CARE_REMINDER_LINES.map((l) => (
            <li key={l.name}>
              <a
                href={`tel:${l.phone.replace(/-/g, "")}`}
                className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1.5 font-semibold text-secondary-foreground"
              >
                📞 {l.name === "112" ? "112 bij direct gevaar" : `${l.name} ${l.phone}`}
              </a>
            </li>
          ))}
        </ul>
        <Button className="rounded-full" onClick={close}>
          Begrepen
        </Button>
      </DialogContent>
    </Dialog>
  );
}
