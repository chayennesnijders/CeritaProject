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
  CARE_REMINDER_KEY,
  HELPWANTED,
  SAFE_ONLINE,
  SAFE_ONLINE_KEY,
  SAFE_ONLINE_LINES,
  showSafeOnline,
} from "@/lib/safe-online";

/** Once, on Home, for young people: staying safe online (see src/lib/safe-online.ts). */
export function SafeOnlinePopup() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let seen: string | null = null;
    let careSeen: string | null = null;
    try {
      seen = localStorage.getItem(SAFE_ONLINE_KEY);
      careSeen = localStorage.getItem(CARE_REMINDER_KEY);
    } catch {
      return;
    }
    if (!showSafeOnline({ seen, careSeen, path })) return;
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
      localStorage.setItem(SAFE_ONLINE_KEY, "1");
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
          <DialogTitle className="text-xl">{SAFE_ONLINE.title}</DialogTitle>
          <DialogDescription className="sr-only">
            Hoe je veilig blijft online en waar je hulp vindt.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm">
          {SAFE_ONLINE.points.map((p) => (
            <li key={p} className="rounded-2xl bg-muted p-3">
              {p}
            </li>
          ))}
        </ul>
        <p className="text-sm font-semibold">{SAFE_ONLINE.helpIntro}</p>
        <ul className="flex flex-wrap gap-2 text-xs">
          <li>
            <a
              href={HELPWANTED.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1.5 font-semibold text-secondary-foreground"
            >
              💬 {HELPWANTED.name}: {HELPWANTED.what}
            </a>
          </li>
          {SAFE_ONLINE_LINES.map((l) => (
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
