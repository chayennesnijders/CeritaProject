import { GraduationCap, Shield, Bell, BellOff } from "lucide-react";
import { TimeoutGate } from "@/components/TimeoutGate";
import { JoinGroupDialog } from "@/components/JoinGroupDialog";
import { GroupCheckIn } from "@/components/GroupCheckIn";
import { ShyTip } from "@/components/ShyTip";
import { PollTip } from "@/components/PollTip";
import { storyTalkStarter } from "@/lib/first-steps";
import { QuickReplies } from "@/components/QuickReplies";
import { celebrate } from "@/lib/celebrate";
import { NeedBadge, NeedPicker } from "@/components/NeedPicker";
import type { NeedId } from "@/lib/needs";
import { useReportReason } from "@/components/ReportReasonDialog";
import { useKindCheck } from "@/components/KindCheck";
import { needsCare, showCareHelp } from "@/lib/care";
import { useAdminIds, useCoachIds } from "@/components/UserAvatar";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { GroupMembersAdmin } from "@/components/GroupMembersAdmin";
import { GroupForm } from "@/components/GroupForm";
import { ChatMoreMenu, useMemberPicker } from "@/components/ChatMoreMenu";
import { afterReport, reportPerson as fileReport } from "@/lib/reports";
import { MemberCard } from "@/components/MemberCard";
import { toast } from "sonner";
import { ArrowLeft, Check, CheckCheck, Flag, Plus, Reply, Send, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { parseMentions, splitMentions, type Mentionable } from "@/lib/groups";
import { askForPush } from "@/components/PushAsk";
import { pinToBottom } from "@/lib/chat-scroll";
import { useServerFn } from "@tanstack/react-start";
import { notifyGroupFollowers, notifyGroupMention, notifyGroupReply } from "@/lib/push.functions";
import { Button } from "@/components/ui/button";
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
import { PollCard, PollComposer, usePollsLive } from "@/components/chat-extras/polls";
import { GroupChallenge } from "@/components/chat-extras/GroupChallenge";
import { stickerBody, type StickerId } from "@/lib/stickers";
import { addMessage, CHAT_MORE, CHAT_PAGE } from "@/lib/chat-merge";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/community/$groupId")({
  // ?spel=… opens a game straight away (from a "jouw beurt" push).
  // ?titel=… comes from 'Praat erover in je groep' under a story and starts the message box.
  validateSearch: (
    s: Record<string, unknown>,
  ): { spel?: string; titel?: string; bericht?: string } => ({
    ...(typeof s["spel"] === "string" ? { spel: s["spel"] } : {}),
    // From a report in Beheer: open the group at that message.
    ...(typeof s["bericht"] === "string" && /^[0-9a-f-]{36}$/i.test(s["bericht"])
      ? { bericht: s["bericht"] }
      : {}),
    ...(typeof s["titel"] === "string" ? { titel: s["titel"].slice(0, 80) } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Groep — CeritaProject" },
      { name: "description", content: "Praat mee in je communitygroep op CeritaProject." },
      { property: "og:title", content: "Groep — CeritaProject" },
      { property: "og:description", content: "Praat mee in je communitygroep op CeritaProject." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <TimeoutGate>
      <GroupPage />
    </TimeoutGate>
  ),
});

// Het toetsenbord van een telefoon bedekt de onderkant van het scherm.
// Deze hook meet hoeveel en houdt het berichtenveld er net boven.
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const read = () =>
      setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    read();
    vv.addEventListener("resize", read);
    vv.addEventListener("scroll", read);
    return () => {
      vv.removeEventListener("resize", read);
      vv.removeEventListener("scroll", read);
    };
  }, []);
  return inset;
}

type PostTableRow = Database["public"]["Tables"]["posts"]["Row"];

/** The group, your membership, the newest messages (older ones on request), members and read marks. */
async function loadGroup(groupId: string, uid: string, limit: number) {
  const [g, m, p, mem, reads] = await Promise.all([
    supabase.from("groups").select("*").eq("id", groupId).maybeSingle(),
    supabase
      .from("group_members")
      .select("user_id")
      .eq("group_id", groupId)
      .eq("user_id", uid)
      .maybeSingle(),
    supabase
      .from("posts")
      .select(
        "*, author:profiles(display_name), post_comments(id, body, author_id, created_at, author:profiles(display_name))",
      )
      .eq("group_id", groupId)
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase
      .from("group_members")
      .select("user_id, profiles(display_name, username)")
      .eq("group_id", groupId),
    supabase.from("group_reads").select("user_id, last_read_at").eq("group_id", groupId),
  ]);
  const members: Mentionable[] = (mem.data ?? []).map((r) => ({
    user_id: r.user_id,
    display_name: (r.profiles as { display_name?: string } | null)?.display_name ?? "Lid",
    username: (r.profiles as { username?: string | null } | null)?.username ?? null,
  }));
  const posts = p.data ?? [];
  return {
    group: g.data,
    isMember: !!m.data,
    posts,
    hasMore: posts.length >= limit,
    members,
    reads: reads.data ?? [],
  };
}
type GroupData = Awaited<ReturnType<typeof loadGroup>>;
type GroupPost = GroupData["posts"][number];

function GroupPage() {
  const { data: admins } = useAdminIds();
  const { data: coaches } = useCoachIds();
  const { groupId } = Route.useParams();
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [replyTo, setReplyTo] = useState<{ id: string; name: string; body: string } | null>(null);
  const uid = me?.user.id;
  const notifyReply = useServerFn(notifyGroupReply);
  const notifyMention = useServerFn(notifyGroupMention);
  const notifyFollowers = useServerFn(notifyGroupFollowers);
  // 'Meldingen voor alle berichten' for this group (own group_prefs row, update-104).
  const { data: notifyAll } = useQuery({
    queryKey: ["group-notify-all", groupId, uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data: row, error } = await supabase
        .from("group_prefs")
        .select("notify_all" as "muted")
        .eq("user_id", uid!)
        .eq("group_id", groupId)
        .maybeSingle();
      if (error) return null;
      return !!(row as unknown as { notify_all?: boolean } | null)?.notify_all;
    },
  });
  async function toggleNotifyAll() {
    if (!uid) return;
    const next = !notifyAll;
    const { data: cur } = await supabase
      .from("group_prefs")
      .select("muted, archived")
      .eq("user_id", uid)
      .eq("group_id", groupId)
      .maybeSingle();
    const { error } = await supabase.from("group_prefs").upsert({
      user_id: uid,
      group_id: groupId,
      muted: next ? false : (cur?.muted ?? false),
      archived: cur?.archived ?? false,
      notify_all: next,
    } as never);
    if (error) {
      toast.error("Dat lukte niet. Probeer het later nog eens.");
      return;
    }
    if (next) askForPush("groep");
    toast.success(
      next
        ? "🔔 Je krijgt nu een melding bij elk bericht in deze groep."
        : "🔕 Je krijgt alleen nog een melding als iemand op jou reageert of je noemt.",
    );
    void qc.invalidateQueries({ queryKey: ["group-notify-all", groupId, uid] });
    void qc.invalidateQueries({ queryKey: ["groups", uid] });
  }
  const bottomRef = useRef<HTMLDivElement>(null);
  const seenPosts = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Het toetsenbord van de telefoon schuift het berichtenveld omhoog; het gesprek blijft erboven staan.
  const inset = useKeyboardInset();
  const { confirmKind, dialog: kindDialog } = useKindCheck();
  const { spel, titel, bericht } = Route.useSearch();
  const navigate = Route.useNavigate();
  const goTo = useNavigate();
  const [editing, setEditing] = useState(false);
  const [openGame, setOpenGame] = useState<string | null>(spel ?? null);
  const { ask: askReason, dialog: reportDialog } = useReportReason();
  const [cardOf, setCardOf] = useState<string | null>(null);
  // Not a member yet? Ask once when the group opens; "Eerst even rondkijken" closes it.
  const [browsing, setBrowsing] = useState(false);
  const [joining, setJoining] = useState(false);
  useEffect(() => {
    if (spel) setOpenGame(spel);
  }, [spel]);
  useChatGamesLive({ groupId });
  usePollsLive(groupId);

  const [limit, setLimit] = useState(CHAT_PAGE);
  const { data } = useQuery({
    queryKey: ["group", groupId, uid, limit],
    enabled: !!uid,
    // "Oudere berichten laden" keeps the current messages on screen while it loads.
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === groupId ? prev : undefined),
    queryFn: () => loadGroup(groupId, uid!, limit),
  });
  const { pick: pickMember, dialog: memberPicker } = useMemberPicker(data?.members ?? [], uid);
  // Put one message on screen directly (from the live channel or after sending).
  const addPost = useCallback(
    (row: PostTableRow) =>
      qc.setQueriesData<GroupData>({ queryKey: ["group", groupId] }, (old) => {
        if (!old) return old;
        const name = old.members.find((m) => m.user_id === row.author_id)?.display_name ?? "Lid";
        const post = {
          ...row,
          author: { display_name: name },
          post_comments: [],
        } as unknown as GroupPost;
        return { ...old, posts: addMessage(old.posts, post, "newest-first") };
      }),
    [groupId, qc],
  );
  const refresh = () => qc.invalidateQueries({ queryKey: ["group", groupId] });

  // Live groepschat: nieuwe of verwijderde berichten verschijnen meteen.
  useEffect(() => {
    const ch = supabase
      .channel(`group-${groupId}`)
      // New messages are added directly; edits and deletions (rare) reload the chat.
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "posts", filter: `group_id=eq.${groupId}` },
        (e) => addPost(e.new as PostTableRow),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "posts", filter: `group_id=eq.${groupId}` },
        () => qc.invalidateQueries({ queryKey: ["group", groupId] }),
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "posts", filter: `group_id=eq.${groupId}` },
        () => qc.invalidateQueries({ queryKey: ["group", groupId] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [groupId, qc, addPost]);

  // Terugkomen uit een ander app-venster: even ophalen zodat niets ontbreekt.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible")
        qc.invalidateQueries({ queryKey: ["group", groupId] });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [groupId, qc]);

  // Deze groepschat staat open: markeer alles als gelezen (met een kleine pauze
  // zodat snel achter elkaar binnenkomende berichten niet telkens opschrijven).
  useEffect(() => {
    if (!uid || !data?.isMember) return;
    const t = setTimeout(() => {
      supabase
        .from("group_reads")
        .upsert({ user_id: uid, group_id: groupId, last_read_at: new Date().toISOString() })
        .then(() => qc.invalidateQueries({ queryKey: ["unread"] }));
    }, 400);
    return () => clearTimeout(t);
  }, [uid, groupId, data?.isMember, data?.posts?.length, qc]);

  const { map: reactionMap, react } = useReactions({
    kind: "post",
    ids: (data?.posts ?? []).map((p) => p.id).reverse(),
    channel: groupId,
  });

  async function join() {
    if (!uid) return;
    setJoining(true);
    const { error } = await supabase
      .from("group_members")
      .insert({ group_id: groupId, user_id: uid });
    setJoining(false);
    // Already a member (e.g. tapped twice)? That is fine, not an error.
    if (error && error.code !== "23505") {
      toast.error(error.message);
      return;
    }
    setBrowsing(true);
    toast.success(`Welkom in ${data?.group?.name ?? "de groep"}! 👋`);
    celebrate("groot");
    askForPush("lid");
    refresh();
    qc.invalidateQueries({ queryKey: ["groups"] });
  }
  async function toggleJoin() {
    if (!data?.isMember) return join();
    const { error } = data?.isMember
      ? await supabase.from("group_members").delete().eq("group_id", groupId).eq("user_id", uid!)
      : await supabase.from("group_members").insert({ group_id: groupId, user_id: uid! });
    if (error) toast.error(error.message);
    refresh();
    qc.invalidateQueries({ queryKey: ["groups"] });
  }
  async function post(
    text: string,
    audio: File | null,
    file: File | null,
    need: NeedId | null = null,
  ) {
    if (!uid) return false;
    const minorsHere =
      !me?.isStaff && !me?.isCoach && ["junior", "senior"].includes(data?.group?.age_group ?? "");
    if (!(await confirmKind(text, { minorsHere }))) return false;
    let path: string | null = null;
    let attachment: Awaited<ReturnType<typeof uploadChatFile>> | null = null;
    try {
      if (audio) path = await uploadChatAudio(audio, uid, "group", groupId);
      if (file) attachment = await uploadChatFile(file, uid, "group", groupId);
      const mentions = parseMentions(text, data?.members ?? []);
      const fallback = attachment
        ? attachmentLabel(attachment.attachment_type, attachment.attachment_name)
        : "🎙️ Spraakmemo";
      const { data: created, error } = await supabase
        .from("posts")
        .insert({
          group_id: groupId,
          author_id: uid,
          body: text || fallback,
          audio_path: path,
          ...attachment,
          reply_to: replyTo?.id ?? null,
          mentions,
          need,
        })
        .select("*")
        .single();
      if (error) throw error;
      if (needsCare(text)) showCareHelp();
      if (replyTo && created) notifyReply({ data: { postId: created.id } }).catch(() => {});
      if (created && mentions.length > 0)
        notifyMention({ data: { postId: created.id } }).catch(() => {});
      if (created) notifyFollowers({ data: { postId: created.id } }).catch(() => {});
      if (created) askForPush("groep");
      setReplyTo(null);
      if (created) addPost(created);
      return true;
    } catch (e) {
      if (path) await supabase.storage.from("chat-audio").remove([path]);
      if (attachment)
        await supabase.storage.from("chat-files").remove([attachment.attachment_path]);
      toast.error(e instanceof Error ? e.message : "Plaatsen lukte niet");
      return false;
    }
  }
  // One-tap kind reply under someone else's message (for members who find writing scary).
  async function quickReply(to: { id: string }, text: string) {
    if (!uid) return false;
    const { data: created, error } = await supabase
      .from("posts")
      .insert({ group_id: groupId, author_id: uid, body: text, reply_to: to.id })
      .select("*")
      .single();
    if (error) {
      toast.error(error.message);
      return false;
    }
    if (created) notifyReply({ data: { postId: created.id } }).catch(() => {});
    if (created) notifyFollowers({ data: { postId: created.id } }).catch(() => {});
    toast.success("Verstuurd 🤍");
    celebrate("klein", { set: "hartjes" });
    if (created) addPost(created);
    return true;
  }
  async function saveGroup(v: { name: string; description: string; emoji: string }) {
    // The creator goes through update_my_group; an admin (not the creator) may change any group.
    const { error } =
      data?.group?.created_by !== uid && me?.isAdmin
        ? await supabase
            .from("groups")
            .update({
              name: v.name.trim(),
              description: v.description.trim() || null,
              ...(v.emoji.trim() ? { emoji: v.emoji.trim() } : {}),
            })
            .eq("id", groupId)
        : await supabase.rpc("update_my_group", {
            _group: groupId,
            _name: v.name,
            _description: v.description,
            _emoji: v.emoji,
          });
    if (error) {
      toast.error(error.message);
      return;
    }
    setEditing(false);
    refresh();
    qc.invalidateQueries({ queryKey: ["groups"] });
    toast.success("Opgeslagen");
  }
  async function closeGroup() {
    const { error } =
      data?.group?.created_by !== uid && me?.isAdmin
        ? await supabase.from("groups").update({ is_archived: true }).eq("id", groupId)
        : await supabase.rpc("close_my_group", { _group: groupId });
    if (error) {
      toast.error(error.message);
      return;
    }
    setEditing(false);
    qc.invalidateQueries({ queryKey: ["groups"] });
    toast.success("De groep is opgeheven.");
    goTo({ to: "/community" });
  }
  async function sendSticker(sticker: StickerId) {
    if (!uid) return;
    const { data: created, error } = await supabase
      .from("posts")
      .insert({ group_id: groupId, author_id: uid, body: stickerBody(sticker), sticker })
      .select("*")
      .single();
    if (error) {
      toast.error("Sticker sturen lukte niet.");
      return;
    }
    addPost(created);
  }
  async function playGame(game: ChatGameId) {
    try {
      const { game_id } = await startChatGame(game, { groupId });
      refresh();
      setOpenGame(game_id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Spelletje starten lukte niet.");
    }
  }
  function closeGame() {
    setOpenGame(null);
    if (spel) navigate({ search: {}, replace: true });
  }
  const nameOf = (pid: string) =>
    pid === uid ? "Jij" : (data?.members.find((m) => m.user_id === pid)?.display_name ?? "Lid");
  async function report(postId: string) {
    const reason = await askReason("Bericht melden");
    if (!reason) return;
    const { error } = await supabase
      .from("reports")
      .insert({ post_id: postId, reporter_id: uid!, reason });
    if (!error) afterReport(reason);
    toast[error ? "error" : "success"](
      error ? "Melden lukte niet" : "Bedankt, een beheerder kijkt ernaar.",
    );
  }
  /** Report a member (not one message) from the ⋯ menu; the admins see who in reported_user. */
  async function reportMember() {
    const who = await pickMember("Wie wil je melden?");
    if (!who) return;
    const name = data?.members.find((m) => m.user_id === who)?.display_name ?? "Lid";
    const reason = await askReason(`${name} melden`);
    if (!reason) return;
    const { error } = await fileReport({
      reporter: uid!,
      person: who,
      reason: `Lid gemeld in groep ${data?.group?.name ?? ""}: ${name} · Reden: ${reason.slice(0, 300)}`,
    });
    toast[error ? "error" : "success"](
      error ? "Melden lukte niet" : "Bedankt, een beheerder kijkt ernaar.",
    );
  }
  /** Block a member: they can no longer send you private messages or chat requests. */
  async function blockMember() {
    const who = await pickMember("Wie wil je blokkeren?");
    if (!who || !uid) return;
    const name = data?.members.find((m) => m.user_id === who)?.display_name ?? "Lid";
    const { error } = await supabase.from("blocks").insert({ blocker_id: uid, blocked_id: who });
    if (error && error.code !== "23505") toast.error("Blokkeren lukte niet");
    else
      toast.success(
        `${name} is geblokkeerd. Jullie kunnen elkaar geen privéberichten meer sturen.`,
      );
  }
  async function remove(postId: string) {
    await supabase.from("posts").delete().eq("id", postId);
    refresh();
  }

  const newestPost = useRef<string | null>(null);
  const keepFromBottom = useRef<number | null>(null);
  const posts = [...(data?.posts ?? [])].reverse();
  // Replies to a message that is not loaded yet: fetch just those messages, so the quote shows in full.
  const missingQuotes = [
    ...new Set(
      posts
        .map((p) => p.reply_to)
        .filter((id): id is string => !!id && !posts.some((x) => x.id === id)),
    ),
  ].sort();
  const { data: olderQuotes } = useQuery({
    queryKey: ["group-quotes", groupId, missingQuotes.join(",")],
    enabled: missingQuotes.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data: rows } = await supabase
        .from("posts")
        .select("id, author_id, body, is_hidden, sticker, created_at")
        .in("id", missingQuotes);
      return rows ?? [];
    },
  });
  const quoteFor = (id: string) => {
    const loaded = posts.find((x) => x.id === id);
    if (loaded) return loaded;
    const row = olderQuotes?.find((x) => x.id === id);
    if (!row) return null;
    const name = data?.members.find((m) => m.user_id === row.author_id)?.display_name ?? "Lid";
    return { ...row, author: { display_name: name } };
  };
  // Tapping a quote jumps to that message, loading older messages until it is on screen.
  const [jumpTo, setJumpTo] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  // Opened from a report: jump to that message once the chat has settled at the bottom.
  const jumpedTo = useRef<string | null>(null);
  const hasPosts = !!data?.posts;
  useEffect(() => {
    if (!bericht || !hasPosts || jumpedTo.current === bericht) return undefined;
    jumpedTo.current = bericht;
    const t = setTimeout(() => setJumpTo(bericht), 1400);
    return () => clearTimeout(t);
  }, [bericht, hasPosts]);
  useEffect(() => {
    if (!jumpTo) return;
    const el = document.getElementById(`msg-${jumpTo}`);
    if (el) {
      // After the scroll position of newly loaded older messages is restored.
      requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "center" }));
      setFlash(jumpTo);
      setJumpTo(null);
      const t = setTimeout(() => setFlash(null), jumpTo === bericht ? 5000 : 1800);
      return () => clearTimeout(t);
    }
    if (!data?.hasMore) {
      setJumpTo(null);
      return undefined;
    }
    const box = scrollRef.current;
    if (box) keepFromBottom.current = box.scrollHeight - box.scrollTop;
    setLimit((n) => n + CHAT_MORE);
    return undefined;
  }, [jumpTo, data?.posts?.length, data?.hasMore]);

  // Nieuw bericht? Blijf onderaan als je daar al stond of als het bericht van jou is.
  useEffect(() => {
    const n = posts.length;
    const first = seenPosts.current === 0;
    const grew = n > seenPosts.current;
    seenPosts.current = n;
    if (!grew) return;
    const el = scrollRef.current;
    if (!el) return;
    // Older messages were loaded above: stay at the same message instead of jumping.
    const newest = posts[n - 1]?.id ?? null;
    const newestChanged = newest !== newestPost.current;
    newestPost.current = newest;
    if (!first && !newestChanged) {
      if (keepFromBottom.current != null) el.scrollTop = el.scrollHeight - keepFromBottom.current;
      keepFromBottom.current = null;
      return;
    }
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 240;
    const mine = posts[n - 1]?.author_id === uid;
    // Open at the newest message, and keep it there while photos load, until the member scrolls.
    // (Not stopped on re-render: reactions or presence would end it too early. It ends by itself.)
    if (first) {
      pinToBottom(el);
      return;
    }
    if (nearBottom || mine) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [posts.length, posts, uid]);

  // Toetsenbord open of dicht? Blijf op het nieuwste bericht staan als je daar al stond.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 300)
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [inset]);

  // Only after every hook above (hooks must run in the same order on every render).
  if (data && !data.group)
    return (
      <p className="pt-6 text-sm text-muted-foreground">Deze groep is niet beschikbaar voor jou.</p>
    );
  return (
    <div className="fixed inset-0 z-40 mx-auto flex max-w-md flex-col bg-background">
      {/* Compacte kop: blijft altijd in beeld, met vaste terugknop naar de groepen */}
      <header className="flex shrink-0 items-center gap-2 bg-ink px-3 pb-2 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] text-ink-foreground">
        <Link
          to="/community"
          aria-label="Terug naar de groepen"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground/15 active:scale-95"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <p className="shrink-0 text-xl">{data?.group?.emoji ?? "💬"}</p>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base leading-tight">{data?.group?.name ?? "Groep"}</h1>
          <p className="truncate text-[11px] opacity-70">{data?.group?.description}</p>
        </div>
        {data?.group && !data.isMember && (
          <Button
            onClick={toggleJoin}
            variant="secondary"
            className="shrink-0 rounded-full px-3 py-1 text-xs"
          >
            Lid worden
          </Button>
        )}
        {data?.group && data.isMember && notifyAll != null && (
          <button
            type="button"
            onClick={() => void toggleNotifyAll()}
            aria-pressed={notifyAll}
            aria-label={
              notifyAll
                ? "Meldingen voor alle berichten staan aan. Tik om uit te zetten."
                : "Meldingen voor alle berichten aanzetten"
            }
            title={notifyAll ? "Meldingen staan aan" : "Meldingen aanzetten"}
            className={`grid size-9 shrink-0 place-items-center rounded-full active:scale-95 ${notifyAll ? "bg-foreground/25" : "bg-foreground/15"}`}
          >
            {notifyAll ? <Bell className="size-5" /> : <BellOff className="size-5 opacity-70" />}
          </button>
        )}
        {data?.group && (
          <ChatMoreMenu
            light
            items={[
              ...(data.group.created_by === uid || me?.isAdmin
                ? [{ emoji: "⚙️", label: "Groep aanpassen", onSelect: () => setEditing(true) }]
                : []),
              ...(data.isMember && notifyAll != null
                ? [
                    {
                      emoji: notifyAll ? "🔕" : "🔔",
                      label: notifyAll
                        ? "Meldingen voor alle berichten uitzetten"
                        : "Meldingen voor alle berichten",
                      onSelect: () => void toggleNotifyAll(),
                    },
                  ]
                : []),
              { emoji: "🚩", label: "Iemand melden", onSelect: () => void reportMember() },
              { emoji: "🚫", label: "Iemand blokkeren", onSelect: () => void blockMember() },
              ...(data.isMember
                ? [
                    "divider" as const,
                    {
                      emoji: "🚪",
                      label: "Groep verlaten",
                      onSelect: () => void toggleJoin(),
                      danger: true,
                    },
                  ]
                : []),
            ]}
          />
        )}
      </header>
      {memberPicker}

      {/* Berichten: eigen scrollgebied dat vanzelf op het nieuwste bericht valt */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 touch-pan-y space-y-2 overflow-y-auto overflow-x-hidden overscroll-x-none px-4 py-3"
      >
        {data?.group && me?.isAdmin && (
          <GroupMembersAdmin groupId={groupId} ageGroup={data.group.age_group} />
        )}
        {data?.group && data?.isMember && !me?.isAdmin && (
          <GroupMembersAdmin groupId={groupId} ageGroup={data.group.age_group} mode="member" />
        )}
        {data?.group && <GroupCheckIn groupId={groupId} uid={uid} isMember={!!data.isMember} />}
        {data?.group && <GroupChallenge groupId={groupId} uid={uid} isMember={!!data.isMember} />}
        {data?.isMember && posts.length > 0 && (
          <p className="text-balance text-center text-[11px] text-muted-foreground">
            Swipe naar rechts om te antwoorden · houd ingedrukt voor een emoji
          </p>
        )}
        {data?.isMember && posts.length > 0 && !posts.some((p) => p.author_id === uid) && (
          <ShyTip groupId={groupId} />
        )}
        {data?.hasMore && (
          <button
            onClick={() => {
              const el = scrollRef.current;
              if (el) keepFromBottom.current = el.scrollHeight - el.scrollTop;
              setLimit((n) => n + CHAT_MORE);
            }}
            className="mx-auto rounded-full bg-secondary px-4 py-1.5 text-xs font-semibold text-secondary-foreground"
          >
            Oudere berichten laden
          </button>
        )}
        {withDayDividers(posts, (p) => p.created_at).map((row) => {
          if (row.kind === "day") return <ChatDayDivider key={row.key} label={row.label} />;
          const p = row.item;
          const mine = p.author_id === uid;
          const quoted = p.reply_to ? quoteFor(p.reply_to) : null;
          return (
            <SwipeRow
              key={p.id}
              enabled={!!data?.isMember}
              onReply={() =>
                setReplyTo({ id: p.id, name: p.author?.display_name ?? "Lid", body: p.body })
              }
              mine={mine}
            >
              <Reactable
                className="max-w-[85%]"
                reactions={reactionMap.get(p.id) ?? []}
                uid={uid}
                mine={mine}
                enabled={!!data?.isMember && !p.is_hidden}
                onReact={(e) => uid && react(p.id, e, uid)}
              >
                <article
                  id={`msg-${p.id}`}
                  className={`max-w-full scroll-mt-24 rounded-2xl p-3 transition-shadow ${flash === p.id ? "ring-2 ring-primary" : ""} ${p.sticker && !p.is_hidden ? "bg-transparent" : `shadow-soft ${mine ? "bg-accent" : "bg-card"}`}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p
                      className="truncate text-sm font-semibold"
                      style={{ color: colorFor(p.author_id) }}
                    >
                      {mine ? (
                        "Jij"
                      ) : (
                        <button
                          type="button"
                          onClick={() => setCardOf(p.author_id)}
                          className="font-semibold hover:underline"
                          aria-label={`Profiel van ${p.author?.display_name ?? "dit lid"} bekijken`}
                        >
                          {p.author?.display_name ?? "Lid"}
                        </button>
                      )}
                      {admins?.has(p.author_id) && (
                        <Shield
                          aria-label="Beheerder"
                          className="ml-1 inline size-3.5 text-foreground"
                          fill="currentColor"
                        />
                      )}
                      {coaches?.has(p.author_id) && (
                        <GraduationCap
                          aria-label="Coach"
                          className="ml-1 inline size-3.5 text-primary"
                        />
                      )}
                    </p>
                    <div className="flex shrink-0 gap-1">
                      {data?.isMember && (
                        <button
                          aria-label="Reageren"
                          onClick={() =>
                            setReplyTo({
                              id: p.id,
                              name: p.author?.display_name ?? "Lid",
                              body: p.body,
                            })
                          }
                          className="p-1 text-muted-foreground"
                        >
                          <Reply className="size-4" />
                        </button>
                      )}
                      {(mine || me?.isAdmin) && (
                        <button
                          aria-label="Verwijderen"
                          onClick={() => remove(p.id)}
                          className="p-1 text-muted-foreground"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                      {!mine && (
                        <button
                          aria-label="Melden"
                          onClick={() => report(p.id)}
                          className="p-1 text-muted-foreground"
                        >
                          <Flag className="size-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  {quoted && (
                    <button
                      type="button"
                      onClick={() => setJumpTo(quoted.id)}
                      aria-label="Ga naar dit bericht"
                      className="mt-1 block w-full rounded-lg border-l-4 bg-muted/70 px-2 py-1 text-left text-xs"
                      style={{ borderColor: colorFor(quoted.author_id) }}
                    >
                      <span
                        className="block font-semibold"
                        style={{ color: colorFor(quoted.author_id) }}
                      >
                        {quoted.author?.display_name ?? "Lid"}
                      </span>
                      <span className="block whitespace-pre-wrap break-words text-muted-foreground">
                        {quoted.is_hidden
                          ? "Verborgen door moderatie"
                          : quoted.sticker
                            ? "Sticker"
                            : quoted.body}
                      </span>
                    </button>
                  )}
                  {p.reply_to && !quoted && (missingQuotes.length === 0 || olderQuotes) && (
                    <p className="mt-1 text-xs italic text-muted-foreground">
                      Reactie op een verwijderd bericht
                    </p>
                  )}
                  {p.is_hidden && (
                    <p className="text-xs text-destructive">Verborgen door moderatie</p>
                  )}
                  {!p.is_hidden && <NeedBadge need={p.need} mine={mine} />}
                  {p.sticker && !p.is_hidden ? (
                    <StickerView id={p.sticker} />
                  ) : p.poll_id && !p.is_hidden ? (
                    <PollCard pollId={p.poll_id} uid={uid} canVote={!!data?.isMember} />
                  ) : p.game_id && !p.is_hidden ? (
                    <GameCard
                      gameId={p.game_id}
                      uid={uid}
                      nameOf={nameOf}
                      onOpen={() => setOpenGame(p.game_id)}
                    />
                  ) : (
                    <p className="mt-1 whitespace-pre-wrap text-sm">
                      {splitMentions(p.body).map((part, i) =>
                        part.mention ? (
                          <span
                            key={i}
                            className="rounded-md bg-primary/15 px-1 font-semibold text-primary"
                          >
                            {part.text}
                          </span>
                        ) : (
                          <span key={i}>{part.text}</span>
                        ),
                      )}
                    </p>
                  )}
                  {p.audio_path && !p.is_hidden && <ChatAudio path={p.audio_path} />}
                  {p.attachment_path && !p.is_hidden && (
                    <ChatAttachment
                      path={p.attachment_path}
                      name={p.attachment_name}
                      type={p.attachment_type}
                    />
                  )}
                  {!mine &&
                    data?.isMember &&
                    !p.is_hidden &&
                    !p.sticker &&
                    !p.poll_id &&
                    !p.game_id && <QuickReplies need={p.need} onSend={(t) => quickReply(p, t)} />}
                  <p className="mt-1 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
                    {!isToday(p.created_at) && <span>{shortDay(p.created_at)}</span>}
                    {new Date(p.created_at).toLocaleTimeString("nl-NL", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {mine && <ReadMark readers={readersOf(p.created_at)} />}
                  </p>
                </article>
              </Reactable>
            </SwipeRow>
          );
        })}
        {data && data.posts.length === 0 && (
          <p className="pt-6 text-center text-sm text-muted-foreground">
            Nog geen berichten. Wees de eerste!
          </p>
        )}
        <div ref={bottomRef} />
      </div>
      {data?.group && (data.group.created_by === uid || me?.isAdmin) && (
        <GroupForm
          open={editing}
          onOpenChange={setEditing}
          onSubmit={saveGroup}
          onCloseGroup={closeGroup}
          initial={{
            name: data.group.name,
            description: data.group.description ?? "",
            emoji: data.group.emoji ?? "💬",
          }}
        />
      )}
      {kindDialog}
      {reportDialog}
      <MemberCard userId={cardOf} onClose={() => setCardOf(null)} />
      {openGame && (
        <GameScreen
          gameId={openGame}
          uid={uid}
          nameOf={nameOf}
          onClose={closeGame}
          onRematch={playGame}
        />
      )}

      {data?.group && !data.isMember && (
        <div className="shrink-0 border-t bg-card px-4 py-3">
          <Button disabled={joining} onClick={join} className="h-12 w-full rounded-full text-base">
            👋 Word lid om mee te praten
          </Button>
        </div>
      )}
      {data?.group && (
        <JoinGroupDialog
          open={!data.isMember && !browsing}
          group={data.group}
          memberCount={data.members?.length ?? 0}
          busy={joining}
          onJoin={join}
          onBrowse={() => setBrowsing(true)}
        />
      )}
      {data?.isMember && (
        <ChatComposer
          onGame={playGame}
          onSticker={sendSticker}
          groupId={groupId}
          onPoll={refresh}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          onSend={post}
          inset={inset}
          members={(data.members ?? []).filter((m) => m.user_id !== uid)}
          initialText={titel ? storyTalkStarter(titel) : ""}
          lastPollAt={[...posts].reverse().find((x) => x.poll_id)?.created_at ?? null}
        />
      )}
    </div>
  );

  // Hoeveel groepsleden (behalve jij) dit bericht al hebben gezien.
  function readersOf(createdAt: string) {
    return (data?.reads ?? []).filter((r) => r.user_id !== uid && r.last_read_at > createdAt)
      .length;
  }
}

// Leesvinkje bij je eigen bericht: één vinkje = verstuurd, dubbel roze vinkje = gelezen.
function ReadMark({ readers }: { readers: number }) {
  if (readers > 0)
    return (
      <span
        className="flex items-center gap-0.5 text-primary"
        title={`Gelezen door ${readers} ${readers === 1 ? "lid" : "leden"}`}
      >
        <CheckCheck className="size-3.5" /> {readers}
      </span>
    );
  return <Check className="size-3.5" aria-label="Verstuurd" />;
}

function ChatComposer({
  replyTo,
  onCancelReply,
  onSend,
  inset,
  members,
  onGame,
  onSticker,
  groupId,
  onPoll,
  initialText = "",
  lastPollAt,
}: {
  initialText?: string;
  lastPollAt: string | null;
  onGame: (game: ChatGameId) => Promise<void>;
  onSticker: (sticker: StickerId) => Promise<void>;
  groupId: string;
  onPoll: () => void;
  replyTo: { id: string; name: string; body: string } | null;
  onCancelReply: () => void;
  onSend: (
    text: string,
    audio: File | null,
    file: File | null,
    need: NeedId | null,
  ) => Promise<boolean>;
  inset: number;
  members: Mentionable[];
}) {
  const [body, setBody] = useState(initialText);
  const [audio, setAudio] = useState<File | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [need, setNeed] = useState<NeedId | null>(null);
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [extras, setExtras] = useState(false);
  const hasExtra = !!file || !!audio || recording;
  const taRef = useRef<HTMLTextAreaElement>(null);

  // Typ je @? Dan verschijnt een lijstje met groepsleden om te taggen.
  const atMatch = /(?:^|\s)@([A-Za-z0-9_.-]*)$/.exec(body);
  const suggestions = atMatch
    ? members
        .filter((m) => {
          const q = atMatch[1]!.toLowerCase();
          return (
            (m.username ?? "").toLowerCase().startsWith(q) ||
            m.display_name.toLowerCase().replace(/\s+/g, "").startsWith(q)
          );
        })
        .slice(0, 5)
    : [];

  function pickMember(m: Mentionable) {
    const tag = m.username ?? m.display_name.replace(/\s+/g, "");
    setBody((b) => b.replace(/@[A-Za-z0-9_.-]*$/, `@${tag} `));
    taRef.current?.focus();
  }

  // Het veld groeit mee met je tekst, van één regel tot een paar regels.
  useLayoutEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(120, Math.max(40, ta.scrollHeight))}px`;
  }, [body]);

  // Iemand aanklikken om te reageren? Zet de cursor meteen in het veld.
  useEffect(() => {
    if (replyTo) taRef.current?.focus();
  }, [replyTo]);

  async function submit() {
    const text = body.trim();
    if (sending || recording || (!text && !audio && !file)) return;
    setSending(true);
    // Clear the box right away; if posting doesn't go through, the text comes back.
    setBody("");
    try {
      if (await onSend(text, audio, file, need)) {
        setAudio(null);
        setFile(null);
        setNeed(null);
      } else setBody((cur) => cur || text);
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="shrink-0 border-t border-border/30 bg-background px-3 pt-2"
      style={{
        paddingBottom: `calc(max(env(safe-area-inset-bottom), 0.75rem) + ${inset}px)`,
        transition: "padding-bottom 0.15s ease-out",
      }}
    >
      {suggestions.length > 0 && (
        <div className="mb-2 overflow-hidden rounded-2xl bg-card shadow-soft">
          {suggestions.map((m) => (
            <button
              key={m.user_id}
              type="button"
              onClick={() => pickMember(m)}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm active:bg-muted"
            >
              <span className="font-semibold text-primary">
                @{m.username ?? m.display_name.replace(/\s+/g, "")}
              </span>
              <span className="text-muted-foreground">{m.display_name}</span>
            </button>
          ))}
        </div>
      )}
      {!replyTo && !body && !extras && (
        <PollTip
          groupId={groupId}
          lastPollAt={lastPollAt}
          day={new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" })}
          onCreated={onPoll}
        />
      )}
      <div className="rounded-3xl bg-card p-2 shadow-soft">
        {replyTo && (
          <div className="mb-2 flex items-start justify-between rounded-xl bg-muted px-3 py-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold">Reageer op {replyTo.name}</p>
              <p className="line-clamp-1 text-muted-foreground">{replyTo.body}</p>
            </div>
            <button aria-label="Annuleren" onClick={onCancelReply} className="shrink-0 p-1">
              <X className="size-4" />
            </button>
          </div>
        )}
        {/* Typing something? Then you can say what you'd like from others. */}
        {(body.trim().length > 0 || need) && <NeedPicker value={need} onChange={setNeed} />}
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setExtras((v) => !v)}
            aria-expanded={extras || hasExtra}
            aria-label="Foto, spraak, sticker, peiling of spelletje"
            title="Meer"
            className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-transform ${extras || hasExtra ? "rotate-45 bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
          >
            <Plus className="size-5" />
          </button>
          <textarea
            ref={taRef}
            disabled={sending}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={2000}
            rows={1}
            enterKeyHint="send"
            placeholder="Typ een bericht…"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            className="min-h-10 min-w-0 flex-1 resize-none rounded-2xl border border-input bg-background px-3 py-2 text-sm"
          />
          <Button
            size="icon"
            onClick={submit}
            disabled={sending || recording || (!body.trim() && !audio && !file)}
            aria-label="Versturen"
            title="Versturen"
            className="shrink-0"
          >
            <Send className="size-4" />
          </Button>
        </div>
        {(extras || hasExtra) && (
          <div className="mt-2 flex flex-wrap items-center gap-2 animate-in fade-in slide-in-from-bottom-1">
            <ChatAttachmentPicker file={file} onChange={setFile} disabled={sending} />
            <ChatVoiceMemo
              file={audio}
              onChange={setAudio}
              disabled={sending}
              onRecordingChange={setRecording}
            />
            <StickerPicker
              onPick={async (s) => {
                await onSticker(s);
                setExtras(false);
              }}
              disabled={sending}
            />
            <PollComposer
              groupId={groupId}
              onCreated={() => {
                onPoll();
                setExtras(false);
              }}
              disabled={sending}
            />
            <GamePicker
              onPick={async (g) => {
                await onGame(g);
                setExtras(false);
              }}
              disabled={sending}
              inGroup
            />
          </div>
        )}
      </div>
    </div>
  );
}

function colorFor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `var(--chat-${(h % 6) + 1})`;
}

function SwipeRow({
  children,
  onReply,
  enabled,
  mine,
}: {
  children: React.ReactNode;
  onReply: () => void;
  enabled: boolean;
  mine: boolean;
}) {
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      className={`relative flex min-w-0 max-w-full touch-pan-y ${mine ? "justify-end" : "justify-start"}`}
      onTouchStart={(e) => {
        if (enabled) start.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY };
      }}
      onTouchMove={(e) => {
        if (!start.current) return;
        const x = e.touches[0]!.clientX - start.current.x;
        const y = Math.abs(e.touches[0]!.clientY - start.current.y);
        if (y > 30) {
          start.current = null;
          setDx(0);
          return;
        }
        setDx(Math.max(0, Math.min(80, x)));
      }}
      onTouchEnd={() => {
        if (dx > 55) {
          onReply();
          navigator.vibrate?.(15);
        }
        setDx(0);
        start.current = null;
      }}
    >
      {dx > 10 && (
        <Reply
          className="absolute left-1 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          style={{ opacity: dx / 60 }}
        />
      )}
      <div className="contents">
        <div
          style={{ transform: `translateX(${dx}px)`, transition: dx ? "none" : "transform 0.2s" }}
          className={`flex w-full ${mine ? "justify-end" : "justify-start"}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
