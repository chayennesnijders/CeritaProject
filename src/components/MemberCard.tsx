import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { chatRequestError } from "@/lib/chat-request";
import { notifyChatRequest } from "@/lib/push.functions";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { askForPush } from "@/components/PushAsk";

/**
 * A group member's card, opened by tapping their name in a group chat: name, photo, bio and a
 * button to send a chat request. Row-level security and the conversation triggers stay the real
 * gate (own age band, blocks, new accounts), so the button only asks.
 */
export function MemberCard({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const qc = useQueryClient();
  const nav = useNavigate();
  const notify = useServerFn(notifyChatRequest);
  const [busy, setBusy] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["member-card", uid, userId],
    enabled: !!uid && !!userId,
    queryFn: async () => {
      const [a, b] = [uid!, userId!].sort();
      const [p, c] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url, bio, allow_messages")
          .eq("id", userId!)
          .maybeSingle(),
        supabase
          .from("conversations")
          .select("id, status, requested_by")
          .eq("user_a", a!)
          .eq("user_b", b!)
          .maybeSingle(),
      ]);
      return { profile: p.data, conv: c.data };
    },
  });
  const p = data?.profile;
  const conv = data?.conv;

  async function request() {
    if (!uid || !userId) return;
    const [a, b] = [uid, userId].sort();
    setBusy(true);
    const { data: created, error } = await supabase
      .from("conversations")
      .insert({ user_a: a!, user_b: b!, requested_by: uid })
      .select("id")
      .single();
    setBusy(false);
    if (error) {
      toast.error(
        error.hint === "nieuw-account" || error.code === "23505"
          ? chatRequestError(error)
          : "Je kunt deze persoon (nu) geen verzoek sturen.",
        { duration: 8000 },
      );
      return;
    }
    notify({ data: { convId: created.id } }).catch(() => {});
    askForPush("chat");
    toast.success("Verzoek verstuurd! Zodra de ander accepteert, kunnen jullie chatten.");
    void qc.invalidateQueries({ queryKey: ["member-card", uid, userId] });
    void qc.invalidateQueries({ queryKey: ["inbox", uid] });
  }

  return (
    <Dialog open={!!userId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm rounded-3xl">
        <DialogHeader>
          <DialogTitle className="sr-only">Profiel</DialogTitle>
          <DialogDescription className="sr-only">Profiel van een groepslid</DialogDescription>
        </DialogHeader>
        {isLoading || !data ? (
          <p className="text-sm text-muted-foreground">Even laden…</p>
        ) : !p ? (
          <p className="text-sm">Dit profiel kun je niet bekijken.</p>
        ) : (
          <div className="space-y-4 text-center">
            <div className="flex flex-col items-center gap-2">
              <UserAvatar path={p.avatar_url} name={p.display_name} size="size-20" userId={p.id} />
              <div>
                <p className="font-display text-xl">{p.display_name}</p>
                {p.username && <p className="text-xs text-muted-foreground">@{p.username}</p>}
              </div>
            </div>
            {p.bio && (
              <p className="whitespace-pre-wrap break-words rounded-2xl bg-muted p-3 text-sm">
                {p.bio}
              </p>
            )}
            {p.id === uid ? (
              <p className="text-xs text-muted-foreground">Dit ben jij 💛</p>
            ) : conv?.status === "accepted" ? (
              <Button
                className="w-full rounded-full"
                onClick={() => {
                  onClose();
                  void nav({ to: "/berichten/$id", params: { id: conv.id } });
                }}
              >
                💬 Naar jullie chat
              </Button>
            ) : conv ? (
              <p className="rounded-2xl bg-muted p-3 text-sm">
                {conv.requested_by === uid
                  ? "Je verzoek is verstuurd. Zodra de ander accepteert, kunnen jullie chatten."
                  : "Deze persoon heeft jou een verzoek gestuurd. Kijk bij Berichten."}
              </p>
            ) : p.allow_messages === false ? (
              <p className="text-xs text-muted-foreground">
                Deze persoon ontvangt nu geen chatverzoeken.
              </p>
            ) : (
              <Button
                className="w-full rounded-full"
                disabled={busy}
                onClick={() => void request()}
              >
                ✉️ Chatverzoek sturen
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
