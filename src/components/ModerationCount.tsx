import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { moderationSummary, type ModerationCount } from "@/lib/report-actions";

/** Per member how often they were reported, warned and given a time-out (update-137, staff only). */
export function useModerationCounts(ids: (string | null | undefined)[]) {
  const members = [...new Set(ids.filter(Boolean))].sort() as string[];
  return useQuery({
    queryKey: ["moderation-counts", members.join(",")],
    enabled: members.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "member_moderation_counts" as never,
        { _members: members } as never,
      );
      if (error) return {} as Record<string, ModerationCount>;
      return Object.fromEntries(
        ((data ?? []) as unknown as ({ member_id: string } & ModerationCount)[]).map((r) => [
          r.member_id,
          { reports: r.reports, warnings: r.warnings, timeouts: r.timeouts },
        ]),
      ) as Record<string, ModerationCount>;
    },
  });
}

export function ModerationBadge({
  count,
  name,
}: {
  count?: ModerationCount | undefined;
  name?: string | undefined;
}) {
  const s = moderationSummary(count);
  if (!s) return null;
  return (
    <p
      className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${s.serious ? "bg-destructive text-destructive-foreground" : "bg-muted"}`}
    >
      {s.serious ? "⚠️ " : "📋 "}
      {name ? `${name}: ` : ""}
      {s.text}
    </p>
  );
}
