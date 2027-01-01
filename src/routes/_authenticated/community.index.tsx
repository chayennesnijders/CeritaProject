import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { celebrate } from "@/lib/celebrate";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Bell, BellOff, Archive, ArchiveRestore, Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe, bandLabel } from "@/lib/auth";
import {
  filterGroupList,
  GROUP_FILTER_KEY,
  GROUP_FILTERS,
  groupsByBand,
  isGroupFilter,
  otherBandGroups,
  visibleGroups,
  type GroupFilter,
} from "@/lib/groups";
import { useUnreadCounts } from "@/lib/unread";
import { GroupForm } from "@/components/GroupForm";

type TalkSearch = { verhaal?: string; titel?: string };

export const Route = createFileRoute("/_authenticated/community/")({
  // ?verhaal=…&titel=… comes from 'Praat erover in je groep' under a story.
  validateSearch: (s: Record<string, unknown>): TalkSearch => ({
    ...(typeof s["verhaal"] === "string" ? { verhaal: s["verhaal"] } : {}),
    ...(typeof s["titel"] === "string" ? { titel: s["titel"].slice(0, 80) } : {}),
  }),
  head: () => ({ meta: [{ title: "Community — CeritaProject" }, { name: "description", content: "Ontmoet je eigen leeftijdsgroep in de CeritaProject-community." }, { property: "og:title", content: "Community — CeritaProject" }, { property: "og:description", content: "Ontmoet je eigen leeftijdsgroep in de CeritaProject-community." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: CommunityPage,
});

function CommunityPage() {
  const { data: me } = useMe();
  const talk = Route.useSearch();
  const unread = useUnreadCounts();
  const uid = me?.user.id;
  const qc = useQueryClient();
  const [showArchived, setShowArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilterRaw] = useState<GroupFilter>(() => {
    try {
      const v = localStorage.getItem(GROUP_FILTER_KEY);
      return isGroupFilter(v) ? v : "alle";
    } catch {
      return "alle";
    }
  });
  const setFilter = (v: GroupFilter) => {
    setFilterRaw(v);
    try { localStorage.setItem(GROUP_FILTER_KEY, v); } catch { /* not remembered */ }
  };
  const navigate = useNavigate();
  const [showAllBands, setShowAllBandsRaw] = useState(() => {
    try { return localStorage.getItem("cerita-show-all-bands") === "1"; } catch { return false; }
  });
  const setShowAllBands = (v: boolean) => {
    setShowAllBandsRaw(v);
    try { localStorage.setItem("cerita-show-all-bands", v ? "1" : "0"); } catch { /* ignore */ }
  };

  // Openstaande groepsuitnodigingen voor mijzelf.
  const { data: invites = [] } = useQuery({
    queryKey: ["group-invites", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("group_invites")
        .select("id, group_id, group:groups(id, name, emoji, description), inviter:profiles!group_invites_inviter_id_fkey(display_name)")
        .eq("invitee_id", uid!).eq("status", "pending").order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["groups", uid],
    enabled: !!uid,
    queryFn: async () => {
      const [g, pr, mem] = await Promise.all([
        supabase.from("groups").select("*, group_members(count)").eq("is_archived", false).order("name"),
        supabase.from("group_prefs").select("group_id, muted, archived").eq("user_id", uid!),
        supabase.from("group_members").select("group_id").eq("user_id", uid!),
      ]);
      const prefs = Object.fromEntries((pr.data ?? []).map((x) => [x.group_id, x]));
      const mine = new Set((mem.data ?? []).map((x) => x.group_id));
      return { groups: g.data ?? [], prefs, mine };
    },
  });

  async function respondInvite(inviteId: string, accept: boolean) {
    const { data: res, error } = await supabase.rpc("respond_group_invite", { p_invite: inviteId, p_accept: accept });
    if (error || res !== "ok") toast.error(error ? "Dat lukte niet" : "Deze uitnodiging bestaat niet meer");
    else toast[accept ? "success" : "success"](accept ? "Je bent nu lid van de groep 🎉" : "Uitnodiging geweigerd");
    qc.invalidateQueries({ queryKey: ["group-invites", uid] });
    qc.invalidateQueries({ queryKey: ["groups", uid] });
  }

  async function createGroup(v: { name: string; description: string; emoji: string }) {
    const { data: id, error } = await supabase.rpc("create_group", { _name: v.name, _description: v.description, _emoji: v.emoji });
    if (error || !id) { toast.error(error?.message ?? "Groep maken lukte niet."); return; }
    setCreating(false);
    toast.success("Je groep is gemaakt! 🎉 Nodig anderen uit via de groep.");
    celebrate("groot");
    qc.invalidateQueries({ queryKey: ["groups", uid] });
    navigate({ to: "/community/$groupId", params: { groupId: id } });
  }

  async function setPref(groupId: string, patch: { muted?: boolean; archived?: boolean }) {
    const cur = data?.prefs[groupId];
    const { error } = await supabase.from("group_prefs").upsert({
      user_id: uid!, group_id: groupId,
      muted: patch.muted ?? cur?.muted ?? false, archived: patch.archived ?? cur?.archived ?? false,
    });
    if (error) toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["groups", uid] });
  }

  const all = data?.groups ?? [];
  const inBand = visibleGroups(all, { ageGroup: me?.profile?.age_group, isAdmin: me?.isAdmin, allBands: me?.inAllGroups });
  const others = otherBandGroups(all, { ageGroup: me?.profile?.age_group });
  const visible = showAllBands ? all : inBand;
  const unarchived = visible.filter((g) => !data?.prefs[g.id]?.archived);
  const groups = filterGroupList(unarchived, {
    filter,
    query,
    unread: unread.groups,
    mine: data?.mine ?? new Set<string>(),
  });
  const unreadGroups = unarchived.filter((g) => (unread.groups[g.id] ?? 0) > 0).length;
  const archived = visible.filter((g) => data?.prefs[g.id]?.archived);

  const row = (g: (typeof all)[number], isArchived: boolean) => (
    <div key={g.id} className={`flex items-center gap-4 rounded-3xl p-4 ${isArchived ? "bg-muted" : "bg-card shadow-soft"}`}>
      <Link to="/community/$groupId" params={{ groupId: g.id }} search={talk.titel ? { titel: talk.titel } : {}} className="flex min-w-0 flex-1 items-center gap-4">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-2xl">{g.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">{g.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{g.description}</p>
          {/* Small labels on their own line, so the group name stays readable. */}
          {(g.created_by === uid || data?.prefs[g.id]?.muted || me?.isAdmin) && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {g.created_by === uid && <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-semibold">⭐ jouw groep</span>}
              {data?.prefs[g.id]?.muted && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold">🔕 gedempt</span>}
              {(me?.isAdmin || me?.inAllGroups) && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold">{bandLabel(g.age_group)}</span>}
            </div>
          )}
        </div>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">{(g.group_members as unknown as { count: number }[])?.[0]?.count ?? 0} leden{unread.groups[g.id] ? <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-foreground">{unread.groups[g.id]}</span> : null}</span>
      </Link>
      <div className="flex flex-col gap-1">
        <button aria-label={data?.prefs[g.id]?.muted ? "Dempen uit" : "Dempen"} onClick={() => setPref(g.id, { muted: !data?.prefs[g.id]?.muted })} className="text-muted-foreground">
          {data?.prefs[g.id]?.muted ? <BellOff className="size-4" /> : <Bell className="size-4" />}
        </button>
        <button aria-label={isArchived ? "Uit archief" : "Archiveren"} onClick={() => setPref(g.id, { archived: !isArchived })} className="text-muted-foreground">
          {isArchived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="pt-2">
      <h1 className="text-3xl">Community</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {me?.profile?.birthdate ? `Groepen voor jouw leeftijd (${bandLabel(me.profile.age_group)})` : "Vul eerst je geboortedatum in op je profiel."}
      </p>
      {talk.titel && (
        <div className="mt-4 rounded-3xl bg-secondary p-4 text-sm text-secondary-foreground shadow-soft">
          💬 Kies een groep om te praten over <strong>"{talk.titel}"</strong>. Je bericht begint
          al voor je, je kunt het aanpassen of weghalen.
        </div>
      )}
      {invites.length > 0 && (
        <div className="mt-4 space-y-2">
          {invites.map((inv) => {
            const g = inv.group as { name: string; emoji: string } | null;
            const by = (inv.inviter as { display_name: string } | null)?.display_name ?? "Iemand";
            return (
              <div key={inv.id} className="rounded-3xl bg-secondary p-4 text-secondary-foreground shadow-soft">
                <p className="text-sm font-semibold">👋 {by} nodigt je uit voor {g?.emoji} {g?.name}</p>
                <div className="mt-2 flex gap-2">
                  <button onClick={() => respondInvite(inv.id, true)} className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground">Accepteren</button>
                  <button onClick={() => respondInvite(inv.id, false)} className="rounded-full bg-background px-4 py-1.5 text-xs font-semibold">Weigeren</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {me?.profile?.birthdate && (
        <button onClick={() => setCreating(true)}
          className="mt-4 flex w-full items-center gap-3 rounded-3xl border-2 border-dashed border-primary/40 p-4 text-left active:scale-[0.99]">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-2xl text-primary-foreground">➕</span>
          <span>
            <span className="block font-semibold">Maak je eigen groep</span>
            <span className="block text-xs text-muted-foreground">Over iets waar jij van houdt, voor leden van jouw leeftijd</span>
          </span>
        </button>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to="/vragen" className="rounded-3xl bg-card p-3 shadow-soft">
          <span className="block text-2xl">🎓</span>
          <span className="block text-sm font-semibold">Coaches</span>
          <span className="block text-[11px] text-muted-foreground">Chat of stel anoniem een vraag</span>
        </Link>
        <Link to="/agenda" className="rounded-3xl bg-card p-3 shadow-soft">
          <span className="block text-2xl">📅</span>
          <span className="block text-sm font-semibold">Agenda</span>
          <span className="block text-[11px] text-muted-foreground">Online meetups om mee te doen</span>
        </Link>
      </div>
      <GroupForm open={creating} onOpenChange={setCreating} onSubmit={createGroup} />
      <div className="mt-5 space-y-3">
        {isLoading && <p className="text-sm text-muted-foreground">Laden…</p>}
        {unarchived.length > 0 && (
          <div className="space-y-2">
            <label className="flex items-center gap-2 rounded-full bg-card px-4 py-2.5 shadow-soft">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Zoek een groep…"
                aria-label="Zoek een groep"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Zoeken wissen" className="text-muted-foreground">
                  <X className="size-4" />
                </button>
              )}
            </label>
            <div className="flex gap-2 overflow-x-auto pb-0.5">
              {GROUP_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ${filter === f.id ? "bg-primary text-primary-foreground" : "bg-card shadow-soft"}`}
                >
                  {f.label}
                  {f.id === "ongelezen" && unreadGroups > 0 ? ` · ${unreadGroups}` : ""}
                </button>
              ))}
            </div>
            {groups.length === 0 && (
              <p className="rounded-3xl bg-card p-4 text-center text-sm text-muted-foreground shadow-soft">
                {query
                  ? `Geen groep gevonden met "${query}".`
                  : filter === "ongelezen"
                    ? "Je hebt alles gelezen ✨"
                    : "Je zit nog in geen groep. Kies Alle en word ergens lid 👋"}
              </p>
            )}
          </div>
        )}
        {showAllBands && (
          <div className="flex items-center justify-between gap-3 rounded-3xl bg-secondary p-4 text-secondary-foreground shadow-soft">
            <p className="text-sm font-semibold">🛡️ Beheerweergave aan: je ziet nu alle leeftijdsgroepen door elkaar.</p>
            <button onClick={() => setShowAllBands(false)} className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
              Alleen de mijne
            </button>
          </div>
        )}
        {showAllBands ? (
          groupsByBand(groups).map(({ band, groups: rows }) => (
            <div key={band}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Leeftijdsgroep {bandLabel(band)}</p>
              <div className="space-y-3">{rows.map((g) => row(g, false))}</div>
            </div>
          ))
        ) : (
          groups.map((g) => row(g, false))
        )}
        {archived.length > 0 && (
          <div>
            <button onClick={() => setShowArchived(!showArchived)} className="text-sm text-primary">Gearchiveerd ({archived.length}) {showArchived ? "▴" : "▾"}</button>
            {showArchived && <div className="mt-2 space-y-3">{archived.map((g) => row(g, true))}</div>}
          </div>
        )}
        {me?.isAdmin && others.length > 0 && (
          <button onClick={() => setShowAllBands(!showAllBands)} className="block text-sm text-primary">
            {showAllBands ? "▴ Toon alleen mijn leeftijdsgroep" : `▾ Toon alle groepen (${others.length} andere) — alleen voor beheer`}
          </button>
        )}
      </div>
    </div>
  );
}
