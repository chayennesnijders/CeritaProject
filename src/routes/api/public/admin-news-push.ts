import { createFileRoute } from "@tanstack/react-router";
import { pushToUser } from "@/lib/push.functions";
import { adminPushMessage, signupPushes } from "@/lib/admin-news";
import { SIGNUP_SOUND } from "@/lib/apns";

// Called every 5 minutes by the database scheduler: pushes new members, orders, stories, reports, messages and care signals
// to the admins who turned on push in Beheer → Nieuws.
export const Route = createFileRoute("/api/public/admin-news-push")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const given = request.headers.get("x-cron-token") ?? "";
        const { data: tok } = await supabaseAdmin
          .from("cron_tokens")
          .select("token")
          .eq("name", "admin_news_push")
          .maybeSingle();
        if (!tok || given.length !== tok.token.length || given !== tok.token)
          return new Response("Unauthorized", { status: 401 });

        const { data: state } = await supabaseAdmin
          .from("admin_push_state")
          .select("last_run")
          .eq("id", 1)
          .maybeSingle();
        const since = state?.last_run ?? new Date(Date.now() - 5 * 60_000).toISOString();
        const until = new Date().toISOString();
        await supabaseAdmin.from("admin_push_state").upsert({ id: 1, last_run: until });

        const [
          members,
          orders,
          stories,
          reports,
          messages,
          care,
          contact,
          returns,
          groups,
          questions,
          mean,
          entries,
          waitlist,
          memberTotal,
          waitlistTotal,
          partnerApps,
          intakes,
        ] = await Promise.all([
          supabaseAdmin
            .from("profiles")
            .select("display_name")
            .gt("created_at", since)
            .lte("created_at", until)
            .order("created_at"),
          supabaseAdmin
            .from("shop_orders")
            .select("product, ship_name")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("story_submissions")
            .select("title")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("reports")
            .select("reason")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("admin_messages")
            .select("body")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("safety_alerts")
            .select("id")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("public_messages")
            .select("name")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("shop_returns")
            .select("id")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("groups")
            .select("name, emoji")
            .not("created_by", "is", null)
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("anon_questions")
            .select("id")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("mean_word_flags")
            .select("id")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("theme_entries")
            .select("id")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("waitlist")
            .select("kind")
            .gt("created_at", since)
            .lte("created_at", until)
            .order("created_at"),
          supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).lte("created_at", until),
          supabaseAdmin.from("waitlist").select("id", { count: "exact", head: true }).lte("created_at", until),
          supabaseAdmin
            .from("partner_applications")
            .select("name")
            .gt("created_at", since)
            .lte("created_at", until),
          supabaseAdmin
            .from("school_intakes")
            .select("organisation")
            .gt("created_at", since)
            .lte("created_at", until),
        ]);
        // Every sign-up gets its own cheerful push with the chime (see below), not a line in the news.
        const signups = signupPushes(
          (members.data ?? []).map((m) => ({ name: m.display_name ?? "" })),
          (waitlist.data ?? []).map((w) => ({ kind: w.kind ?? "jongere" })),
          { members: memberTotal.count ?? 0, waitlist: waitlistTotal.count ?? 0 },
        );
        const items = [
          ...(orders.data ?? []).map((o) => ({
            kind: "bestelling",
            title: `${o.ship_name} bestelde iets`,
          })),
          ...(stories.data ?? []).map((s) => ({ kind: "verhaal", title: s.title })),
          ...(reports.data ?? []).map((r) => ({ kind: "melding", title: r.reason.slice(0, 100) })),
          ...(messages.data ?? []).map((m) => ({ kind: "bericht", title: m.body.slice(0, 100) })),
          // No text of care signals in a push: it can show up on a locked screen.
          ...(care.data ?? []).map(() => ({ kind: "zorg", title: "Zorgsignaal" })),
          ...(contact.data ?? []).map((c) => ({ kind: "contact", title: `Vraag van ${c.name}` })),
          ...(returns.data ?? []).map(() => ({
            kind: "retour",
            title: "Iemand wil iets terugsturen",
          })),
          ...(groups.data ?? []).map((g) => ({ kind: "groep", title: `${g.emoji} ${g.name}` })),
          // The question itself stays out of the push: it can show on a locked screen.
          ...(questions.data ?? []).map(() => ({
            kind: "vraag",
            title: "Iemand stelde een anonieme vraag",
          })),
          ...(mean.data ?? []).map(() => ({
            kind: "gemeen",
            title: "Iemand gebruikt vaak gemene woorden",
          })),
          ...(intakes.data ?? []).map((i) => ({ kind: "intake", title: `${i.organisation} deed de intake` })),
          ...(partnerApps.data ?? []).map((a) => ({ kind: "klantenzoeker", title: `${a.name} wil klantenzoeker worden` })),
          ...(entries.data ?? []).map(() => ({
            kind: "inzending",
            title: "Nieuwe inzending voor het thema",
          })),
        ];
        if (items.length === 0 && signups.length === 0) return Response.json({ sent: 0 });

        const [{ data: wanted }, { data: roles }] = await Promise.all([
          supabaseAdmin.from("admin_news_seen").select("user_id").eq("push", true),
          supabaseAdmin.from("user_roles").select("user_id, role").in("role", ["admin", "owner"]),
        ]);
        const admins = new Set(
          (roles ?? []).filter((r) => r.role === "admin").map((r) => r.user_id),
        );
        const owners = new Set(
          (roles ?? []).filter((r) => r.role === "owner").map((r) => r.user_id),
        );
        let sent = 0;
        for (const { user_id } of wanted ?? []) {
          if (!admins.has(user_id)) continue;
          for (const [i, p] of signups.entries())
            sent += await pushToUser(user_id, {
              ...p,
              link: "/beheer",
              tag: `aanmelding-${until}-${i}`,
              sound: SIGNUP_SOUND,
            });
          const msg = adminPushMessage(items, owners.has(user_id));
          if (msg)
            sent += await pushToUser(user_id, {
              ...msg,
              link: "/beheer",
              tag: `nieuws-${until}`,
              // Care signals reach admins even in their quiet hours.
              urgent: items.some((i) => i.kind === "zorg"),
            });
        }
        return Response.json({ sent });
      },
    },
  },
});
