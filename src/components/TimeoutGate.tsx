import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { activeTimeout, chatPause, timeoutUntilLabel } from "@/lib/timeout";

/** The member's own active time-out (they may read their own rows). */
export function useMyTimeout() {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const { data } = useQuery({
    queryKey: ["my-timeout", uid],
    enabled: !!uid && !me?.isAdmin,
    refetchInterval: 60_000,
    queryFn: async () => {
      const [t, b] = await Promise.all([
        supabase
          .from("member_timeouts")
          .select("until")
          .eq("member_id", uid!)
          .gt("until", new Date().toISOString()),
        // A block (update-139) is a time-out without an end; before update-139 this simply fails.
        supabase
          .from("member_blocks" as never)
          .select("member_id")
          .eq("member_id" as never, uid! as never)
          .maybeSingle(),
      ]);
      return chatPause(!b.error && !!b.data, activeTimeout(t.data ?? [], Date.now()));
    },
  });
  return data ?? null;
}

/** Group chats and private chats are closed during a time-out; the rest of the app stays open. */
export function TimeoutGate({ children }: { children: React.ReactNode }) {
  const pause = useMyTimeout();
  if (!pause) return <>{children}</>;
  return (
    <div className="mx-auto max-w-md space-y-3 pt-10 text-center">
      <p className="text-5xl">⏸️</p>
      <h1 className="text-2xl">Even pauze met chatten</h1>
      <p className="text-muted-foreground">
        {pause.kind === "blok" ? (
          <>Je kunt voorlopig niet in de groepschats en privéchats. Het team kijkt ernaar.</>
        ) : (
          <>
            Je hebt een time-out tot <b>{timeoutUntilLabel(pause.until)}</b>. Tot die tijd kun je
            niet in de groepschats en privéchats.
          </>
        )}{" "}
        Al het andere in de app kun je gewoon gebruiken: verhalen, je dagboek, je stemming, je
        huisdier en CeritaBuddy.
      </p>
      <p className="text-sm text-muted-foreground">
        Wil je erover praten of denk je dat het een vergissing is?{" "}
        <Link to="/contact" className="font-semibold text-primary underline">
          Stuur het team een bericht
        </Link>
        .
      </p>
      <Link
        to="/home"
        className="inline-block rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
      >
        Naar Home
      </Link>
    </div>
  );
}
