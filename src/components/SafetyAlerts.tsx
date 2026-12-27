import { memberBand } from "@/lib/member-band";
import { TriggerText } from "@/components/TriggerText";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { HelpLines } from "@/components/HelpLines";
import { Button } from "@/components/ui/button";
import { CareAlerts, useCareAlerts } from "@/components/CareAlerts";
import { MemberProfileDialog } from "@/components/MemberProfileDialog";
import { UserAvatar } from "@/components/UserAvatar";
import { useState } from "react";

/** "Account van 3 dagen oud": how new an account is matters most for these signals. */
function accountAge(createdAt: string): string {
  const days = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000);
  if (days < 1) return "account van vandaag";
  if (days === 1) return "account van 1 dag oud";
  if (days < 60) return `account van ${days} dagen oud`;
  return `lid sinds ${new Date(createdAt).toLocaleDateString("nl-NL", { month: "long", year: "numeric" })}`;
}

const SOURCE: Record<string, string> = {
  post: "Bericht in een groep",
  comment: "Reactie in een groep",
  dm: "Privégesprek",
  vraag: "Anonieme vraag",
  account: "Account",
};

/** What kind of signal: worry about someone, or someone who may be a risk to young people. */
const KIND: Record<string, { label: string; what: string }> = {
  zorg: {
    label: "🆘 Zorgsignaal",
    what: "Iemand schreef iets over zelfmoord of zichzelf pijn doen.",
  },
  contact: {
    label: "🛑 Vraagt jongeren om contact",
    what: "Dit account vroeg minderjarigen meerdere keren om een nummer, andere app, foto's, een afspraak of geheimhouding. Bekijk het gesprek, overweeg een time-out en ga na of dit wel een leeftijdsgenoot is.",
  },
  "nieuw-account": {
    label: "👀 Nieuw account, veel verzoeken",
    what: "Een account van minder dan een week oud stuurde veel chatverzoeken aan 13–15-jarigen. Kijk of het profiel klopt.",
  },
};

/** Beheer → Inbox: open care signals (words about suicide or self-harm), so an admin can reach out. */
export function SafetyAlerts() {
  // Until update-111 runs, care_alerts() is missing: then care signals stay in the old list.
  const { data: care, isLoading } = useCareAlerts();
  const careReady = isLoading || care != null;
  return (
    <>
      <CareAlerts forAdmin />
      <OtherSafetyAlerts includeCare={!careReady} />
    </>
  );
}

/** Safety signals that are not care signals (contact requests, new accounts): staff only. */
function OtherSafetyAlerts({ includeCare }: { includeCare: boolean }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [profileOf, setProfileOf] = useState<string | null>(null);
  const { data } = useQuery({
    queryKey: ["safety-alerts", includeCare],
    refetchInterval: 60_000,
    queryFn: async () => {
      let q = supabase.from("safety_alerts").select("*").eq("status", "open");
      if (!includeCare) q = q.neq("kind", "zorg");
      const { data: rows, error } = await q.order("created_at", { ascending: false });
      if (error)
        return {
          rows: [],
          people: {} as Record<
            string,
            {
              display_name: string;
              age_group: string;
              birthdate: string | null;
              is_parent: boolean;
              username?: string | null;
              avatar_url?: string | null;
              bio?: string | null;
              created_at?: string;
            }
          >,
        };
      const ids = [...new Set((rows ?? []).map((r) => r.author_id).filter(Boolean))] as string[];
      const { data: people } = ids.length
        ? await supabase
            .from("profiles")
            .select(
              "id, display_name, age_group, birthdate, is_parent, username, avatar_url, bio, created_at",
            )
            .in("id", ids)
        : { data: [] };
      return { rows: rows ?? [], people: Object.fromEntries((people ?? []).map((p) => [p.id, p])) };
    },
  });
  const rows = data?.rows ?? [];
  if (rows.length === 0) return null;

  async function handled(id: string) {
    const { error } = await supabase
      .from("safety_alerts")
      .update({
        status: "afgehandeld",
        handled_by: me?.user.id ?? null,
        handled_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) toast.error(error.message);
    else toast.success("Afgehandeld 💛");
    qc.invalidateQueries({ queryKey: ["safety-alerts"] });
    qc.invalidateQueries({ queryKey: ["admin-news"] });
  }

  return (
    <section className="space-y-3 rounded-3xl border-2 border-destructive bg-card p-5 shadow-soft">
      <h2 className="text-lg">🛑 Veiligheidssignalen ({rows.length})</h2>
      <p className="text-xs text-muted-foreground">
        Accounts die jongeren om contact vragen of opvallend veel chatverzoeken sturen. Bekijk het
        gesprek en het profiel. Alleen beheerders en moderators zien dit, coaches niet.
      </p>
      {rows.map((a) => {
        const who = a.author_id ? data?.people[a.author_id] : undefined;
        return (
          <div key={a.id} className="space-y-2 rounded-2xl bg-muted p-3 text-sm">
            {a.kind && a.kind !== "zorg" && KIND[a.kind] && (
              <div className="rounded-xl bg-destructive/10 p-2 text-xs">
                <p className="font-bold">{KIND[a.kind]!.label}</p>
                <p>{KIND[a.kind]!.what}</p>
              </div>
            )}
            <p className="text-xs font-semibold text-muted-foreground">
              {SOURCE[a.source] ?? a.source} ·{" "}
              {new Date(a.created_at).toLocaleString("nl-NL", {
                timeZone: "Europe/Amsterdam",
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
            {who && a.author_id ? (
              <button
                type="button"
                onClick={() => setProfileOf(a.author_id)}
                className="flex w-full items-center gap-3 rounded-xl bg-card p-2 text-left active:scale-[0.99]"
              >
                <UserAvatar
                  path={who.avatar_url}
                  name={who.display_name}
                  size="size-11"
                  userId={a.author_id}
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {who.display_name}
                    {who.age_group && (
                      <span className="ml-1 rounded-full bg-muted px-1.5 text-[10px]">
                        {memberBand(who)}
                      </span>
                    )}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {who.username ? `@${who.username} · ` : ""}
                    {who.created_at ? accountAge(who.created_at) : ""}
                  </span>
                  {who.bio && (
                    <span className="mt-0.5 line-clamp-2 block text-xs">"{who.bio}"</span>
                  )}
                </span>
                <span className="shrink-0 text-xs font-semibold underline">Profiel</span>
              </button>
            ) : (
              <p className="font-semibold">{who?.display_name ?? "Lid"}</p>
            )}
            {a.kind === "zorg" ? (
              <TriggerText text={a.excerpt} />
            ) : (
              <p className="whitespace-pre-wrap rounded-xl bg-card p-2">"{a.excerpt}"</p>
            )}
            <Button size="sm" className="rounded-full" onClick={() => handled(a.id)}>
              ✓ Ik heb contact gezocht / afgehandeld
            </Button>
          </div>
        );
      })}
      <MemberProfileDialog userId={profileOf} onClose={() => setProfileOf(null)} />
      <details className="text-xs">
        <summary className="cursor-pointer font-semibold">Hulpnummers om door te geven</summary>
        <div className="mt-2">
          <HelpLines compact />
        </div>
      </details>
    </section>
  );
}
