import { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { NOT_A_PEER_REASON, SEXUAL_REASON } from "@/lib/report-actions";

/** Reports with these reasons go to the top of the inbox (urgentReport). */
export const NOT_A_PEER = NOT_A_PEER_REASON;
const QUICK = [
  SEXUAL_REASON,
  "Gemeen of kwetsend",
  "Pesten",
  "Ongepast",
  NOT_A_PEER,
  "Vraagt om mijn nummer, foto's of afspreken",
  "Spam",
  "Ik maak me zorgen om iemand",
];

export type ReportMessageOption = { id: string; body: string };

/** The reason as staff read it: the chosen kind, then what happened in the member's own words. */
export function reportText(kind: string, story: string): string {
  const k = kind.trim();
  const t = story.trim();
  if (k && t) return `${k} — ${t}`;
  return k || t;
}

/**
 * In-app "why are you reporting this?" (native prompt() can be blocked in app views and looks
 * scary). `ask(title)` opens it and resolves with the reason, or null when cancelled. When
 * reporting a person, `askAbout(title, messages)` also lets the member point at the message it is
 * about, so staff know what happened.
 */
export function useReportReason() {
  const [title, setTitle] = useState<string | null>(null);
  const [kind, setKind] = useState("");
  const [story, setStory] = useState("");
  const [msgs, setMsgs] = useState<ReportMessageOption[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const done = useRef<((r: { reason: string; messageId: string | null } | null) => void) | null>(
    null,
  );

  function open(t: string, options: ReportMessageOption[]) {
    setTitle(t);
    setKind("");
    setStory("");
    setMsgs(options);
    setPicked(null);
    return new Promise<{ reason: string; messageId: string | null } | null>((resolve) => {
      done.current = resolve;
    });
  }
  const ask = async (t: string) => (await open(t, []))?.reason ?? null;
  const askAbout = (t: string, options: ReportMessageOption[]) => open(t, options);
  function finish(r: { reason: string; messageId: string | null } | null) {
    done.current?.(r);
    done.current = null;
    setTitle(null);
  }
  const reason = reportText(kind, story);
  // Reporting a person needs a few words of what happened, so staff do not have to guess.
  const needsStory = msgs.length > 0 && !story.trim();

  const dialog = (
    <Dialog open={title !== null} onOpenChange={(o) => !o && finish(null)}>
      <DialogContent className="max-h-[90dvh] max-w-sm overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>🚩 {title}</DialogTitle>
          <DialogDescription>
            Een beheerder kijkt ernaar. De ander ziet niet dat jij het hebt gemeld.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setKind(kind === q ? "" : q)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${kind === q ? "bg-primary text-primary-foreground" : "bg-muted"}`}
            >
              {q}
            </button>
          ))}
        </div>
        {msgs.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-sm font-semibold">Over welk bericht gaat het? (mag je overslaan)</p>
            <div className="max-h-48 space-y-1.5 overflow-y-auto">
              {msgs.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPicked(picked === m.id ? null : m.id)}
                  className={`block w-full rounded-2xl p-2 text-left text-xs ${picked === m.id ? "bg-primary text-primary-foreground" : "bg-muted"}`}
                >
                  "{m.body.slice(0, 140)}
                  {m.body.length > 140 ? "…" : ""}"
                </button>
              ))}
            </div>
          </div>
        )}
        <Textarea
          value={story}
          maxLength={500}
          rows={3}
          onChange={(e) => setStory(e.target.value)}
          placeholder={
            msgs.length
              ? "Wat is er gebeurd? Vertel het kort…"
              : "Wil je er iets over vertellen? (mag)"
          }
          className="rounded-2xl"
        />
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1 rounded-full" onClick={() => finish(null)}>
            Annuleren
          </Button>
          <Button
            disabled={!reason || needsStory}
            className="flex-1 rounded-full"
            onClick={() => finish({ reason, messageId: picked })}
          >
            Melden
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
  return { ask, askAbout, dialog };
}
