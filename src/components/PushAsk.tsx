import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deviceKind, INSTALL_STEPS } from "@/lib/install";
import { enablePush, pushAllowed, pushMessage } from "@/lib/push-client";
import { APP_STORE_LIVE, APP_STORE_URL } from "@/lib/site";
import {
  mayAskPush,
  PUSH_ASK_TEXT,
  PUSH_ASKED_KEY,
  PUSH_LATER_KEY,
  PUSH_NO_KEY,
  PUSH_YOU_DONT_GET,
  PUSH_YOU_GET,
  pushAskMode,
  pushSnoozed,
  type PushAskMode,
  type PushAskReason,
} from "@/lib/push-ask";

const EVENT = "cerita-ask-push";

/** Call right after a member did something they would like an answer to (a chat request, a post). */
export function askForPush(reason: PushAskReason) {
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent(EVENT, { detail: reason }));
}

export function currentPushMode(): PushAskMode {
  if (typeof window === "undefined") return "button";
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return pushAskMode(deviceKind(navigator.userAgent, navigator.maxTouchPoints ?? 0, standalone));
}

export function snoozePush() {
  try {
    localStorage.setItem(PUSH_LATER_KEY, String(Date.now()));
  } catch {
    /* asks again next time */
  }
}

export function isPushSnoozed() {
  try {
    return pushSnoozed(localStorage.getItem(PUSH_LATER_KEY), Date.now());
  } catch {
    return false;
  }
}

/** "Nee, liever niet": no more pop-ups or Home card on this device (Profiel → Meldingen stays). */
export function declinePush() {
  try {
    localStorage.setItem(PUSH_NO_KEY, "1");
  } catch {
    /* asks again next time */
  }
}

export function pushDeclined() {
  try {
    return localStorage.getItem(PUSH_NO_KEY) === "1";
  } catch {
    return false;
  }
}

function mayAskNow() {
  try {
    return mayAskPush({
      no: localStorage.getItem(PUSH_NO_KEY),
      asked: localStorage.getItem(PUSH_ASKED_KEY),
      laterAt: localStorage.getItem(PUSH_LATER_KEY),
      now: Date.now(),
    });
  } catch {
    return false;
  }
}

function countAsk() {
  try {
    const n = Number(localStorage.getItem(PUSH_ASKED_KEY) ?? 0) || 0;
    localStorage.setItem(PUSH_ASKED_KEY, String(n + 1));
  } catch {
    /* not counted */
  }
}

/** What notifications bring and what they never do, shown with every question. */
export function PushWhatYouGet() {
  return (
    <div className="space-y-2 rounded-2xl bg-muted p-3 text-left text-xs">
      <p className="font-semibold">Je krijgt een seintje als:</p>
      <ul className="space-y-1">
        {PUSH_YOU_GET.map((t) => (
          <li key={t}>✅ {t}</li>
        ))}
      </ul>
      <ul className="space-y-1 text-muted-foreground">
        {PUSH_YOU_DONT_GET.map((t) => (
          <li key={t}>🤫 {t}</li>
        ))}
      </ul>
    </div>
  );
}

/** iPhone in the browser: pushes only work once the app is on the home screen. */
export function HomeScreenPushSteps() {
  return (
    <div className="space-y-2 text-left text-sm">
      {APP_STORE_LIVE && (
        <>
          <p>
            Het makkelijkst: download de app uit de App Store. Daar werken meldingen meteen. Log in
            met hetzelfde e-mailadres en wachtwoord.
          </p>
          <a
            href={APP_STORE_URL}
            target="_blank"
            rel="noreferrer"
            className="block rounded-full bg-primary px-4 py-2 text-center font-semibold text-primary-foreground"
          >
            🍎 Download in de App Store
          </a>
          <p className="pt-1 text-xs text-muted-foreground">Of zet de website op je beginscherm:</p>
        </>
      )}
      <p>
        Op een iPhone werken meldingen alleen als CeritaProject op je beginscherm staat. Zo doe je
        dat (je blijft gewoon ingelogd):
      </p>
      <ol className="space-y-1.5">
        {INSTALL_STEPS.ios.map((s, i) => (
          <li key={i} className="flex items-start gap-2 rounded-2xl bg-muted p-2">
            <span className="shrink-0">{s.emoji}</span>
            <span>{s.text}</span>
          </li>
        ))}
        <li className="flex items-start gap-2 rounded-2xl bg-muted p-2">
          <span className="shrink-0">🔔</span>
          <span>Open de app via het icoontje en zet daar meldingen aan.</span>
        </li>
      </ol>
    </div>
  );
}

export async function turnOnPush(userId: string): Promise<boolean> {
  try {
    const r = await enablePush(userId);
    (r === "registered" ? toast.success : toast)(pushMessage(r));
    return r === "registered";
  } catch {
    toast.error("Meldingen aanzetten lukte niet. Probeer het via Profiel → Meldingen.");
    return false;
  }
}

/**
 * The small question after a chat request or a group post. Mounted once in the app shell; only
 * shows when this device has no notifications yet and the member did not say "Later" lately.
 */
export function PushNudge() {
  const { data: me } = useMe();
  const [reason, setReason] = useState<PushAskReason | null>(null);
  // The text stays while the dialog closes: the dialog itself stays mounted (unmounting an open
  // dialog leaves the whole app untappable).
  const [lastReason, setLastReason] = useState<PushAskReason>("chat");
  const [mode, setMode] = useState<PushAskMode>("button");
  useEffect(() => {
    const on = (e: Event) => {
      const r = (e as CustomEvent<PushAskReason>).detail;
      if (!mayAskNow()) return;
      void pushAllowed().then((allowed) => {
        if (allowed) return;
        countAsk();
        setMode(currentPushMode());
        // A moment later, so the toast of what they just did is seen first.
        setTimeout(() => {
          setLastReason(r);
          setReason(r);
        }, 1200);
      });
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  if (!me) return null;
  const text = PUSH_ASK_TEXT[reason ?? lastReason];
  const close = (later: boolean) => {
    if (later) snoozePush();
    setReason(null);
  };
  const no = () => {
    declinePush();
    setReason(null);
    toast(
      "Prima, we vragen het niet meer. Je kunt meldingen altijd aanzetten in Profiel → Meldingen.",
    );
  };
  return (
    <Dialog open={!!reason} onOpenChange={(o) => !o && close(true)}>
      <DialogContent className="max-h-[90dvh] max-w-sm overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-xl">🔔 {text.title}</DialogTitle>
          {mode === "button" && <DialogDescription>{text.body}</DialogDescription>}
        </DialogHeader>
        {mode === "homescreen" ? (
          <>
            <HomeScreenPushSteps />
            <Button className="rounded-full" onClick={() => close(true)}>
              Doe ik zo
            </Button>
          </>
        ) : (
          <>
            <PushWhatYouGet />
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 rounded-full" onClick={() => close(true)}>
                Later
              </Button>
              <Button
                className="flex-1 rounded-full"
                onClick={() => void turnOnPush(me.user.id).then((ok) => close(!ok))}
              >
                Ja, zet aan
              </Button>
            </div>
            <button type="button" onClick={no} className="text-xs text-muted-foreground underline">
              Nee, liever niet
            </button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
