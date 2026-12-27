import { useQuery } from "@tanstack/react-query";
import { timeoutKey, visibleResponses, warningKey, warningVisible } from "@/lib/notice-seen";
import { useSeen } from "@/lib/use-seen";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";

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
    refetchInterval: 15000,
    queryFn: async () => {
      const uid = me?.user.id;
      if (!uid) return { warning: null, timeout: null, responses: [] };
      const [w, t, r] = await Promise.all([
        supabase
          .from("member_warnings")
          .select("message, created_at")
          .order("created_at", { ascending: false })
          .limit(1),
        supabase
          .from("member_timeouts")
          .select("until, reason")
          .gt("until", new Date().toISOString())
          .order("until", { ascending: false })
          .limit(1),
        supabase
          .from("reports")
          .select("id, reason, response, status, responded_at")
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
