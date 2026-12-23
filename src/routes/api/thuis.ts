import { createFileRoute } from "@tanstack/react-router";
import { streamText } from "ai";
import { buildContext, titleFrom, type BuddyTurn } from "@/lib/ceritabuddy";
import {
  assessThuisSafety,
  childAgesText,
  isThuisStyle,
  parseThuisReply,
  THUIS_MAX_MESSAGE,
  thuisStarter,
} from "@/lib/cerita-thuis";
import { isChildBand } from "@/lib/child-age";
import { thuisSystemPrompt } from "@/server/thuis/prompt";
import {
  aiErrorSummary,
  aiSafetyCheck,
  buddyModel,
  PARENT_CHECK,
  THINKING_ROOM,
} from "@/server/buddy/model.server";

// POST /api/thuis — één beurt in een gesprek met Cerita Thuis (de AI voor ouders en verzorgers).
// Zelfde opbouw als CeritaBuddy: inloggen → ouder? → uitleg gelezen? → aan/uit en daglimiet →
// veiligheidscheck → opslaan → alleen de laatste beurten naar het model → streamen → opslaan.
// Alleen de leeftijdsgroep(en) van de kinderen gaan naar de AI, nooit een naam of geboortedatum.
const json = (body: unknown, status: number) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/thuis")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("Authorization");
        const token = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
        if (!token) return json({ error: "Je bent niet ingelogd." }, 401);

        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const { data: userData, error: userErr } = await db.auth.getUser(token);
        const user = userData?.user;
        if (userErr || !user) return json({ error: "Je bent niet ingelogd." }, 401);

        let body: {
          message?: unknown;
          starter?: unknown;
          lesson?: unknown;
          conversationId?: unknown;
          retry?: unknown;
          followUp?: unknown;
        };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return json({ error: "Dat bericht kon ik niet lezen." }, 400);
        }
        const message = typeof body.message === "string" ? body.message.trim() : "";
        const starter =
          typeof body.starter === "string" && thuisStarter(body.starter) ? body.starter : null;
        const lesson = typeof body.lesson === "string" ? body.lesson.slice(0, 120) : null;
        let conversationId = typeof body.conversationId === "string" ? body.conversationId : null;
        let retry = body.retry === true;
        const followUp = body.followUp === true;
        if (!message) return json({ error: "Je bericht is leeg." }, 400);
        if (message.length > THUIS_MAX_MESSAGE)
          return json({ error: `Je bericht is te lang (max. ${THUIS_MAX_MESSAGE} tekens).` }, 400);

        const db2 = db as unknown as {
          from: (t: string) => ReturnType<typeof db.from>;
          rpc: (f: string, a: Record<string, unknown>) => ReturnType<typeof db.rpc>;
        };
        const [
          { data: settings },
          { data: buddy },
          { data: prefs },
          { data: profile },
          { data: admin },
          { data: ages },
        ] = await Promise.all([
          db2.from("thuis_settings").select("*").eq("id", 1).maybeSingle(),
          db
            .from("buddy_settings")
            .select("model, context_messages, max_reply_tokens")
            .eq("id", 1)
            .maybeSingle(),
          db2.from("thuis_prefs").select("accepted_at, style").eq("user_id", user.id).maybeSingle(),
          db.from("profiles").select("is_parent, also_parent").eq("id", user.id).maybeSingle(),
          db.rpc("has_role", { _user_id: user.id, _role: "admin" }),
          db.from("parent_settings").select("child_ages").eq("user_id", user.id).maybeSingle(),
        ]);
        const s = settings as {
          enabled: boolean;
          daily_limit: number;
          extra_instructions: string;
        } | null;
        const p = prefs as { accepted_at: string | null; style: string } | null;
        if (!profile?.is_parent && !profile?.also_parent && !admin)
          return json({ error: "Cerita Thuis is er voor ouders en verzorgers." }, 403);
        if (!s)
          return json(
            { error: "Cerita Thuis is nog niet klaar. Probeer het later nog eens." },
            503,
          );
        if (!s.enabled)
          return json({ error: "Cerita Thuis staat even uit. Probeer het later nog eens." }, 503);
        if (!p?.accepted_at)
          return json({ error: "Lees eerst de uitleg over Cerita Thuis.", code: "consent" }, 403);

        const aiCheck = aiSafetyCheck(message, PARENT_CHECK);

        let followTitle: string | null = null;
        if (conversationId) {
          const { data: conv } = await db2
            .from("thuis_conversations")
            .select("id, user_id, title")
            .eq("id", conversationId)
            .maybeSingle();
          const c = conv as { id: string; user_id: string; title: string } | null;
          if (!c || c.user_id !== user.id)
            return json({ error: "Dit gesprek bestaat niet (meer)." }, 404);
          if (followUp) followTitle = c.title;
          const { data: last } = await db2
            .from("thuis_messages")
            .select("role, content, created_at")
            .eq("conversation_id", conversationId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          const l = last as { role: string; content: string; created_at: string } | null;
          const sameAsLast = l?.role === "user" && l.content === message;
          if (retry && !sameAsLast) retry = false;
          if (!retry && sameAsLast && Date.now() - new Date(l!.created_at).getTime() < 15_000)
            return json({ error: "Dit bericht is al verstuurd.", code: "duplicate" }, 409);
        }

        const { data: used, error: turnErr } = await db2.rpc("thuis_take_turn", { _user: user.id });
        if (turnErr) return json({ error: "Er ging iets mis. Probeer het zo nog eens." }, 500);
        const count = (used as number | null) ?? 0;
        const remaining = Math.max(0, s.daily_limit - count);
        if (count > s.daily_limit)
          return json(
            {
              error: "Je berichten voor vandaag zijn op. Om 00:00 kun je weer verder.",
              code: "limit",
            },
            429,
          );

        const safety = assessThuisSafety(message, await aiCheck);

        if (!conversationId) {
          const { data: conv, error } = await db2
            .from("thuis_conversations")
            .insert({
              user_id: user.id,
              title: lesson ? `Les: ${lesson}`.slice(0, 80) : titleFrom(message),
            })
            .select("id")
            .single();
          if (error || !conv) return json({ error: "Een nieuw gesprek starten lukte niet." }, 500);
          conversationId = (conv as { id: string }).id;
        }
        const convId = conversationId;
        if (followUp)
          await db2
            .from("thuis_conversations")
            .update({ followed_up_at: new Date().toISOString() })
            .eq("id", convId);
        if (!retry) {
          const { error: insErr } = await db2.from("thuis_messages").insert({
            conversation_id: convId,
            user_id: user.id,
            role: "user",
            content: message,
            safety: safety !== "none",
          });
          if (insErr) return json({ error: "Je bericht opslaan lukte niet." }, 500);
        }

        const contextSize = buddy?.context_messages ?? 16;
        const { data: rows } = await db2
          .from("thuis_messages")
          .select("role, content")
          .eq("conversation_id", convId)
          .order("created_at", { ascending: false })
          .limit(contextSize);
        const history = buildContext(((rows ?? []) as BuddyTurn[]).reverse(), contextSize);

        let ai;
        try {
          ai = buddyModel(buddy?.model ?? "");
        } catch (e) {
          return json({ error: e instanceof Error ? e.message : "AI is niet ingesteld." }, 500);
        }
        const bands = ((ages?.child_ages as string[] | undefined) ?? []).filter(isChildBand);
        const system = thuisSystemPrompt({
          childAges: childAgesText(bands),
          style: isThuisStyle(p.style) ? p.style : "rustig",
          starter,
          followUp: followTitle,
          lesson,
          safety,
          extra: s.extra_instructions,
          remaining,
        });

        let failure: unknown = null;
        const result = streamText({
          model: ai.model,
          system,
          messages: history,
          maxOutputTokens: (buddy?.max_reply_tokens ?? 700) + THINKING_ROOM,
          providerOptions: ai.providerOptions,
          onError: ({ error }) => {
            failure = error;
          },
        });

        const encoder = new TextEncoder();
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            let text = "";
            try {
              for await (const chunk of result.textStream) {
                text += chunk;
                controller.enqueue(encoder.encode(chunk));
              }
            } catch (e) {
              failure = failure ?? e;
            }
            if (failure || !text.trim()) {
              // Only the kind of error: the error object holds the whole conversation.
              console.error("Cerita Thuis antwoord mislukt:", aiErrorSummary(failure));
              controller.enqueue(encoder.encode("\n[[fout]]"));
            } else {
              const parsed = parseThuisReply(text);
              await db2.from("thuis_messages").insert({
                conversation_id: convId,
                user_id: user.id,
                role: "assistant",
                content: text.slice(0, 12000),
                safety: parsed.safety || safety !== "none",
              });
            }
            await db2
              .from("thuis_conversations")
              .update({ updated_at: new Date().toISOString() })
              .eq("id", convId);
            await db2.rpc("thuis_cleanup", { _user: user.id });
            controller.close();
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Thuis-Conversation": convId,
            "X-Thuis-Safety": safety,
            "X-Thuis-Remaining": String(remaining),
            "Access-Control-Expose-Headers":
              "X-Thuis-Conversation, X-Thuis-Safety, X-Thuis-Remaining",
          },
        });
      },
    },
  },
});
