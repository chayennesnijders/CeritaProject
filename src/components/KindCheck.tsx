import { useRef, useState } from "react";
import { Riti } from "@/components/Riti";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { isMean } from "@/lib/kindness";
import {
  contactRisks,
  OFF_APP_BLOCKED,
  offAppShare,
  SENDER_NOTE,
  type ContactRisk,
} from "@/lib/contact-safety";

/**
 * "Eerst even nadenken": before a message with mean words goes out, Riti asks whether you are sure.
 * `confirmKind(text)` resolves true to send, false to change it. Mean words are hidden anyway.
 */
export function useKindCheck() {
  const [open, setOpen] = useState(false);
  // Besides mean words, also personal details (number, other app, photos, meeting, secrets).
  const [risks, setRisks] = useState<ContactRisk[]>([]);
  // Contact details where young people under 18 read along cannot be sent at all (update-141).
  const [blocked, setBlocked] = useState(false);
  const answer = useRef<((send: boolean) => void) | null>(null);

  function confirmKind(text: string, opts?: { minorsHere?: boolean }) {
    const stop = !!opts?.minorsHere && offAppShare(text);
    const found = isMean(text) ? [] : contactRisks(text);
    if (!stop && !isMean(text) && found.length === 0) return Promise.resolve(true);
    setBlocked(stop);
    setRisks(found);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      answer.current = resolve;
    });
  }
  function done(send: boolean) {
    setOpen(false);
    answer.current?.(send);
    answer.current = null;
  }

  const dialog = (
    <AlertDialog open={open} onOpenChange={(o) => !o && done(false)}>
      <AlertDialogContent className="max-w-sm rounded-3xl">
        <div className="flex justify-center">
          <Riti size={110} expression="denkend" />
        </div>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-center">
            {blocked
              ? "Dit kan hier niet 🛟"
              : risks.length
                ? "Even opletten 🛟"
                : "Weet je zeker dat je dit wilt sturen?"}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center">
            {blocked ? (
              <>{OFF_APP_BLOCKED}</>
            ) : risks.length ? (
              <>
                {risks.map((r) => SENDER_NOTE[r]).join(" ")} Deel nooit je nummer, adres, school of
                foto&apos;s met iemand die je alleen van internet kent. Je weet nooit zeker wie er
                echt achter een account zit.
              </>
            ) : (
              <>
                Er staan woorden in die iemand pijn kunnen doen. Die worden verborgen met ✱✱✱.
                Misschien kun je het ook anders zeggen? 💛
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-col">
          <Button className="w-full rounded-full" onClick={() => done(false)}>
            Ik pas het aan
          </Button>
          {!blocked && (
            <Button variant="outline" className="w-full rounded-full" onClick={() => done(true)}>
              Toch sturen
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { confirmKind, dialog };
}
