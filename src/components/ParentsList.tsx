import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { MemberProfileDialog } from "@/components/MemberProfileDialog";

type ParentRow = {
  id: string;
  name: string | null;
  email: string | null;
  created_at: string;
  young: boolean;
  last_active: string | null;
};

const date = (d: string) =>
  new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("nl-NL", {
    day: "numeric",
    month: "short",
  });

/**
 * Beheer → Ouderportaal: who signed up as a parent (admin_parents, update-102). Only name, e-mail,
 * sign-up date and last day they opened the app; never what they did in the portal.
 */
export function ParentsList() {
  const [open, setOpen] = useState(false);
  const [member, setMember] = useState<string | null>(null);
  const { data, isError } = useQuery({
    queryKey: ["admin-parents"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_parents" as never);
      if (error) throw error;
      return (data ?? []) as unknown as ParentRow[];
    },
  });
  const parents = data ?? [];
  const shown = open ? parents : parents.slice(0, 10);

  return (
    <section className="space-y-2 rounded-3xl bg-card p-5 shadow-soft">
      <h3 className="font-semibold">🙋 Aangemelde ouders {data && `(${parents.length})`}</h3>
      {isError ? (
        <p className="text-sm text-muted-foreground">
          Plak update-102 in Supabase → SQL Editor en klik Run om de lijst te zien.
        </p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Lijst ophalen…</p>
      ) : parents.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nog geen ouders aangemeld.</p>
      ) : (
        <>
          <ul className="divide-y">
            {shown.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => setMember(p.id)}
                  className="flex w-full items-baseline justify-between gap-2 py-2 text-left text-sm"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {p.name || "Zonder naam"}
                      {p.young && (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          · jongere die ook ouder is
                        </span>
                      )}
                    </span>
                    {p.email && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {p.email}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-right text-xs text-muted-foreground">
                    sinds {date(p.created_at)}
                    <br />
                    {p.last_active ? `laatst ${date(p.last_active)}` : "app nog niet geopend"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {parents.length > 10 && (
            <button
              onClick={() => setOpen((v) => !v)}
              className="text-xs font-semibold text-primary"
            >
              {open ? "Toon minder" : `Toon alle ${parents.length}`}
            </button>
          )}
          <p className="text-[11px] text-muted-foreground">
            Je ziet wie er is, nooit wat iemand in het ouderportaal deed.
          </p>
        </>
      )}
      <MemberProfileDialog userId={member} onClose={() => setMember(null)} />
    </section>
  );
}
