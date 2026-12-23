import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { looseDb } from "@/lib/loose-db";
import { listStamp } from "@/lib/chat-dates";

type Report = {
  id: string;
  reason: string;
  created_at: string;
  topic_id: string;
  reply_id: string | null;
  kind: "topic" | "reply";
  topic_title: string | null;
  body: string | null;
  author_id: string;
  author_name: string | null;
  anonymous: boolean;
  hidden: boolean;
  banned: boolean;
  reporter_name: string | null;
};
type Stats = { topics_7_days: number; replies_7_days: number; open_reports: number };

/** Beheer → Ouderportaal → Ouderforum: totals and open reports (hide, block, handled). */
export function ForumAdmin() {
  const qc = useQueryClient();
  const { data, isError } = useQuery({
    queryKey: ["admin-forum"],
    retry: false,
    queryFn: async () => {
      const [s, r] = await Promise.all([
        looseDb.rpc("admin_forum_stats"),
        looseDb.rpc("admin_forum_reports"),
      ]);
      if (s.error || r.error) throw new Error("not installed");
      return { stats: s.data as Stats, reports: (r.data as Report[] | null) ?? [] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-forum"] });

  async function run(fn: string, args: object, ok: string) {
    const { error } = await looseDb.rpc(fn, args);
    if (error) return void toast.error(error.message || "Dat lukte niet.");
    toast.success(ok);
    await refresh();
  }

  if (isError)
    return (
      <p className="rounded-3xl bg-card p-4 text-sm shadow-soft">
        💬 Het ouderforum is nog niet geïnstalleerd. Plak <b>update-107</b> in Supabase → SQL Editor
        en klik Run.
      </p>
    );
  if (!data) return null;

  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg">💬 Ouderforum</h2>
        <Link to="/forum" className="text-sm font-semibold text-primary underline">
          Open het forum
        </Link>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        {(
          [
            [data.stats.topics_7_days, "berichten", "7 dagen"],
            [data.stats.replies_7_days, "reacties", "7 dagen"],
            [data.stats.open_reports, "meldingen", "open"],
          ] as const
        ).map(([n, label, sub]) => (
          <div key={label} className="rounded-2xl bg-muted p-2">
            <p className="text-xl font-bold">{n}</p>
            <p className="text-xs font-semibold">{label}</p>
            <p className="text-[11px] text-muted-foreground">{sub}</p>
          </div>
        ))}
      </div>
      {data.reports.length === 0 ? (
        <p className="text-sm text-muted-foreground">Geen open meldingen.</p>
      ) : (
        <ul className="space-y-2">
          {data.reports.map((r) => (
            <li key={r.id} className="space-y-2 rounded-2xl border p-3 text-sm">
              <p className="text-xs text-muted-foreground">
                {r.kind === "topic" ? "Bericht" : "Reactie"} in{" "}
                <Link
                  to="/forum/$id"
                  params={{ id: r.topic_id }}
                  className="font-semibold underline"
                >
                  {r.topic_title ?? "(verwijderd)"}
                </Link>{" "}
                · gemeld door {r.reporter_name ?? "een ouder"} · {listStamp(r.created_at)}
              </p>
              {r.reason && <p className="rounded-xl bg-muted p-2 text-xs">Reden: {r.reason}</p>}
              <p className="whitespace-pre-wrap">{r.body}</p>
              <p className="text-xs text-muted-foreground">
                Geplaatst door <b>{r.author_name ?? "onbekend"}</b>
                {r.anonymous && " (anoniem voor andere ouders)"}
                {r.hidden && " · verborgen"}
                {r.banned && " · geblokkeerd voor het forum"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  className="rounded-full bg-muted px-3 py-1 text-xs font-semibold"
                  onClick={() =>
                    run(
                      "admin_forum_hide",
                      { _kind: r.kind, _id: r.reply_id ?? r.topic_id, _hidden: !r.hidden },
                      r.hidden ? "Weer zichtbaar." : "Verborgen voor andere ouders.",
                    )
                  }
                >
                  {r.hidden ? "Weer tonen" : "Verbergen"}
                </button>
                <button
                  type="button"
                  className="rounded-full bg-muted px-3 py-1 text-xs font-semibold"
                  onClick={() =>
                    run(
                      "admin_forum_ban",
                      { _user: r.author_id, _on: !r.banned },
                      r.banned ? "Mag weer op het forum." : "Geblokkeerd voor het forum.",
                    )
                  }
                >
                  {r.banned ? "Blokkade opheffen" : "Blokkeren voor het forum"}
                </button>
                <button
                  type="button"
                  className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
                  onClick={() =>
                    run("admin_forum_handle", { _report: r.id }, "Melding afgehandeld.")
                  }
                >
                  Afgehandeld
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
