import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Send, X, EyeOff, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { reportActionSchema } from "@/lib/report-actions";
import { reportsQueryOptions } from "@/lib/reports";
import { useMe } from "@/lib/auth";
import { notifyMemberNotice, reportAttachmentUrl, reportRemoveAttachment } from "@/lib/push.functions";
import { ChatAttachment } from "@/components/ChatAttachment";
import { ModerationBadge, useModerationCounts } from "@/components/ModerationCount";
import { reportGroupName, senderTemplate, urgentReport } from "@/lib/report-actions";
import { BLOCK_LABEL } from "@/lib/timeout";
import { Link } from "@tanstack/react-router";

/** Sexual messages, possible adults posing as peers and requests for numbers or photos come first. */
const urgent = (reason: string | null | undefined) => !!urgentReport(reason);

export function ReportInbox({ onWarn, onTimeout }: { onWarn: (id: string) => void; onTimeout: (id: string, hours: number) => void }) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [closed, setClosed] = useState(false);
  const [replyId, setReplyId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const { data, isPending, error, refetch } = useQuery(reportsQueryOptions(me?.isStaff ? me.user.id : undefined, closed));
  // Message to whoever wrote the reported message: a card on their Home plus one push.
  const [senderFor, setSenderFor] = useState<string | null>(null);
  const [senderText, setSenderText] = useState("");
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());
  // Who sent a reported private message (staff cannot read private messages themselves; update-113).
  const dmReports = (data ?? []).filter((r) => r.message_id).map((r) => r.id);
  const { data: dmInfo } = useQuery({
    queryKey: ["report-message-info", dmReports.join(",")],
    enabled: dmReports.length > 0,
    queryFn: async () => {
      const { data: rows, error } = await supabase.rpc("report_message_info" as never, { _reports: dmReports } as never);
      if (error) return {};
      return Object.fromEntries(((rows ?? []) as unknown as { report_id: string; sender_id: string; sender_name: string | null; sender_is_coach: boolean; has_attachment: boolean; attachment_type: string | null }[]).map((x) => [x.report_id, x]));
    },
  });
  const note = (r: object) => { const x = r as { reporter_note?: string | null; reporter_note_at?: string | null }; return { text: x.reporter_note ?? null, at: x.reporter_note_at ?? null }; };
  const targetOf = (r: NonNullable<typeof data>[number]) => r.post?.author_id ?? r.message?.sender_id ?? dmInfo?.[r.id]?.sender_id ?? r.reported_user;
  const targets = [...new Set((data ?? []).map(targetOf).filter(Boolean))] as string[];
  const { data: counts } = useModerationCounts(targets);
  // Blocked for chats until staff lift it (update-139).
  const { data: blocked } = useQuery({
    queryKey: ["member-blocks", targets.join(",")],
    enabled: targets.length > 0,
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("member_blocks" as never).select("member_id").in("member_id" as never, targets as never);
      if (error) return new Set<string>();
      return new Set(((rows ?? []) as unknown as { member_id: string }[]).map((x) => x.member_id));
    },
  });
  const [blockFor, setBlockFor] = useState<string | null>(null);
  async function setBlock(reportId: string, member: string, on: boolean) {
    setBusy(reportId);
    const { error } = on
      ? await supabase.rpc("staff_block_member" as never, { _member: member, _reason: "Melding" } as never)
      : await supabase.rpc("staff_unblock_member" as never, { _member: member } as never);
    setBusy(null);
    if (error) { toast.error(error.message.includes("function") ? "Plak eerst update-139 in Supabase." : error.message); return; }
    setBlockFor(null);
    await qc.invalidateQueries({ queryKey: ["member-blocks"] });
    toast.success(on ? "Geblokkeerd voor chats. De rest van de app werkt nog voor diegene." : "Blokkade opgeheven");
  }
  const [dmPhoto, setDmPhoto] = useState<Record<string, string>>({});
  // Remove a reported photo for good (e.g. self-harm), after a confirmation inside the app.
  const [removeFor, setRemoveFor] = useState<string | null>(null);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  async function removePhoto(reportId: string) {
    setBusy(reportId);
    try {
      await reportRemoveAttachment({ data: { reportId } });
      setRemoved((s) => new Set(s).add(reportId));
      setDmPhoto((m) => { const n = { ...m }; delete n[reportId]; return n; });
      setRemoveFor(null);
      await Promise.all(["report-inbox", "report-message-info"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      toast.success("Foto verwijderd. Niemand kan hem nog zien.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Verwijderen lukte niet."); }
    finally { setBusy(null); }
  }
  async function openDmPhoto(reportId: string) {
    try {
      const { url } = await reportAttachmentUrl({ data: { reportId } });
      if (!url) { toast.error("De bijlage is er niet meer."); return; }
      setDmPhoto((m) => ({ ...m, [reportId]: url }));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Openen lukte niet."); }
  }
  // Reports about a person in a group only carry the group's name: look up its id to open it.
  const groupNames = [...new Set((data ?? []).map((r) => reportGroupName(r.reason)).filter(Boolean))] as string[];
  const { data: groupIds } = useQuery({
    queryKey: ["report-group-ids", groupNames.join("|")],
    enabled: groupNames.length > 0,
    queryFn: async () => {
      const { data: rows } = await supabase.from("groups").select("id, name").in("name", groupNames);
      return Object.fromEntries((rows ?? []).map((g) => [g.name as string, g.id as string]));
    },
  });
  const { data: names } = useQuery({
    queryKey: ["report-target-names", targets.join(",")],
    enabled: targets.length > 0,
    queryFn: async () => {
      const { data: rows } = await supabase.from("profiles").select("id, display_name").in("id", targets);
      return Object.fromEntries((rows ?? []).map((p) => [p.id, p.display_name as string]));
    },
  });
  async function messageSender(reportId: string, memberId: string) {
    const body = senderText.trim();
    if (body.length < 5 || !me) { toast.error("Schrijf eerst een bericht"); return; }
    setBusy(reportId);
    const { error } = await supabase.from("member_warnings").insert({ member_id: memberId, admin_id: me.user.id, message: body.slice(0, 2000) });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    notifyMemberNotice({ data: { memberId } }).catch(() => {});
    setSentTo((s) => new Set(s).add(reportId));
    setSenderFor(null); setSenderText("");
    qc.invalidateQueries({ queryKey: ["admin"] });
    toast.success("Bericht verstuurd. Het staat bovenaan de Home van dit lid.");
  }
  async function act(reportId: string, action: "answer" | "reject" | "hide") {
    const parsed = reportActionSchema.safeParse({ reportId, action, response: replyId === reportId ? text : "" });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Controleer je antwoord"); return; }
    setBusy(reportId);
    try {
      const { error } = await supabase.rpc("respond_report", { _report: reportId, _action: action, _response: parsed.data.response });
      if (error) throw error;
      setReplyId(null); setText("");
      await Promise.all(["report-inbox", "admin", "unread", "moderation"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      toast.success(action === "answer" ? "Antwoord verstuurd" : action === "reject" ? "Melding afgekeurd" : "Bericht verborgen");
    } catch { toast.error("Afhandelen is niet gelukt. Vernieuw en probeer opnieuw."); }
    finally { setBusy(null); }
  }
  return <section className="space-y-3">
    <h2 className="text-lg">Meldingen van leden</h2>
    <div className="flex gap-2">
      <Button size="sm" variant={closed ? "outline" : "default"} onClick={() => setClosed(false)}>Open</Button>
      <Button size="sm" variant={closed ? "default" : "outline"} onClick={() => setClosed(true)}>Afgehandeld</Button>
    </div>
    {isPending && <p className="text-sm text-muted-foreground">Meldingen laden…</p>}
    {error && <div role="alert" className="text-sm text-destructive">Meldingen konden niet worden geladen. <Button size="sm" variant="outline" onClick={() => refetch()}>Opnieuw proberen</Button></div>}
    {data?.length === 0 && <p className="text-sm text-muted-foreground">{closed ? "Nog geen afgehandelde meldingen." : "Geen open meldingen."}</p>}
    {[...(data ?? [])].sort((a, b) => Number(urgent(b.reason)) - Number(urgent(a.reason))).map((r) => {
      const target = targetOf(r);
      const dm = dmInfo?.[r.id];
      return <article key={r.id} className={`space-y-2 rounded-lg border bg-card p-4 text-sm ${urgent(r.reason) ? "border-2 border-destructive" : "border-border"}`}>
        {urgent(r.reason) && <p className="inline-block rounded-full bg-destructive px-2 py-0.5 text-[11px] font-bold text-destructive-foreground">{urgentReport(r.reason)?.label}</p>}
        <h3 className="text-sm font-bold">{r.reporter?.display_name ?? "Lid"} · {r.reported_user ? "Persoon" : r.message_id ? "Privébericht" : r.post_id ? "Groepsbericht" : "Melding"}</h3>
        <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("nl-NL")}</p>
        <p className="break-words">{r.reason}</p>
        {target && <ModerationBadge count={counts?.[target]} name={names?.[target]} />}
        {dm && <p className="text-xs font-semibold">Verstuurd door: {dm.sender_name ?? "Lid"}{dm.sender_is_coach ? " · 🎓 coach" : ""}</p>}
        {note(r).text && <div className="rounded-xl bg-muted p-2 text-xs"><p className="font-semibold">💬 Aanvulling van de melder{note(r).at ? ` · ${new Date(note(r).at!).toLocaleString("nl-NL")}` : ""}</p><p className="whitespace-pre-wrap break-words">{note(r).text}</p></div>}
        {!closed && r.response && <p className="rounded-xl border border-border p-2 text-xs"><span className="font-semibold">Jullie eerdere antwoord:</span> {r.response}</p>}
        {(() => {
          const postGroup = (r.post as { group_id?: string } | null)?.group_id;
          const gName = reportGroupName(r.reason);
          const gid = postGroup ?? (gName ? groupIds?.[gName] : undefined);
          if (!gid) return null;
          return <Link to="/community/$groupId" params={{ groupId: gid }} search={postGroup && r.post_id ? { bericht: r.post_id } : {}} className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground"><ExternalLink className="size-3.5" />{postGroup ? "Bekijk het bericht in de groep" : `Open de groep ${gName}`}</Link>;
        })()}
        {(r.post ?? r.message) && <blockquote className="break-words border-l-2 border-secondary pl-3 text-muted-foreground">{r.post?.body ?? r.message?.body}</blockquote>}
        {(r.post?.attachment_path || dm?.has_attachment) && !removed.has(r.id) && (removeFor === r.id
          ? <div className="space-y-2 rounded-xl border-2 border-destructive p-2 text-xs"><p>Deze foto voorgoed verwijderen? Hij verdwijnt voor iedereen, ook voor de afzender. De tekst van het bericht blijft staan.</p><div className="flex gap-2"><Button size="sm" variant="destructive" disabled={busy !== null} onClick={() => void removePhoto(r.id)}>{busy === r.id ? "Bezig…" : "Ja, verwijderen"}</Button><Button size="sm" variant="ghost" onClick={() => setRemoveFor(null)}>Annuleren</Button></div></div>
          : <Button size="sm" variant="destructive" disabled={busy !== null} onClick={() => setRemoveFor(r.id)}><Trash2 className="size-4" />Foto verwijderen</Button>)}
        {removed.has(r.id) && <p className="text-xs font-semibold">✓ Foto verwijderd</p>}
        {r.post?.attachment_path && !removed.has(r.id) && <ChatAttachment path={r.post.attachment_path} name={r.post.attachment_name} type={r.post.attachment_type} />}
        {dm?.has_attachment && !removed.has(r.id) && (dmPhoto[r.id]
          ? (dm.attachment_type?.startsWith("image/") ? <a href={dmPhoto[r.id]} target="_blank" rel="noopener noreferrer" className="block w-64 max-w-full"><img src={dmPhoto[r.id]} alt="Bijlage" className="max-h-72 w-full rounded-xl object-cover" /></a> : <a href={dmPhoto[r.id]} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold underline">Bijlage openen</a>)
          : <Button size="sm" variant="outline" onClick={() => void openDmPhoto(r.id)}>📎 Bijlage bekijken</Button>)}
        {closed ? <div className="border-t border-border pt-2"><p className="font-semibold">{r.status === "afgewezen" ? "Afgekeurd" : r.status === "beantwoord" ? "Beantwoord" : "Afgehandeld"}</p><p className="whitespace-pre-wrap break-words">{r.response}</p></div> : <>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy !== null} onClick={() => { setReplyId(r.id); setText(""); setSenderFor(null); }}><MessageCircle className="size-4" />Beantwoorden</Button>
            <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => act(r.id, "reject")}><X className="size-4" />Afkeuren</Button>
            {r.post_id && <Button size="sm" variant="destructive" disabled={busy !== null} onClick={() => act(r.id, "hide")}><EyeOff className="size-4" />Verbergen</Button>}
            {target && <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => { setSenderFor(r.id); setReplyId(null); setSenderText(senderTemplate(r.reason)); }}><Send className="size-4" />Bericht aan {names?.[target] ?? "de zender"}</Button>}
            {target && <><Button size="sm" variant="outline" onClick={() => onWarn(target)}>Waarschuwen</Button><Button size="sm" variant="outline" onClick={() => onTimeout(target, 24)}>Time-out 1 dag</Button><Button size="sm" variant="outline" onClick={() => onTimeout(target, 168)}>Time-out 7 dagen</Button>{blocked?.has(target) ? <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void setBlock(r.id, target, false)}>Blokkade opheffen</Button> : <Button size="sm" variant="destructive" disabled={busy !== null} onClick={() => setBlockFor(r.id)}>🚫 Blokkeren tot ik het heb uitgezocht</Button>}</>}
          </div>
          {target && blocked?.has(target) && <p className="text-xs font-semibold text-destructive">🚫 {names?.[target] ?? "Dit lid"}: {BLOCK_LABEL}</p>}
          {blockFor === r.id && target && <div className="space-y-2 rounded-xl border-2 border-destructive p-2 text-xs"><p>{names?.[target] ?? "Dit lid"} blokkeren? Diegene kan dan niet meer in groepschats en privéchats tot jij de blokkade opheft. De rest van de app blijft werken. Diegene krijgt geen bericht over wie het heeft gemeld.</p><div className="flex gap-2"><Button size="sm" variant="destructive" disabled={busy !== null} onClick={() => void setBlock(r.id, target, true)}>{busy === r.id ? "Bezig…" : "Ja, blokkeren"}</Button><Button size="sm" variant="ghost" onClick={() => setBlockFor(null)}>Annuleren</Button></div></div>}
          {sentTo.has(r.id) && <p className="text-xs font-semibold">✓ Bericht aan {target ? (names?.[target] ?? "de zender") : "de zender"} verstuurd</p>}
          {senderFor === r.id && target && <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void messageSender(r.id, target); }}>
            <label className="block font-semibold" htmlFor={`sender-${r.id}`}>Bericht aan {names?.[target] ?? "de zender"}</label>
            <p className="text-xs text-muted-foreground">Verschijnt als kaartje bovenaan diens Home, met een melding. {r.reporter?.display_name ?? "De melder"} wordt niet genoemd.</p>
            <textarea id={`sender-${r.id}`} value={senderText} onChange={(e) => setSenderText(e.target.value)} maxLength={2000} rows={5} className="w-full rounded-lg border border-input bg-background p-3" />
            <div className="flex flex-wrap gap-2"><Button type="submit" size="sm" disabled={senderText.trim().length < 5 || busy !== null}><Send className="size-4" />{busy === r.id ? "Versturen…" : "Bericht versturen"}</Button><Button type="button" size="sm" variant="ghost" onClick={() => setSenderFor(null)}>Annuleren</Button></div>
          </form>}
          {replyId === r.id && <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); act(r.id, "answer"); }}>
            <label className="block font-semibold" htmlFor={`reply-${r.id}`}>Antwoord aan {r.reporter?.display_name ?? "het lid"}</label>
            <textarea id={`reply-${r.id}`} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={3} className="w-full rounded-lg border border-input bg-background p-3" />
            <div className="flex flex-wrap gap-2"><Button type="submit" size="sm" disabled={!text.trim() || busy !== null}><Send className="size-4" />{busy === r.id ? "Versturen…" : "Antwoord versturen"}</Button><Button type="button" size="sm" variant="ghost" onClick={() => setReplyId(null)}>Annuleren</Button></div>
          </form>}
        </>}
      </article>;
    })}
  </section>;
}