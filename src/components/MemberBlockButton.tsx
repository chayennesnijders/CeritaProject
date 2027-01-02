import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

/**
 * Block a member from the group chats and private chats until staff lift it (update-139), with a
 * confirmation inside the app. The rest of the app stays open for them.
 */
export function MemberBlockButton({
  memberId,
  name,
}: {
  memberId: string;
  name?: string | undefined;
}) {
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const who = name ?? "Dit lid";
  const { data: blocked } = useQuery({
    queryKey: ["member-blocks", "one", memberId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("member_blocks" as never)
        .select("member_id")
        .eq("member_id" as never, memberId as never)
        .maybeSingle();
      return !error && !!data;
    },
  });
  async function set(on: boolean) {
    setBusy(true);
    const { error } = on
      ? await supabase.rpc(
          "staff_block_member" as never,
          { _member: memberId, _reason: "Beheer" } as never,
        )
      : await supabase.rpc("staff_unblock_member" as never, { _member: memberId } as never);
    setBusy(false);
    if (error) {
      toast.error(
        error.message.includes("function") ? "Plak eerst update-139 in Supabase." : error.message,
      );
      return;
    }
    setAsking(false);
    await qc.invalidateQueries({ queryKey: ["member-blocks"] });
    toast.success(on ? `${who} is geblokkeerd voor de chats.` : "Blokkade opgeheven");
  }
  if (blocked)
    return (
      <Button
        size="sm"
        variant="outline"
        className="rounded-full"
        disabled={busy}
        onClick={() => void set(false)}
      >
        🚫 Geblokkeerd · opheffen
      </Button>
    );
  if (!asking)
    return (
      <Button
        size="sm"
        variant="destructive"
        className="rounded-full"
        onClick={() => setAsking(true)}
      >
        🚫 Blokkeren van de chats
      </Button>
    );
  return (
    <div className="w-full space-y-2 rounded-xl border-2 border-destructive p-2 text-xs">
      <p>
        {who} blokkeren? Diegene kan dan niet meer in groepschats en privéchats tot jij de blokkade
        opheft. De rest van de app blijft werken.
      </p>
      <div className="flex gap-2">
        <Button size="sm" variant="destructive" disabled={busy} onClick={() => void set(true)}>
          {busy ? "Bezig…" : "Ja, blokkeren"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>
          Annuleren
        </Button>
      </div>
    </div>
  );
}
