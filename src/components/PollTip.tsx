import { useEffect, useState } from "react";
import { PollDialog } from "@/components/chat-extras/polls";
import { pollIdeasFor, showPollTip } from "@/lib/polls";

const hiddenKey = (groupId: string) => `cerita-poll-tip-${groupId}`;

/**
 * In a group without a poll this week: a small row with three ready poll ideas (changing daily)
 * and 'Zelf maken'. A poll gets a quiet group talking without anyone having to write much.
 * Put away for a week with ✕.
 */
export function PollTip({
  groupId,
  lastPollAt,
  day,
  onCreated,
}: {
  groupId: string;
  lastPollAt: string | null;
  day: string;
  onCreated: () => void;
}) {
  const [hidden, setHidden] = useState(true);
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState<{ question: string; options: string[] } | null>(null);
  useEffect(() => {
    let hiddenAt: string | null = null;
    try {
      hiddenAt = localStorage.getItem(hiddenKey(groupId));
    } catch {
      /* shows again */
    }
    setHidden(!showPollTip({ lastPollAt, hiddenAt, now: Date.now() }));
  }, [groupId, lastPollAt]);

  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(hiddenKey(groupId), String(Date.now()));
    } catch {
      /* not remembered */
    }
  };
  const start = (p: { question: string; options: string[] } | null) => {
    setPreset(p);
    setOpen(true);
  };

  return (
    <>
      {!hidden && (
        <div className="mb-2 rounded-2xl bg-secondary/70 p-2.5 text-secondary-foreground animate-in fade-in">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold">📊 Stel de groep een vraag</p>
            <button
              type="button"
              onClick={hide}
              aria-label="Weg voor een week"
              className="px-1 text-xs"
            >
              ✕
            </button>
          </div>
          <div className="-mx-1 mt-1.5 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
            {pollIdeasFor(day).map((p) => (
              <button
                key={p.question}
                type="button"
                onClick={() => start(p)}
                className="shrink-0 rounded-full bg-card px-3 py-1.5 text-xs font-semibold shadow-soft active:scale-95"
              >
                {p.question}
              </button>
            ))}
            <button
              type="button"
              onClick={() => start(null)}
              className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground active:scale-95"
            >
              ✏️ Zelf maken
            </button>
          </div>
        </div>
      )}
      <PollDialog
        groupId={groupId}
        open={open}
        onOpenChange={setOpen}
        preset={preset}
        onCreated={() => {
          hide();
          onCreated();
        }}
      />
    </>
  );
}
