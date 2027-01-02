import { createFileRoute, Link } from "@tanstack/react-router";
import { TimeoutGate } from "@/components/TimeoutGate";
import { NeedBadge, NeedPicker } from "@/components/NeedPicker";
import type { NeedId } from "@/lib/needs";
import { useReportReason } from "@/components/ReportReasonDialog";
import { useKindCheck } from "@/components/KindCheck";
import { needsCare, showCareHelp } from "@/lib/care";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Check, CheckCheck, Flag, Phone, Plus, Send, Video } from "lucide-react";
import { useCall } from "@/components/CallProvider";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { pinToBottom } from "@/lib/chat-scroll";
import { CoachUrgentHelp } from "@/components/CoachUrgentHelp";
import { useServerFn } from "@tanstack/react-start";
import { notifyNewMessage } from "@/lib/push.functions";
import { UserAvatar } from "@/components/UserAvatar";
import { ChatMoreMenu } from "@/components/ChatMoreMenu";
import { reportPerson as fileReport } from "@/lib/reports";
import { ChatAudio, ChatVoiceMemo } from "@/components/ChatVoiceMemo";
import { uploadChatAudio } from "@/lib/chat-audio";
import { ChatAttachment, ChatAttachmentPicker } from "@/components/ChatAttachment";
import { attachmentLabel, uploadChatFile } from "@/lib/chat-files";
import { ChatDayDivider } from "@/components/ChatDayDivider";
import { isToday, shortDay, withDayDividers } from "@/lib/chat-dates";
import { GameCard } from "@/components/chat-games/GameCard";
import { GamePicker } from "@/components/chat-games/GamePicker";
import { GameScreen } from "@/components/chat-games/GameScreen";
import type { ChatGameId } from "@/lib/chat-games";
import { startChatGame, useChatGamesLive } from "@/lib/use-chat-games";
import { Reactable, useReactions } from "@/components/chat-extras/reactions";
import { StickerPicker, StickerView } from "@/components/chat-extras/stickers";
import { stickerBody, type StickerId } from "@/lib/stickers";
import { addMessage, CHAT_MORE, CHAT_PAGE } from "@/lib/chat-merge";
import { contactRisks, RECEIVER_NOTE } from "@/lib/contact-safety";
import { ageBracket } from "@/lib/ceritabuddy";

export const Route = createFileRoute("/_authenticated/berichten/$id")({
  // ?spel=… opens a game straight away (from a "jouw beurt" push).
  validateSearch: (s: Record<string, unknown>): { spel?: string } =>
    typeof s["spel"] === "string" ? { spel: s["spel"] } : {},
  head: () => ({
    meta: [
      { title: "Gesprek — CeritaProject" },
      { name: "description", content: "Je privégesprek op CeritaProject." },
      { property: "og:title", content: "Gesprek — CeritaProject" },
      { property: "og:description", content: "Je privégesprek op CeritaProject." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <TimeoutGate>
      <ChatPage />
    </TimeoutGate>
  ),
});

type DmRow = Database["public"]["Tables"]["direct_messages"]["Row"];
type ChatData = {
  other: string;
  name: string;
  avatar: string | null;
  msgs: DmRow[];
  hasMore: boolean;
  blocked: boolean;
  status: string;
  muted: boolean;
  archived: boolean;
  otherReadAt: string | null;
  otherIsCoach: boolean;
} | null;

function ChatPage() {
  const { id } = Route.useParams();
  const { data: me } = useMe();
  const uid = me?.user.id;
  const qc = useQueryClient();
  const notify = useServerFn(notifyNewMessage);
  const { ask: askReason, askAbout, dialog: reportDialog } = useReportReason();
  const [need, setNeed] = useState<NeedId | null>(null);
  const [body, setBody] = useState("");
  const [audio, setAudio] = useState<File | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [extras, setExtras] = useState(false);
  const hasExtra = !!file || !!audio || recording;
  // Young members (under 18) see a warning under messages that ask for personal details.
  const young = ["13-15", "16-18"].includes(ageBracket(me?.profile?.birthdate) ?? "");
  const { startCall } = useCall();
  const { confirmKind, dialog: kindDialog } = useKindCheck();
  const [limit, setLimit] = useState(CHAT_PAGE);
  const key = ["chat", id, uid, limit];
  const { spel } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [openGame, setOpenGame] = useState<string | null>(spel ?? null);
  useEffect(() => {
    if (spel) setOpenGame(spel);
  }, [spel]);
  useChatGamesLive({ convId: id });

  const uidRef = useRef(uid);
  uidRef.current = uid;
  const addToChat = useCallback(
    (row: DmRow) =>
      qc.setQueriesData<ChatData>({ queryKey: ["chat", id] }, (old) =>
        old ? { ...old, msgs: addMessage(old.msgs, row) } : old,
      ),
    [id, qc],
  );

  const { data } = useQuery({
    queryKey: key,
    enabled: !!uid,
    // "Oudere berichten laden" keeps the current messages on screen while it loads.
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === id ? prev : undefined),
    queryFn: async () => {
      // Only the newest messages (older ones on request), fetched alongside the conversation.
      const [{ data: c }, m, pr, opr] = await Promise.all([
        supabase.from("conversations").select("*").eq("id", id).maybeSingle(),
        supabase
          .from("direct_messages")
          .select("*")
          .eq("conversation_id", id)
          .order("created_at", { ascending: false })
          .limit(limit),
        supabase
          .from("conversation_prefs")
          .select("muted, archived")
          .eq("user_id", uid!)
          .eq("conversation_id", id)
          .maybeSingle(),
        supabase.rpc("dm_other_read_at", { _conv: id }),
      ]);
      if (!c) return null;
      const other = c.user_a === uid ? c.user_b : c.user_a;
      const [p, b, coach] = await Promise.all([
        supabase.from("profiles").select("display_name, avatar_url").eq("id", other).maybeSingle(),
        supabase.from("blocks").select("blocked_id").eq("blocked_id", other).maybeSingle(),
        supabase
          .from("coaches")
          .select("user_id")
          .eq("user_id", other)
          .eq("active", true)
          .maybeSingle(),
      ]);
      const msgs = (m.data ?? []).reverse();
      return {
        other,
        name: p.data?.display_name ?? "Lid",
        avatar: p.data?.avatar_url ?? null,
        msgs,
        hasMore: msgs.length >= limit,
        blocked: !!b.data,
        otherIsCoach: !!coach.data,
        status: c.status as string,
        muted: !!pr.data?.muted,
        archived: !!pr.data?.archived,
        otherReadAt: (opr.data as string | null) ?? null,
      };
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel(`dm-${id}`)
      // A new message is added to the screen directly, without reloading the chat.
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
          filter: `conversation_id=eq.${id}`,
        },
        (e) => addToChat(e.new as DmRow),
      )
      // Leest de ander het gesprek? Dan verschijnt het leesvinkje meteen.
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversation_prefs",
          filter: `conversation_id=eq.${id}`,
        },
        (e) => {
          const row = e.new as { user_id?: string; last_read_at?: string | null } | undefined;
          if (!row?.user_id || row.user_id === uidRef.current) return; // my own read mark changes nothing on screen
          qc.setQueriesData<ChatData>({ queryKey: ["chat", id] }, (old) =>
            old ? { ...old, otherReadAt: row.last_read_at ?? old.otherReadAt } : old,
          );
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [id, qc, addToChat]);

  // Dit gesprek staat open: markeer alles als gelezen (na een kleine pauze,
  // zodat je bij snel achter elkaar binnenkomende berichten niet telkens opschrijft).
  useEffect(() => {
    if (!uid || !data || data.status !== "accepted") return;
    const t = setTimeout(() => {
      supabase
        .from("conversation_prefs")
        .upsert({
          user_id: uid,
          conversation_id: id,
          muted: data.muted,
          archived: data.archived,
          last_read_at: new Date().toISOString(),
        })
        .then(() => qc.invalidateQueries({ queryKey: ["unread"] }));
    }, 400);
    return () => clearTimeout(t);
  }, [uid, id, data?.status, data?.msgs.length, data?.muted, data?.archived, qc]);

  // Open at the newest message; follow new messages when you're already near the bottom.
  const seenMsgs = useRef(0);
  const keepFromBottom = useRef<number | null>(null);
  const msgCount = data?.msgs.length ?? 0;
  useEffect(() => {
    if (!msgCount || msgCount <= seenMsgs.current) return undefined;
    const first = seenMsgs.current === 0;
    seenMsgs.current = msgCount;
    // Older messages were loaded above: stay at the same message instead of jumping.
    if (keepFromBottom.current != null) {
      window.scrollTo({ top: document.documentElement.scrollHeight - keepFromBottom.current });
      keepFromBottom.current = null;
      return;
    }
    const toBottom = () => window.scrollTo({ top: document.documentElement.scrollHeight });
    const nearBottom =
      window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 300;
    if (first) return pinToBottom(null);
    if (nearBottom) toBottom();
    return undefined;
  }, [msgCount]);
  const { map: reactionMap, react } = useReactions({
    kind: "dm",
    ids: (data?.msgs ?? []).map((m) => m.id),
    channel: id,
  });

  if (data === null)
    return <p className="pt-6 text-sm text-muted-foreground">Dit gesprek is niet beschikbaar.</p>;
  if (data && data.status !== "accepted")
    return (
      <p className="pt-6 text-sm text-muted-foreground">
        {data.status === "pending"
          ? "Dit chatverzoek is nog niet geaccepteerd."
          : "Dit verzoek is afgewezen."}
      </p>
    );
  const refresh = () => qc.invalidateQueries({ queryKey: ["chat", id] });

  async function send() {
    if (!uid || sending || recording || (!body.trim() && !audio && !file)) return;
    const minorsHere = young && !me?.isStaff && !me?.isCoach && !data?.otherIsCoach;
    if (!(await confirmKind(body, { minorsHere }))) return;
    setSending(true);
    // Clear the box right away; if sending fails the text comes back.
    const text = body;
    setBody("");
    let path: string | null = null;
    let attachment: Awaited<ReturnType<typeof uploadChatFile>> | null = null;
    try {
      if (audio) path = await uploadChatAudio(audio, uid, "dm", id);
      if (file) attachment = await uploadChatFile(file, uid, "dm", id);
      const fallback = attachment
        ? attachmentLabel(attachment.attachment_type, attachment.attachment_name)
        : "🎙️ Spraakmemo";
      const { data: sent, error } = await supabase
        .from("direct_messages")
        .insert({
          conversation_id: id,
          sender_id: uid,
          body: text.trim() || fallback,
          audio_path: path,
          ...attachment,
          need,
        })
        .select("*")
        .single();
      if (error) throw error;
      if (needsCare(text)) showCareHelp();
      setAudio(null);
      setFile(null);
      setNeed(null);
      addToChat(sent);
      if (sent) notify({ data: { messageId: sent.id } }).catch(() => {});
    } catch (e) {
      if (path) await supabase.storage.from("chat-audio").remove([path]);
      if (attachment)
        await supabase.storage.from("chat-files").remove([attachment.attachment_path]);
      setBody((cur) => cur || text);
      toast.error(e instanceof Error ? e.message : "Bericht kon niet worden verstuurd.");
    } finally {
      setSending(false);
    }
  }
  async function sendSticker(sticker: StickerId) {
    if (!uid) return;
    const { data: sent, error } = await supabase
      .from("direct_messages")
      .insert({ conversation_id: id, sender_id: uid, body: stickerBody(sticker), sticker })
      .select("*")
      .single();
    if (error) {
      toast.error("Sticker sturen lukte niet.");
      return;
    }
    addToChat(sent);
    if (sent) notify({ data: { messageId: sent.id } }).catch(() => {});
  }
  async function playGame(game: ChatGameId) {
    try {
      const { game_id, message_id } = await startChatGame(game, { convId: id });
      refresh();
      setOpenGame(game_id);
      notify({ data: { messageId: message_id } }).catch(() => {});
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Spelletje starten lukte niet.");
    }
  }
  function closeGame() {
    setOpenGame(null);
    if (spel) navigate({ search: {}, replace: true });
  }
  const nameOf = (pid: string) => (pid === uid ? "Jij" : pid === data?.other ? data.name : "Lid");
  async function setPref(patch: { muted?: boolean; archived?: boolean }) {
    if (!data) return;
    const { error } = await supabase.from("conversation_prefs").upsert({
      user_id: uid!,
      conversation_id: id,
      muted: patch.muted ?? data.muted,
      archived: patch.archived ?? data.archived,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    if (patch.archived)
      toast.success("Gearchiveerd — je vindt dit gesprek onder 'Gearchiveerd' bij Berichten.");
    refresh();
    qc.invalidateQueries({ queryKey: ["inbox", uid] });
  }
  async function toggleBlock() {
    if (!data) return;
    const res = data.blocked
      ? await supabase.from("blocks").delete().eq("blocker_id", uid!).eq("blocked_id", data.other)
      : await supabase.from("blocks").insert({ blocker_id: uid!, blocked_id: data.other });
    toast[res.error ? "error" : "success"](
      res.error
        ? res.error.message
        : data.blocked
          ? "Deblokkeerd"
          : "Geblokkeerd — jullie kunnen elkaar geen berichten meer sturen.",
    );
    refresh();
  }
  /** Report the person (not one message): the admins get their latest message here as context. */
  async function reportPerson() {
    const theirs = [...(data?.msgs ?? [])]
      .filter((m) => m.sender_id === data?.other && (m.body ?? "").trim())
      .slice(-10)
      .reverse()
      .map((m) => ({ id: m.id as string, body: m.body as string }));
    const res = await askAbout(`${data?.name ?? "Deze persoon"} melden`, theirs);
    if (!res) return;
    const chosen = theirs.find((m) => m.id === res.messageId);
    const last = [...(data?.msgs ?? [])].reverse().find((m) => m.sender_id === data?.other);
    const { error } = await fileReport({
      reporter: uid!,
      person: data!.other,
      messageId: chosen?.id ?? last?.id ?? null,
      reason:
        `Persoon gemeld in een privéchat: ${data?.name} · Reden: ${res.reason.slice(0, 400)}` +
        (chosen ? ` · Over dit bericht: "${chosen.body.slice(0, 300)}"` : ""),
    });
    toast[error ? "error" : "success"](
      error ? error.message : "Gemeld. Een beheerder kijkt ernaar.",
    );
  }

  async function report(msgId: string, text: string) {
    // Ask first (in the app), so a mis-tap doesn't report someone right away.
    const why = await askReason("Bericht melden");
    if (!why) return;
    const { error } = await supabase.from("reports").insert({
      reporter_id: uid!,
      message_id: msgId,
      reason: `Privébericht van ${data?.name}: "${text.slice(0, 400)}" · Reden: ${why.slice(0, 300)}`,
    });
    toast[error ? "error" : "success"](
      error ? error.message : "Gemeld. Een beheerder kijkt ernaar.",
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 overflow-x-clip pt-2">
      {/* Stays in view while you scroll: name, calls and ⋯ (mute, archive, report, block). */}
      <div className="sticky top-[calc(3.75rem+env(safe-area-inset-top,0px))] z-10 -mx-1 flex items-center gap-2 rounded-2xl bg-background/95 px-1 py-1.5 backdrop-blur">
        <Link
          to="/berichten"
          aria-label="Terug"
          className="grid size-9 shrink-0 place-items-center rounded-full text-primary"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <UserAvatar path={data?.avatar} name={data?.name ?? "Lid"} userId={data?.other} />
        <h1 className="min-w-0 flex-1 truncate text-xl">{data?.name}</h1>
        {data && !data.blocked && (
          <>
            <Button
              size="icon"
              variant="outline"
              className="shrink-0 rounded-full"
              aria-label="Bellen"
              onClick={() => startCall(id, data.other, false)}
            >
              <Phone className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="shrink-0 rounded-full"
              aria-label="Videobellen"
              onClick={() => startCall(id, data.other, true)}
            >
              <Video className="size-4" />
            </Button>
          </>
        )}
        <ChatMoreMenu
          items={[
            {
              emoji: data?.muted ? "🔔" : "🔕",
              label: data?.muted ? "Meldingen weer aan" : "Dempen",
              onSelect: () => setPref({ muted: !data?.muted }),
            },
            {
              emoji: data?.archived ? "📤" : "🗄️",
              label: data?.archived ? "Uit het archief" : "Archiveren",
              onSelect: () => setPref({ archived: !data?.archived }),
            },
            "divider",
            {
              emoji: "🚩",
              label: `${data?.name ?? "Deze persoon"} melden`,
              onSelect: () => void reportPerson(),
            },
            {
              emoji: "🚫",
              label: data?.blocked ? "Deblokkeren" : "Blokkeren",
              onSelect: () => void toggleBlock(),
              danger: !data?.blocked,
            },
          ]}
        />
      </div>
      {data?.otherIsCoach && !data.hasMore && <CoachUrgentHelp compact />}
      <div className="space-y-2">
        {data?.hasMore && (
          <button
            onClick={() => {
              keepFromBottom.current = document.documentElement.scrollHeight - window.scrollY;
              setLimit((n) => n + CHAT_MORE);
            }}
            className="mx-auto rounded-full bg-secondary px-4 py-1.5 text-xs font-semibold text-secondary-foreground"
          >
            Oudere berichten laden
          </button>
        )}
        {withDayDividers(data?.msgs ?? [], (m) => m.created_at).map((row) => {
          if (row.kind === "day") return <ChatDayDivider key={row.key} label={row.label} />;
          const m = row.item;
          const mine = m.sender_id === uid;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <Reactable
                className="max-w-[80%]"
                reactions={reactionMap.get(m.id) ?? []}
                uid={uid}
                mine={mine}
                enabled={!data?.blocked}
                onReact={(e) => uid && react(m.id, e, uid)}
              >
                <div
                  className={`max-w-full rounded-2xl px-3 py-2 text-sm ${m.sticker ? "bg-transparent" : mine ? "bg-primary text-primary-foreground" : "bg-card shadow-soft"}`}
                >
                  {!m.sticker && <NeedBadge need={m.need} mine={mine} />}
                  {m.sticker ? (
                    <StickerView id={m.sticker} />
                  ) : m.game_id ? (
                    <GameCard
                      gameId={m.game_id}
                      uid={uid}
                      nameOf={nameOf}
                      onOpen={() => setOpenGame(m.game_id)}
                    />
                  ) : (
                    <p className="whitespace-pre-wrap">{m.body}</p>
                  )}
                  {m.audio_path && <ChatAudio path={m.audio_path} />}
                  {m.attachment_path && (
                    <ChatAttachment
                      path={m.attachment_path}
                      name={m.attachment_name}
                      type={m.attachment_type}
                    />
                  )}
                  {!mine && young && contactRisks(m.body).length > 0 && (
                    <div className="mt-2 rounded-xl bg-[#fff4d6] p-2 text-xs text-[#5c4300]">
                      <p>⚠️ {RECEIVER_NOTE}</p>
                      <button
                        onClick={() => report(m.id, m.body)}
                        className="mt-1 font-semibold underline"
                      >
                        Melden
                      </button>
                    </div>
                  )}
                  <div className="mt-1 flex items-center gap-2 text-[10px] opacity-70">
                    {!isToday(m.created_at) && <span>{shortDay(m.created_at)}</span>}
                    {new Date(m.created_at).toLocaleTimeString("nl-NL", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {mine &&
                      (data?.otherReadAt && data.otherReadAt > m.created_at ? (
                        <span className="flex items-center gap-0.5" title="Gelezen">
                          <CheckCheck className="size-3.5" /> Gelezen
                        </span>
                      ) : (
                        <Check className="size-3.5" aria-label="Verstuurd" />
                      ))}
                    {!mine && (
                      <button aria-label="Melden" onClick={() => report(m.id, m.body)}>
                        <Flag className="size-3" />
                      </button>
                    )}
                  </div>
                </div>
              </Reactable>
            </div>
          );
        })}
        {data?.msgs.length === 0 && <p className="text-sm text-muted-foreground">Zeg hallo 👋</p>}
      </div>
      {(body.trim().length > 0 || need) && <NeedPicker value={need} onChange={setNeed} />}
      <div className="rounded-3xl bg-card p-2 shadow-soft">
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setExtras((v) => !v)}
            aria-expanded={extras || hasExtra}
            aria-label="Foto, spraak, sticker of spelletje"
            title="Meer"
            className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-transform ${extras || hasExtra ? "rotate-45 bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
          >
            <Plus className="size-5" />
          </button>
          <textarea
            rows={1}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Typ een bericht…"
            maxLength={2000}
            className="max-h-32 min-h-10 min-w-0 flex-1 resize-none rounded-2xl border border-input bg-background px-3 py-2 text-sm [field-sizing:content]"
          />
          <Button
            size="icon"
            disabled={
              sending || recording || (!body.trim() && !audio && !file) || data?.blocked || !data
            }
            onClick={send}
            aria-label="Versturen"
            title="Versturen"
            className="shrink-0 rounded-full"
          >
            <Send className="size-4" />
          </Button>
        </div>
        {(extras || hasExtra) && (
          <div className="mt-2 flex flex-wrap items-center gap-2 animate-in fade-in slide-in-from-bottom-1">
            <ChatAttachmentPicker
              file={file}
              onChange={setFile}
              disabled={sending || !!data?.blocked || !data}
            />
            <ChatVoiceMemo
              file={audio}
              onChange={setAudio}
              disabled={sending || !!data?.blocked || !data}
              onRecordingChange={setRecording}
            />
            <StickerPicker
              onPick={async (s) => {
                await sendSticker(s);
                setExtras(false);
              }}
              disabled={sending || !!data?.blocked || !data}
            />
            <GamePicker
              onPick={async (g) => {
                await playGame(g);
                setExtras(false);
              }}
              disabled={sending || !!data?.blocked || !data}
            />
          </div>
        )}
      </div>
      {kindDialog}
      {reportDialog}
      {openGame && (
        <GameScreen
          gameId={openGame}
          uid={uid}
          nameOf={nameOf}
          onClose={closeGame}
          onRematch={playGame}
        />
      )}
    </div>
  );
}
