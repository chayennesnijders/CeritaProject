import { useState } from "react";

/**
 * TW (triggerwaarschuwing): the text of a care signal stays hidden until you choose to read it,
 * because it can be about self-harm, suicide or something else heavy.
 */
export function TriggerText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  if (open)
    return (
      <div className="space-y-1">
        <p className="whitespace-pre-wrap rounded-xl bg-card p-2">"{text}"</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-semibold underline"
        >
          Verberg weer
        </button>
      </div>
    );
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="block w-full rounded-xl border-2 border-dashed border-destructive/50 bg-card p-2 text-left"
    >
      <span className="mr-2 rounded-full bg-destructive px-2 py-0.5 text-[11px] font-bold text-destructive-foreground">
        TW
      </span>
      <span className="text-sm font-semibold">Triggerwaarschuwing</span>
      <span className="mt-1 block text-xs text-muted-foreground">
        Dit bericht kan gaan over zelfbeschadiging, zelfmoord of iets anders heftigs. Lees het als
        je er nu ruimte voor hebt. Tik om te lezen.
      </span>
    </button>
  );
}
