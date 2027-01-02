import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { POLL } from "@/lib/data-saver";
import { SEXUAL_REASON } from "@/lib/report-actions";
import { notifySeriousReport } from "@/lib/push.functions";

/** After a report about sexual messages the team gets one urgent push (update-141). */
export function afterReport(reason: string | null | undefined) {
  if (reason?.includes(SEXUAL_REASON)) void notifySeriousReport().catch(() => undefined);
}

export const reportsQueryOptions = (uid: string | undefined, closed = false) =>
  queryOptions({
    queryKey: ["report-inbox", uid, closed],
    enabled: !!uid,
    refetchInterval: POLL.reports,
    queryFn: async () => {
      const rows = [];
      for (let from = 0; ; from += 500) {
        let query = supabase
          .from("reports")
          .select(
            "*, reporter:profiles!reports_reporter_id_fkey(display_name), post:posts(body,author_id,group_id,attachment_path,attachment_name,attachment_type,is_hidden), message:direct_messages(body,sender_id)",
          )
          .order("created_at", { ascending: false })
          .order("id");
        query = closed ? query.neq("status", "open") : query.eq("status", "open");
        const { data, error } = await query.range(from, from + 499);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 500) break;
      }
      return rows;
    },
  });
/**
 * Report a person (the ⋯ menu in a chat), not one message. The reported member goes in reported_user
 * (update-80); before that update the report still arrives, with the name in the reason.
 */
export async function reportPerson(r: {
  reporter: string;
  person: string;
  reason: string;
  messageId?: string | null;
}) {
  const row = { reporter_id: r.reporter, reason: r.reason, message_id: r.messageId ?? null };
  const first = await supabase.from("reports").insert({ ...row, reported_user: r.person });
  if (!first.error) afterReport(r.reason);
  if (!first.error || first.error.code !== "PGRST204") return first;
  const second = await supabase.from("reports").insert(row);
  if (!second.error) afterReport(r.reason);
  return second;
}
