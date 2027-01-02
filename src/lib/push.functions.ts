import { SEXUAL_REASON } from "@/lib/report-actions";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// The public Firebase web settings, read at runtime (they are not secret), plus the names of any
// that are missing or look wrong. Lets push work without depending on a rebuild in Vercel.
export const getFirebaseWebConfig = createServerFn({ method: "GET" }).handler(async () => {
  const { resolveFirebaseConfig } = await import("@/lib/firebase-config");
  return resolveFirebaseConfig(process.env);
});

type Push = {
  title: string;
  body: string;
  link: string;
  tag: string;
  urgent?: boolean;
  /** iPhone app only: a sound file in the app (e.g. SIGNUP_SOUND); others hear their default sound. */
  sound?: string;
};

// Sends one push to every registered device of a user. Removes stale tokens.
// Skipped during the member's quiet hours, unless it is urgent (care signals for admins).
export async function pushToUser(userId: string, msg: Push) {
  const { fcmServiceAccount, sendFcm } = await import("@/lib/fcm.server");
  const { apnsConfig, sendApns } = await import("@/lib/apns.server");
  const { isApnsToken, apnsDeviceToken, apnsTokenGone } = await import("@/lib/apns");
  const sa = fcmServiceAccount();
  const apns = apnsConfig();
  if (!sa && !apns) return 0;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (!msg.urgent) {
    const { data: prefs } = await supabaseAdmin
      .from("profiles")
      .select("quiet_start, quiet_end")
      .eq("id", userId)
      .maybeSingle();
    const { dutchHourNow, inQuietHours } = await import("@/lib/quiet-hours");
    if (inQuietHours(dutchHourNow(), prefs?.quiet_start, prefs?.quiet_end)) return 0;
  }
  const { data: tokens } = await supabaseAdmin
    .from("push_tokens")
    .select("token")
    .eq("user_id", userId);
  let sent = 0;
  for (const { token } of tokens ?? []) {
    // iPhone app: straight through Apple.
    if (isApnsToken(token)) {
      if (!apns) continue;
      const r = await sendApns(apns, apnsDeviceToken(token), msg);
      if (r.status === 200) sent++;
      else {
        console.error(`APNs send failed [${r.status}]: ${r.reason}`);
        if (apnsTokenGone(r.status, r.reason))
          await supabaseAdmin.from("push_tokens").delete().eq("token", token);
      }
      continue;
    }
    if (!sa) continue;
    const res = await sendFcm(sa, {
      token,
      notification: { title: msg.title, body: msg.body },
      data: { link: msg.link },
      webpush: {
        notification: { tag: msg.tag, renotify: true, icon: "/apple-touch-icon.png" },
        fcm_options: { link: msg.link },
      },
    });
    if (res.ok) sent++;
    else {
      const body = await res.text();
      console.error(`FCM send failed [${res.status}]: ${body}`);
      if (res.status === 404 || res.status === 400)
        await supabaseAdmin.from("push_tokens").delete().eq("token", token);
    }
  }
  return sent;
}

async function senderName(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .maybeSingle();
  return data?.display_name ?? "Iemand";
}

// Push to the recipient of a chat request. Only the requester of a pending request may trigger it.
export const notifyChatRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ convId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: conv } = await context.supabase
      .from("conversations")
      .select("id, user_a, user_b, requested_by, status")
      .eq("id", data.convId)
      .maybeSingle();
    if (!conv || conv.requested_by !== context.userId || conv.status !== "pending")
      return { sent: 0 };
    const recipient = conv.user_a === context.userId ? conv.user_b : conv.user_a;
    const name = await senderName(context.userId);
    const sent = await pushToUser(recipient, {
      title: "Nieuw chatverzoek",
      body: `${name} wil met je chatten.`,
      link: "/berichten",
      tag: `req-${conv.id}`,
    });
    return { sent };
  });

// Push to the other party when a new private message is sent. Only the sender of that message may trigger it.
export const notifyNewMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ messageId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: msg } = await context.supabase
      .from("direct_messages")
      .select("id, body, sender_id, conversation_id")
      .eq("id", data.messageId)
      .maybeSingle();
    if (!msg || msg.sender_id !== context.userId) return { sent: 0 };
    const { data: conv } = await context.supabase
      .from("conversations")
      .select("user_a, user_b")
      .eq("id", msg.conversation_id)
      .maybeSingle();
    if (!conv) return { sent: 0 };
    const recipient = conv.user_a === context.userId ? conv.user_b : conv.user_a;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pref } = await supabaseAdmin
      .from("conversation_prefs")
      .select("muted")
      .eq("user_id", recipient)
      .eq("conversation_id", msg.conversation_id)
      .maybeSingle();
    if (pref?.muted) return { sent: 0 };
    const name = await senderName(context.userId);
    const preview = msg.body.length > 120 ? `${msg.body.slice(0, 117)}...` : msg.body;
    const sent = await pushToUser(recipient, {
      title: name,
      body: preview,
      link: `/berichten/${msg.conversation_id}`,
      tag: `conv-${msg.conversation_id}`,
    });
    return { sent };
  });

// Admin-only: sends an announcement push to every registered device and logs it.
export const sendAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ title: z.string().trim().min(1).max(60), body: z.string().trim().min(1).max(200) })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen beheerders kunnen aankondigingen sturen.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin.from("push_tokens").select("user_id");
    const users = [...new Set((rows ?? []).map((r) => r.user_id))];
    const tag = `ann-${Date.now()}`;
    let sent = 0;
    for (const u of users)
      sent += await pushToUser(u, { title: data.title, body: data.body, link: "/home", tag });
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      action: "announcement",
      target_table: "push_tokens",
      details: { title: data.title, body: data.body, sent },
    });
    return { sent, users: users.length };
  });

// Push to the other party when someone starts a (video)call. Only allowed when the caller may call in this chat.
export const notifyCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ convId: z.string().uuid(), video: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: ok } = await context.supabase.rpc("can_call", { _conv: data.convId });
    if (!ok) return { sent: 0 };
    const { data: conv } = await context.supabase
      .from("conversations")
      .select("user_a, user_b")
      .eq("id", data.convId)
      .maybeSingle();
    if (!conv) return { sent: 0 };
    const recipient = conv.user_a === context.userId ? conv.user_b : conv.user_a;
    const name = await senderName(context.userId);
    const sent = await pushToUser(recipient, {
      title: data.video ? "📹 Inkomend videogesprek" : "📞 Inkomend gesprek",
      body: `${name} belt je. Tik om op te nemen.`,
      link: `/berichten/${data.convId}`,
      tag: `call-${data.convId}`,
    });
    return { sent };
  });

// Admin-only: push to the buyer when an order is shipped or gets a tracking code.
export const notifyOrderUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isOwner } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "owner",
    });
    if (!isOwner) throw new Error("Alleen de eigenaar.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("shop_orders")
      .select("user_id, status, tracking_code")
      .eq("id", data.orderId)
      .maybeSingle();
    if (!order || order.status !== "verzonden") return { sent: 0 };
    const sent = await pushToUser(order.user_id, {
      title: "📦 Je bestelling is onderweg!",
      body: order.tracking_code
        ? `Track&trace: ${order.tracking_code}`
        : "Je Game Clicks is verzonden.",
      link: "/shop",
      tag: `order-${data.orderId}`,
    });
    return { sent };
  });

// Admin-only: push to everyone when a new story is published.
export const notifyNewArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ title: z.string().trim().min(1).max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen beheerders.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin.from("push_tokens").select("user_id");
    const users = [...new Set((rows ?? []).map((r) => r.user_id))];
    let sent = 0;
    for (const u of users)
      sent += await pushToUser(u, {
        title: "📖 Nieuw verhaal",
        body: data.title,
        link: "/ontdekken",
        tag: `art-${Date.now()}`,
      });
    return { sent, users: users.length };
  });

// Push to the author of a group post when someone replies directly to it (skips self-replies and muted groups).
export const notifyGroupReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ postId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: post } = await context.supabase
      .from("posts")
      .select("id, body, author_id, group_id, reply_to")
      .eq("id", data.postId)
      .maybeSingle();
    if (!post || post.author_id !== context.userId || !post.reply_to) return { sent: 0 };
    const { data: parent } = await context.supabase
      .from("posts")
      .select("author_id")
      .eq("id", post.reply_to)
      .maybeSingle();
    if (!parent || parent.author_id === context.userId) return { sent: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pref } = await supabaseAdmin
      .from("group_prefs")
      .select("muted")
      .eq("user_id", parent.author_id)
      .eq("group_id", post.group_id)
      .maybeSingle();
    if (pref?.muted) return { sent: 0 };
    const { data: g } = await supabaseAdmin
      .from("groups")
      .select("name")
      .eq("id", post.group_id)
      .maybeSingle();
    const name = await senderName(context.userId);
    const preview = post.body.length > 120 ? `${post.body.slice(0, 117)}...` : post.body;
    const sent = await pushToUser(parent.author_id, {
      title: `↩️ ${name} reageerde op jou${g?.name ? ` in ${g.name}` : ""}`,
      body: preview,
      link: `/community/${post.group_id}`,
      tag: `reply-${post.id}`,
    });
    return { sent };
  });

// Push to members who switched on 'Meldingen voor alle berichten' for this group (update-104).
// Only the author of the post may trigger it. One notification per group: a newer one replaces the older.
export const notifyGroupFollowers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ postId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: post } = await context.supabase
      .from("posts")
      .select("id, body, author_id, group_id, reply_to, mentions, is_hidden")
      .eq("id", data.postId)
      .maybeSingle();
    if (!post || post.author_id !== context.userId || post.is_hidden) return { sent: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prefs, error } = await supabaseAdmin
      .from("group_prefs")
      .select("user_id, notify_all, muted")
      .eq("group_id", post.group_id)
      .eq("notify_all" as never, true as never);
    if (error || !prefs?.length) return { sent: 0 };
    const followers = prefs as unknown as {
      user_id: string;
      notify_all: boolean;
      muted: boolean;
    }[];
    const [{ data: members }, { data: parent }, { data: g }] = await Promise.all([
      supabaseAdmin
        .from("group_members")
        .select("user_id")
        .eq("group_id", post.group_id)
        .in(
          "user_id",
          followers.map((f) => f.user_id),
        ),
      post.reply_to
        ? supabaseAdmin.from("posts").select("author_id").eq("id", post.reply_to).maybeSingle()
        : Promise.resolve({ data: null }),
      supabaseAdmin.from("groups").select("name").eq("id", post.group_id).maybeSingle(),
    ]);
    const { followPushTargets, mentionPushTargets } = await import("@/lib/groups");
    const already = [
      ...(parent?.author_id ? [parent.author_id] : []),
      ...mentionPushTargets(post.mentions, context.userId),
    ];
    const targets = followPushTargets(
      followers,
      (members ?? []).map((m) => m.user_id),
      context.userId,
      already,
    );
    if (targets.length === 0) return { sent: 0 };
    const name = await senderName(context.userId);
    const preview = post.body.length > 120 ? `${post.body.slice(0, 117)}...` : post.body;
    let sent = 0;
    for (const u of targets) {
      sent += await pushToUser(u, {
        title: `💬 ${name}${g?.name ? ` in ${g.name}` : ""}`,
        body: preview,
        link: `/community/${post.group_id}`,
        tag: `group-${post.group_id}`,
      });
    }
    return { sent };
  });

// Parents' forum (update-107): push to the author of a topic when someone else replies. Only the
// author of that reply may trigger it. The push never contains the reply or the replier's name (posts
// can be anonymous and about children); one notification per topic replaces the older one.
export const notifyForumReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ replyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (k: string, v: string) => { maybeSingle: () => Promise<{ data: unknown }> };
        };
      };
    };
    const { data: reply } = (await db
      .from("parent_forum_replies")
      .select("id, topic_id, author_id, hidden_at")
      .eq("id", data.replyId)
      .maybeSingle()) as {
      data: { topic_id: string; author_id: string; hidden_at: string | null } | null;
    };
    if (!reply || reply.author_id !== context.userId || reply.hidden_at) return { sent: 0 };
    const { data: topic } = (await db
      .from("parent_forum_topics")
      .select("id, author_id, title, notify, hidden_at")
      .eq("id", reply.topic_id)
      .maybeSingle()) as {
      data: {
        id: string;
        author_id: string;
        title: string;
        notify: boolean;
        hidden_at: string | null;
      } | null;
    };
    if (!topic || !topic.notify || topic.hidden_at || topic.author_id === context.userId)
      return { sent: 0 };
    const title = topic.title.length > 80 ? `${topic.title.slice(0, 77)}...` : topic.title;
    const sent = await pushToUser(topic.author_id, {
      title: "💬 Nieuwe reactie op je bericht in het ouderforum",
      body: title,
      link: `/forum/${topic.id}`,
      tag: `forum-${topic.id}`,
    });
    return { sent };
  });

// Push to group members mentioned with @username in a post. Only the author of that post may trigger it.
export const notifyGroupMention = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ postId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: post } = await context.supabase
      .from("posts")
      .select("id, body, author_id, group_id, mentions")
      .eq("id", data.postId)
      .maybeSingle();
    if (!post || post.author_id !== context.userId) return { sent: 0 };
    // Only the first few tagged people get a push, so tagging everyone can't flood a group.
    const { mentionPushTargets } = await import("@/lib/groups");
    const targets = mentionPushTargets(post.mentions, context.userId);
    if (targets.length === 0) return { sent: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: prefs }, { data: g }] = await Promise.all([
      supabaseAdmin
        .from("group_prefs")
        .select("user_id, muted")
        .eq("group_id", post.group_id)
        .in("user_id", targets),
      supabaseAdmin.from("groups").select("name").eq("id", post.group_id).maybeSingle(),
    ]);
    const muted = new Set((prefs ?? []).filter((p) => p.muted).map((p) => p.user_id));
    const name = await senderName(context.userId);
    const preview = post.body.length > 120 ? `${post.body.slice(0, 117)}...` : post.body;
    let sent = 0;
    for (const u of targets) {
      if (muted.has(u)) continue;
      sent += await pushToUser(u, {
        title: `@ ${name} noemde jou${g?.name ? ` in ${g.name}` : ""}`,
        body: preview,
        link: `/community/${post.group_id}`,
        tag: `mention-${post.id}`,
      });
    }
    return { sent };
  });

// Push to the invited person when a group member invites them. Only the inviter may trigger it.
export const notifyGroupInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ inviteId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: inv } = await context.supabase
      .from("group_invites")
      .select("id, group_id, inviter_id, invitee_id, status")
      .eq("id", data.inviteId)
      .maybeSingle();
    if (!inv || inv.inviter_id !== context.userId || inv.status !== "pending") return { sent: 0 };
    const name = await senderName(context.userId);
    const { data: g } = await context.supabase
      .from("groups")
      .select("name, emoji")
      .eq("id", inv.group_id)
      .maybeSingle();
    const sent = await pushToUser(inv.invitee_id, {
      title: `👋 ${name} nodigt je uit`,
      body: `Kom je in de groep ${g?.emoji ?? ""} ${g?.name ?? ""}?`.trim(),
      link: "/community",
      tag: `ginv-${inv.id}`,
    });
    return { sent };
  });

// Admin-only: turn push for Nieuws on or off for yourself; turning it on also schedules the 5-minute check
// on this app's own address.
export const setAdminNewsPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ on: z.boolean(), origin: z.string().url().startsWith("https://") }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen voor beheerders.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("admin_news_seen")
      .upsert({ user_id: context.userId, push: data.on }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    if (data.on) {
      const { error: cronError } = await supabaseAdmin.rpc("schedule_admin_news_push", {
        site_url: data.origin,
      });
      if (cronError) throw new Error(cronError.message);
    }
    return { on: data.on };
  });

// Admin-only: answer a member's message (or mark it as read). The member gets a push when answered.
export const answerAdminMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), reply: z.string().trim().max(2000).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("answer_admin_message", {
      _message: data.id,
      _reply: data.reply ?? "",
    });
    if (error) throw new Error(error.message);
    if (data.reply) {
      const { data: msg } = await context.supabase
        .from("admin_messages")
        .select("user_id")
        .eq("id", data.id)
        .maybeSingle();
      if (msg)
        await pushToUser(msg.user_id, {
          title: "💌 Antwoord van de beheerders",
          body: "Je hebt een antwoord op je bericht.",
          link: "/contact",
          tag: `antwoord-${data.id}`,
        });
    }
    return { ok: true };
  });

// Owner only: tell the member that their return moved on (address mailed, package received, refused).
export const notifyReturnUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ returnId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isOwner } = await context.supabase.rpc("is_owner", { _user_id: context.userId });
    if (!isOwner) return { sent: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: ret } = await supabaseAdmin
      .from("shop_returns")
      .select("user_id, status")
      .eq("id", data.returnId)
      .maybeSingle();
    if (!ret) return { sent: 0 };
    const { returnStatus } = await import("@/lib/returns");
    const sent = await pushToUser(ret.user_id, {
      title: `📦 Je retour: ${returnStatus(ret.status).label.toLowerCase()}`,
      body: returnStatus(ret.status).member,
      link: "/shop",
      tag: `retour-${data.returnId}`,
    });
    return { sent };
  });

// Push to the other player of a chat game after a move: "jouw beurt" or the result. Only a player may trigger it.
export const notifyGameMove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ gameId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: game } = await context.supabase
      .from("chat_games")
      .select("id, game, group_id, conversation_id, players, turn, status, winner")
      .eq("id", data.gameId)
      .maybeSingle();
    if (!game || !game.players.includes(context.userId)) return { sent: 0 };
    const recipient = game.players.find((p) => p !== context.userId);
    if (!recipient || (game.status !== "klaar" && game.turn !== recipient)) return { sent: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pref } = game.group_id
      ? await supabaseAdmin
          .from("group_prefs")
          .select("muted")
          .eq("user_id", recipient)
          .eq("group_id", game.group_id)
          .maybeSingle()
      : await supabaseAdmin
          .from("conversation_prefs")
          .select("muted")
          .eq("user_id", recipient)
          .eq("conversation_id", game.conversation_id!)
          .maybeSingle();
    if (pref?.muted) return { sent: 0 };
    const { gamePushText } = await import("@/lib/chat-games");
    const text = gamePushText(game.game, {
      name: await senderName(context.userId),
      status: game.status,
      youWon: game.winner === recipient,
      draw: game.status === "klaar" && !game.winner,
    });
    const sent = await pushToUser(recipient, {
      ...text,
      link: game.group_id
        ? `/community/${game.group_id}?spel=${game.id}`
        : `/berichten/${game.conversation_id}?spel=${game.id}`,
      tag: `game-${game.id}`,
    });
    return { sent };
  });

// Push to someone who just got a compliment. Does not say who sent it; only the sender may trigger it, within a minute.
export const notifyCompliment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ to: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: sent } = await supabaseAdmin
      .from("compliments")
      .select("id")
      .eq("from_id", context.userId)
      .eq("to_id", data.to)
      .gt("created_at", new Date(Date.now() - 60_000).toISOString())
      .limit(1);
    if (!sent?.length) return { sent: 0 };
    const pushed = await pushToUser(data.to, {
      title: "💐 Je kreeg een compliment!",
      body: "Iemand vindt jou echt leuk. Kijk op je complimentenmuur.",
      link: "/complimenten",
      tag: "compliment",
    });
    return { sent: pushed };
  });

// Admin only: sends a test email to yourself through Resend and returns the real reason when it
// fails (missing setting, domain not verified, wrong key), so email problems can be found in-app.
export const sendTestEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { to?: string } | undefined) =>
    z.object({ to: z.string().trim().email().optional().or(z.literal("")) }).parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen voor beheerders.");
    const missing = ["RESEND_API_KEY", "SEND_EMAIL_HOOK_SECRET", "SUPABASE_URL"].filter(
      (k) => !process.env[k]?.trim(),
    );
    if (missing.length)
      return {
        ok: false,
        message: `Deze staan niet in Vercel (Production): ${missing.join(", ")}`,
      };
    const to = data.to || (typeof context.claims.email === "string" ? context.claims.email : "");
    if (!to) return { ok: false, message: "Je account heeft geen e-mailadres." };
    const from = process.env["EMAIL_FROM"] ?? "CeritaProject <noreply@notify.ceritaproject.nl>";
    // The real "Wachtwoord vergeten" email, rendered and sent exactly like the Supabase hook does,
    // so a failure here shows what goes wrong inside the hook.
    const { mailsFor, sendWithResend } = await import("@/lib/auth-email.server");
    const site = "https://app.ceritaproject.nl";
    const [mail] = mailsFor(
      {
        user: { email: to },
        email_data: {
          token: "000000",
          token_hash: "test",
          redirect_to: `${site}/reset-password`,
          email_action_type: "recovery",
          site_url: site,
        },
      },
      process.env["SUPABASE_URL"]!.trim(),
      site,
    );
    try {
      await sendWithResend(process.env["RESEND_API_KEY"]!.trim(), from, mail!);
      return {
        ok: true,
        message: `Een voorbeeld van de wachtwoord-mail is verstuurd naar ${to} (afzender ${from}). De knop in die mail werkt niet, het is een test.`,
      };
    } catch (e) {
      return { ok: false, message: (e instanceof Error ? e.message : String(e)).slice(0, 400) };
    }
  });

// Admin only: what is set up for going live. Only yes/no and counts, never the keys themselves.
export const getLaunchChecks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen voor beheerders.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { fcmServiceAccount } = await import("@/lib/fcm.server");
    const env = (k: string) => !!process.env[k]?.trim();
    const exists = async (table: string, column = "*") => {
      const { error } = await supabaseAdmin
        .from(table as "groups")
        .select(column)
        .limit(1);
      return !error;
    };
    const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
    const [
      chat,
      groupsBy,
      compliments,
      playlists,
      books,
      questions,
      buddy,
      lessons,
      parents,
      corner,
      safety51,
      checkIn52,
    ] = await Promise.all([
      exists("chat_games"),
      exists("groups", "created_by"),
      exists("compliments"),
      exists("playlists"),
      exists("books"),
      exists("anon_questions"),
      exists("buddy_settings"),
      exists("lessons"),
      exists("parent_checks"),
      exists("profiles", "also_parent"),
      Promise.all([exists("contact_signals"), exists("guide_progress")]).then((r) =>
        r.every(Boolean),
      ),
      exists("guide_progress", "reflection"),
    ]);
    let fcm = false;
    try {
      fcm = !!fcmServiceAccount();
    } catch {
      fcm = false;
    }
    return {
      serviceRole: env("SUPABASE_SERVICE_ROLE_KEY"),
      firebaseServer: fcm,
      firebaseClient:
        (await import("@/lib/firebase-config")).resolveFirebaseConfig(process.env).config !== null,
      pushProblems: (await import("@/lib/firebase-config")).pushProblems(process.env),
      // Where this app runs, and which Firebase-like names it can see (names only, never values),
      // so settings saved in another Vercel project or environment are easy to spot.
      where: {
        env: process.env["VERCEL_ENV"] ?? null,
        project: process.env["VERCEL_PROJECT_PRODUCTION_URL"] ?? process.env["VERCEL_URL"] ?? null,
        branch: process.env["VERCEL_GIT_COMMIT_REF"] ?? null,
        firebaseNames: Object.keys(process.env)
          .filter((k) => /fire|vapid/i.test(k))
          .map((k) => JSON.stringify(k))
          .sort(),
      },
      resend: env("RESEND_API_KEY") && env("EMAIL_FROM"),
      emailHook: env("SEND_EMAIL_HOOK_SECRET"),
      stripeLive: (process.env["STRIPE_SECRET_KEY"] ?? "").startsWith("sk_live_"),
      openai: env("OPENAI_API_KEY"),
      anthropic: env("ANTHROPIC_API_KEY"),
      updates: {
        "18-21": chat && groupsBy,
        "22": compliments,
        "23-24": playlists && !books,
        "25": questions,
        "47": buddy,
        "48": lessons,
        "49": parents,
        "50": corner,
        "51": safety51,
        "52": checkIn52,
        // The function exists when calling it gives anything but "not found" (without a login it refuses).
        "54": await exists("story_photos"),
        "55": await exists("parent_settings"),
        "56": await exists("tester_progress"),
        "57": await exists("profiles", "daily_reminder"),
        "58": await exists("pets", "color"),
        "59": await exists("companions", "xp"),
        "60": await exists("waitlist", "kind"),
        // Exists when calling it gives anything but "not found" (the service role is not the owner, so nothing changes).
        "61": await supabaseAdmin
          .rpc(
            "admin_make_parent" as never,
            { _user: "00000000-0000-0000-0000-000000000000" } as never,
          )
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "62": await exists("teachers"),
        "65": await supabaseAdmin
          .rpc("teacher_testers_ready")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        // Read-only probes: never call an RPC that changes something (like closing Riti) to check an update.
        "94": await exists("studio_listings", "pay_hours"),
        "93": await exists("studio_orgs"),
        "92": await exists("partner_training"),
        "91": await exists("assignments", "contacted_at"),
        "90": await exists("assignments"),
        "89": await exists("trial_signups"),
        "86-88": await exists("partner_leads", "sale_type"),
        "85": await exists("school_licenses", "max_teachers"),
        // Done when no CeritaProject text in the database still has a comma before "en" or "of".
        "84": await Promise.all(
          (["title", "description"] as const).flatMap((col) =>
            [", en %", ", of %"].map((w) =>
              count(
                supabaseAdmin
                  .from("challenge_pool" as "groups")
                  .select("id", { count: "exact", head: true })
                  .like(col as never, `%${w}`),
              ),
            ),
          ),
        ).then((n) => n.every((x) => x === 0)),
        "83": await exists("school_intakes"),
        "82": await exists("partner_payouts"),
        "81": await exists("partner_leads"),
        "80": await exists("reports", "reported_user"),
        "79": await exists("impact_settings"),
        "78": await supabaseAdmin
          .rpc("censor" as never, { _text: "je bent lelijk" } as never)
          .then((r) => !r.error && r.data !== "je bent lelijk"),
        "77": await exists("pioneer_settings"),
        "75": await supabaseAdmin
          .rpc("pioneer_places_left")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "74": await supabaseAdmin
          .rpc("care_per_pet")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "73": await supabaseAdmin
          .rpc("my_exclusive_unlocks")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "72": await supabaseAdmin
          .rpc("points_per_challenge")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "71": await supabaseAdmin
          .rpc("claim_referral", { _source: "" })
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "70": await supabaseAdmin
          .rpc("points_per_signup")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "69": await supabaseAdmin
          .rpc("ambassador_tasks_planned")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "68": await supabaseAdmin
          .rpc("ambassador_photos_ready")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "67": await supabaseAdmin
          .rpc("hall_of_fame")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "66": await supabaseAdmin
          .rpc("my_ambassador_stats")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "64": await supabaseAdmin
          .rpc("new_account_wait_days")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "63": await supabaseAdmin
          .rpc("set_teacher_levels", { _levels: [] })
          .then((r) => !r.error || r.error.code !== "PGRST202"),
        "53": await supabaseAdmin
          .rpc("parent_portal_stats")
          .then((r) => !r.error || r.error.code !== "PGRST202"),
      },
      playlists: playlists
        ? await count(supabaseAdmin.from("playlists").select("id", { count: "exact", head: true }))
        : 0,
      articles: await count(
        supabaseAdmin.from("articles").select("id", { count: "exact", head: true }),
      ),
      upcomingEvents: questions
        ? await count(
            supabaseAdmin
              .from("events")
              .select("id", { count: "exact", head: true })
              .gt("starts_at", new Date().toISOString()),
          )
        : 0,
    };
  });

// A coach (or admin) picked up or handled a care signal (update-111): tell the other admins straight
// away. Only the name of who did it; never the signal or the note, since a push shows on a locked screen.
export const notifyCareStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ alertId: z.string().uuid(), step: z.enum(["opgepakt", "afgehandeld"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (k: string, v: string) => { maybeSingle: () => Promise<{ data: unknown }> };
        };
      };
    };
    const { data: alert } = (await db
      .from("safety_alerts")
      .select("id, claimed_by, handled_by, status")
      .eq("id", data.alertId)
      .maybeSingle()) as {
      data: { claimed_by: string | null; handled_by: string | null; status: string } | null;
    };
    const by = data.step === "opgepakt" ? alert?.claimed_by : alert?.handled_by;
    if (!alert || by !== context.userId) return { sent: 0 };
    if (data.step === "afgehandeld" && alert.status !== "afgehandeld") return { sent: 0 };
    const [{ data: who }, { data: roles }] = await Promise.all([
      supabaseAdmin.from("profiles").select("display_name").eq("id", context.userId).maybeSingle(),
      supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin"),
    ]);
    const name = who?.display_name ?? "Een coach";
    let sent = 0;
    for (const { user_id } of roles ?? []) {
      if (user_id === context.userId) continue;
      sent += await pushToUser(user_id, {
        title:
          data.step === "opgepakt"
            ? `🎓 ${name} pakt een zorgsignaal op`
            : `✅ ${name} heeft een zorgsignaal afgehandeld`,
        body:
          data.step === "opgepakt"
            ? "Je hoort het zodra het is afgehandeld."
            : "Lees in Beheer → Inbox wat er is gedaan.",
        link: "/beheer",
        tag: `zorg-${data.alertId}`,
        urgent: true,
      });
    }
    return { sent };
  });

// The team sent a member a message (a member_warnings row, shown as a card on their Home): one push
// so they see it. Only staff, only for a row they wrote in the last 5 minutes; the text stays in the app.
export const notifyMemberNotice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ memberId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("member_warnings")
      .select("id, admin_id, created_at")
      .eq("member_id", data.memberId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!row || row.admin_id !== context.userId) return { sent: 0 };
    if (Date.now() - Date.parse(row.created_at) > 5 * 60_000) return { sent: 0 };
    const sent = await pushToUser(data.memberId, {
      title: "💬 Bericht van het CeritaProject-team",
      body: "Open de app om het te lezen.",
      link: "/home",
      tag: `team-${row.id}`,
    });
    return { sent };
  });

/**
 * A member reported sexual messages or nude pictures (update-141): the reported person is already
 * blocked from the chats by the database; this sends the team one urgent push, also in quiet hours,
 * without the report's text. Only for the caller's own report of the last 5 minutes, once
 * (reports.urgent_pushed_at).
 */
export const notifySeriousReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as {
      from: (t: string) => {
        update: (v: object) => {
          eq: (
            k: string,
            v: string,
          ) => {
            is: (
              k: string,
              v: null,
            ) => {
              gt: (
                k: string,
                v: string,
              ) => {
                like: (
                  k: string,
                  v: string,
                ) => { select: (c: string) => Promise<{ data: { id: string }[] | null }> };
              };
            };
          };
        };
      };
    };
    const { data: claimed } = await db
      .from("reports")
      .update({ urgent_pushed_at: new Date().toISOString() })
      .eq("reporter_id", context.userId)
      .is("urgent_pushed_at", null)
      .gt("created_at", new Date(Date.now() - 5 * 60_000).toISOString())
      .like("reason", `%${SEXUAL_REASON}%`)
      .select("id");
    if (!claimed?.length) return { sent: 0 };
    const { data: staff } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .in("role", ["admin", "owner", "moderator"]);
    const ids = [...new Set((staff ?? []).map((r) => r.user_id))];
    let sent = 0;
    for (const id of ids) {
      if (id === context.userId) continue;
      sent += await pushToUser(id, {
        title: "🚨 Melding over seksuele berichten",
        body: "De gemelde persoon is al geblokkeerd voor de chats. Bekijk de melding meteen in Beheer.",
        link: "/beheer",
        tag: `ernstig-${claimed[0]!.id}`,
        urgent: true,
      });
    }
    return { sent };
  });

// Staff: a short-lived link to the photo or file of a reported private message (the storage rules
// only let the two people in the chat read it). Only for a message that was reported.
export const reportAttachmentUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reportId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Alleen voor beheerders en moderators.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: report } = await supabaseAdmin
      .from("reports")
      .select("message_id")
      .eq("id", data.reportId)
      .maybeSingle();
    if (!report?.message_id) return { url: null };
    const { data: msg } = await supabaseAdmin
      .from("direct_messages")
      .select("attachment_path")
      .eq("id", report.message_id)
      .maybeSingle();
    if (!msg?.attachment_path) return { url: null };
    const { data: signed } = await supabaseAdmin.storage
      .from("chat-files")
      .createSignedUrl(msg.attachment_path, 600);
    return { url: signed?.signedUrl ?? null };
  });

/**
 * Beheer → Enquête (update-122): one push to every account that can still answer the one-week
 * survey. Sent once (survey_claim_push), respects quiet hours, opens the app on Home where the
 * pop-up waits.
 */
export const notifySurvey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen voor beheerders.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: claimed, error } = await supabaseAdmin.rpc("survey_claim_push" as never);
    if (error) throw new Error("Lukte niet. Is update-122 al gedraaid?");
    if (!claimed) throw new Error("De melding is al verstuurd, of de enquête staat nog uit.");
    const { data: targets } = await supabaseAdmin.rpc("survey_push_targets" as never);
    const rows = (targets ?? []) as unknown as { user_id: string; kind: string }[];
    const { surveyPush, isSurveyKind } = await import("@/lib/survey");
    const tag = `enquete-${Date.now()}`;
    let sent = 0;
    let people = 0;
    for (const r of rows) {
      const n = await pushToUser(r.user_id, {
        ...surveyPush(isSurveyKind(r.kind) ? r.kind : "jongere"),
        link: "/home",
        tag,
      });
      sent += n;
      if (n > 0) people++;
    }
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      action: "survey_push",
      target_table: "survey_settings",
      details: { people, sent, targets: rows.length },
    });
    return { people, targets: rows.length };
  });

/**
 * Staff: remove the photo or file of a reported group or private message for good (for example a
 * photo of self-harm). The file goes out of storage and the message keeps only its text. Only for a
 * message that was reported, like reportAttachmentUrl.
 */
export const reportRemoveAttachment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reportId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Alleen voor beheerders en moderators.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: report } = await supabaseAdmin
      .from("reports")
      .select("post_id, message_id")
      .eq("id", data.reportId)
      .maybeSingle();
    const table = report?.post_id ? "posts" : report?.message_id ? "direct_messages" : null;
    const id = report?.post_id ?? report?.message_id;
    if (!table || !id) throw new Error("Bij deze melding hoort geen bericht met een foto.");
    const { data: row } = await supabaseAdmin
      .from(table)
      .select("attachment_path")
      .eq("id", id)
      .maybeSingle();
    const path = (row as { attachment_path: string | null } | null)?.attachment_path;
    if (!path) return { removed: false };
    await supabaseAdmin.storage.from("chat-files").remove([path]);
    const { error } = await supabaseAdmin
      .from(table)
      .update({ attachment_path: null, attachment_name: null, attachment_type: null })
      .eq("id", id);
    if (error) throw new Error("De foto is uit de opslag, maar het bericht bijwerken lukte niet.");
    return { removed: true };
  });

/**
 * Beheer → Overzicht: one push about the "geen crisisdienst" pop-up to young people and coaches
 * (careReminderTargets). Sent once per CARE_REMINDER_VERSION (noted in activity_log), respects
 * quiet hours, opens Home where the pop-up waits.
 */
export const notifyCareReminder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ check: z.boolean().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen voor beheerders.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cr = await import("@/lib/care-reminder");
    const { data: done } = await supabaseAdmin
      .from("activity_log")
      .select("created_at")
      .eq("action", cr.CARE_REMINDER_PUSH_ACTION)
      .limit(1)
      .maybeSingle();
    if (data.check)
      return { sentAt: (done?.created_at as string | undefined) ?? null, sent: 0, people: 0 };
    if (done) throw new Error("De melding over deze herinnering is al verstuurd.");
    const { data: rows } = await supabaseAdmin.from("push_tokens").select("user_id");
    const ids = [...new Set((rows ?? []).map((r) => r.user_id as string))];
    const [{ data: people }, { data: coaches }] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("id, birthdate, is_parent, is_teacher, is_partner, studio_role")
        .in("id", ids),
      supabaseAdmin.from("coaches").select("user_id").eq("active", true),
    ]);
    const targets = cr.careReminderTargets(
      (people ?? []) as unknown as Parameters<typeof cr.careReminderTargets>[0],
      new Set((coaches ?? []).map((c) => c.user_id as string)),
    );
    // Note it first, so a second tap can never send it twice.
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      action: cr.CARE_REMINDER_PUSH_ACTION,
      target_table: "push_tokens",
      details: { targets: targets.length },
    });
    const tag = `herinnering-${cr.CARE_REMINDER_VERSION}`;
    let sent = 0;
    let reached = 0;
    for (const u of targets) {
      const n = await pushToUser(u, { ...cr.CARE_REMINDER_PUSH, link: "/home", tag });
      sent += n;
      if (n > 0) reached++;
    }
    return { sentAt: new Date().toISOString(), sent, people: reached, targets: targets.length };
  });

/**
 * Beheer → Overzicht: one push "CeritaProject staat in de App Store" to iPhone and iPad users who use
 * the web app and have no App Store app yet (appStorePushTargets). Once, noted in activity_log first;
 * quiet hours are respected.
 */
export const notifyAppStore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ check: z.boolean().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen voor beheerders.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ap = await import("@/lib/app-store-push");
    const { data: done } = await supabaseAdmin
      .from("activity_log")
      .select("created_at")
      .eq("action", ap.APP_STORE_PUSH_ACTION)
      .limit(1)
      .maybeSingle();
    const [{ data: tokens }, { data: platforms }] = await Promise.all([
      supabaseAdmin.from("push_tokens").select("user_id, token"),
      supabaseAdmin.from("user_platforms" as never).select("user_id, platform"),
    ]);
    const targets = ap.appStorePushTargets(
      (tokens ?? []) as { user_id: string; token: string }[],
      new Map(
        ((platforms ?? []) as { user_id: string; platform: string }[]).map((p) => [
          p.user_id,
          p.platform,
        ]),
      ),
    );
    if (data.check)
      return {
        sentAt: (done?.created_at as string | undefined) ?? null,
        sent: 0,
        people: 0,
        targets: targets.length,
      };
    if (done) throw new Error("De melding over de App Store is al verstuurd.");
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      action: ap.APP_STORE_PUSH_ACTION,
      target_table: "push_tokens",
      details: { targets: targets.length },
    });
    let sent = 0;
    let reached = 0;
    for (const u of targets) {
      const n = await pushToUser(u, { ...ap.APP_STORE_PUSH, link: "/home", tag: "app-store" });
      sent += n;
      if (n > 0) reached++;
    }
    return { sentAt: new Date().toISOString(), sent, people: reached, targets: targets.length };
  });

// "Stuur mij een testmelding": one push to every device of the member who asks, even in quiet hours
// (they asked for it), with Apple's or Google's answer per device. Gone tokens are cleaned up.
export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { fcmServiceAccount, sendFcm } = await import("@/lib/fcm.server");
    const { apnsConfig, sendApns } = await import("@/lib/apns.server");
    const { isApnsToken, apnsDeviceToken, apnsTokenGone } = await import("@/lib/apns");
    const { TEST_PUSH } = await import("@/lib/test-push");
    const { dutchHourNow, inQuietHours } = await import("@/lib/quiet-hours");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sa = fcmServiceAccount();
    const apns = apnsConfig();
    const { data: prefs } = await supabaseAdmin
      .from("profiles")
      .select("quiet_start, quiet_end")
      .eq("id", context.userId)
      .maybeSingle();
    const quiet = inQuietHours(dutchHourNow(), prefs?.quiet_start, prefs?.quiet_end);
    const { data: tokens } = await supabaseAdmin
      .from("push_tokens")
      .select("token")
      .eq("user_id", context.userId);
    const devices: { kind: "iphone" | "web"; ok: boolean; reason: string }[] = [];
    for (const { token } of tokens ?? []) {
      if (isApnsToken(token)) {
        if (!apns) {
          devices.push({ kind: "iphone", ok: false, reason: "iPhone-meldingen niet ingesteld" });
          continue;
        }
        const r = await sendApns(apns, apnsDeviceToken(token), TEST_PUSH);
        devices.push({
          kind: "iphone",
          ok: r.status === 200,
          reason: r.status === 200 ? "" : `${r.status} ${r.reason}`,
        });
        if (r.status !== 200) {
          console.error(`APNs test failed [${r.status}]: ${r.reason}`);
          if (apnsTokenGone(r.status, r.reason))
            await supabaseAdmin.from("push_tokens").delete().eq("token", token);
        }
        continue;
      }
      if (!sa) {
        devices.push({ kind: "web", ok: false, reason: "browsermeldingen niet ingesteld" });
        continue;
      }
      const res = await sendFcm(sa, {
        token,
        notification: { title: TEST_PUSH.title, body: TEST_PUSH.body },
        data: { link: TEST_PUSH.link },
        webpush: {
          notification: { tag: TEST_PUSH.tag, renotify: true, icon: "/apple-touch-icon.png" },
          fcm_options: { link: TEST_PUSH.link },
        },
      });
      if (res.ok) devices.push({ kind: "web", ok: true, reason: "" });
      else {
        const body = await res.text();
        console.error(`FCM test failed [${res.status}]: ${body}`);
        devices.push({ kind: "web", ok: false, reason: `${res.status}` });
        if (res.status === 404 || res.status === 400)
          await supabaseAdmin.from("push_tokens").delete().eq("token", token);
      }
    }
    return { devices, quiet, setUp: !!sa || !!apns };
  });
