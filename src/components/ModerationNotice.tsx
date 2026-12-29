import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { timeoutKey, visibleResponses, warningKey, warningVisible } from "@/lib/notice-seen";
import { useSeen } from "@/lib/use-seen";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { POLL } from "@/lib/data-saver";

/**
 * Answers to your reports, a warning or an active time-out from the admins. Answers and warnings stay
 * until you tap "Oké, gezien" (answers also go away by themselves after two weeks); a time-out too,
 * though it keeps applying until it ends.
 */
export function ModerationNotice() {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const { seen, dismiss } = useSeen(uid);
  const { data } = useQuery({
    queryKey: ["moderation", me?.user.id],
    enabled: !!me?.user,
    refetchInterval: POLL.notices,
    queryFn: async () => {
      const uid = me?.user.id;
      if (!uid) return { warning: null, timeout: null, responses: [] };
      const [w, t, r] = await Promise.all([
        supabase
          .from("member_warnings")
          .select("message, created_at")
          // Only mine: staff may read everyone's warnings, which must not show up on their Home.
          .eq("member_id", uid)
          .order("created_at", { ascending: false })
          .limit(1),
        supabase
          .from("member_timeouts")
          .select("until, reason")
          .eq("member_id", uid)
          .gt("until", new Date().toISOString())
          .order("until", { ascending: false })
          .limit(1),
        supabase
          .from("reports")
          .select("*")
          .eq("reporter_id", uid)
          .not("responded_at", "is", null)
          .order("responded_at", { ascending: false })
          .limit(5),
      ]);
      return {
        warning: w.data?.[0] ?? null,
        timeout: t.data?.[0] ?? null,
        responses: r.data ?? [],
      };
    },
  });
  const responses = visibleResponses(data?.responses ?? [], seen);
  const showWarning = warningVisible(data?.warning ?? null, seen);
  const timeout = data?.timeout && !seen.has(timeoutKey(data.timeout.until)) ? data.timeout : null;
  if (!showWarning && !timeout && !responses.length) return null;
  const okButton = (key: string) => (
    <button
      onClick={() => dismiss(key)}
      className="mt-3 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground active:scale-95"
    >
      Oké, gezien
    </button>
  );
  return (
    <div className="space-y-2">
      {responses.map((r) => (
        <article key={r.id} className="rounded-3xl border border-border bg-card p-4 text-sm">
          <h2 className="text-sm font-bold">
            {r.status === "afgewezen" ? "Je melding is afgekeurd" : "Antwoord op je melding"}
          </h2>
          <p className="mt-1 break-words text-xs text-muted-foreground">Je melding: {r.reason}</p>
          <p className="mt-2 whitespace-pre-wrap break-words">{r.response}</p>
          {r.responded_at && (
            <p className="mt-2 text-xs text-muted-foreground">
              {new Date(r.responded_at).toLocaleString("nl-NL")}
            </p>
          )}
          <ReportNote
            id={r.id}
            sent={(r as { reporter_note_at?: string | null }).reporter_note_at ?? null}
          />
          {okButton(r.id)}
        </article>
      ))}
      {timeout && (
        <div className="rounded-3xl border-2 border-ink bg-card p-4 text-sm shadow-hard">
          <p className="font-extrabold">⏸️ Je hebt een time-out</p>
          <p className="mt-1">
            Tot {new Date(timeout.until).toLocaleString("nl-NL")} kun je niet in de groepschats en
            privéchats. De rest van de app kun je gewoon gebruiken.
            {timeout.reason ? ` Reden: ${timeout.reason}` : ""}
          </p>
          {okButton(timeoutKey(timeout.until))}
        </div>
      )}
      {showWarning && data?.warning && (
        <div className="rounded-3xl border-2 border-ink bg-card p-4 text-sm shadow-hard">
          <p className="font-extrabold">⚠️ Bericht van de beheerders</p>
          <p className="mt-1">{data.warning.message}</p>
          {okButton(warningKey(data.warning.created_at))}
        </div>
      )}
    </div>
  );
}

/**
 * "Meer vertellen": the reporter adds what happened to their own report (update-117), for example
 * when staff asked a question. It goes back to the open inbox with the note.
 */
function ReportNote({ id, sent }: { id: string; sent: string | null }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    const { error } = await supabase.rpc(
      "add_report_note" as never,
      { _report: id, _note: text.trim() } as never,
    );
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success("Verstuurd. Een beheerder leest het.");
    setOpen(false);
    setText("");
    void qc.invalidateQueries({ queryKey: ["moderation"] });
  }
  return (
    <div className="mt-3">
      {sent && !open && (
        <p className="text-xs text-muted-foreground">
          ✓ Je aanvulling is verstuurd ({new Date(sent).toLocaleString("nl-NL")}).
        </p>
      )}
      {open ? (
        <div className="space-y-2">
          <textarea
            value={text}
            maxLength={1000}
            rows={3}
            onChange={(e) => setText(e.target.value)}
            placeholder="Vertel wat er gebeurde of beantwoord de vraag…"
            className="w-full rounded-2xl border border-border bg-background p-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              onClick={() => setOpen(false)}
              className="rounded-full bg-muted px-4 py-1.5 text-xs font-semibold"
            >
              Annuleren
            </button>
            <button
              disabled={busy || text.trim().length < 2}
              onClick={() => void send()}
              className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              Versturen
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="mt-1 rounded-full border border-border px-4 py-1.5 text-xs font-semibold"
        >
          💬 {sent ? "Nog iets vertellen" : "Meer vertellen of antwoorden"}
        </button>
      )}
    </div>
  );
}
