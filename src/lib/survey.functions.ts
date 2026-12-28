import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LAUNCH_BATCH } from "@/lib/launch-mail";
import { EXAMPLE_TOKEN, formal, isSurveyKind, surveySubject, type SurveyKind } from "@/lib/survey";

/**
 * Beheer → Enquête: send the one-week survey (update-120). `test` sends two examples (the "je"
 * and the "u" version) to the admin's own address and marks nobody. Otherwise it sends the next
 * batch, one mail per address through Resend's batch endpoint, and marks exactly those accounts.
 * The page calls it again until nothing is left.
 */
export const sendSurveyMails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ test: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen voor beheerders.");
    const apiKey = process.env["RESEND_API_KEY"]?.trim();
    if (!apiKey) throw new Error("RESEND_API_KEY ontbreekt in Vercel, dus mailen lukt nog niet.");
    const from = process.env["EMAIL_FROM"] ?? "CeritaProject <noreply@notify.ceritaproject.nl>";

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const site = await import("@/lib/site");
    const React = await import("react");
    const { render } = await import("@react-email/render");
    const { SurveyEmail } = await import("@/lib/email-templates/survey");

    const mail = async (to: string, kind: SurveyKind, token: string) => ({
      from,
      to: [to],
      subject: surveySubject(kind),
      html: await render(
        React.createElement(SurveyEmail, {
          formal: formal(kind),
          young: kind === "jongere",
          answerBase: site.APP_URL,
          token,
        }),
      ),
    });
    async function send(mails: Awaited<ReturnType<typeof mail>>[]) {
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(mails),
      });
      if (!res.ok) {
        const body = (await res.text()).slice(0, 300);
        console.error("survey-mail: Resend", res.status, body);
        throw new Error(`Versturen lukte niet (Resend ${res.status}): ${body.slice(0, 200)}`);
      }
    }

    if (data.test) {
      let to = typeof context.claims?.email === "string" ? context.claims.email : undefined;
      if (!to) {
        const { data: me } = await supabaseAdmin.auth.admin.getUserById(context.userId);
        to = me.user?.email;
      }
      if (!to) throw new Error("Je eigen e-mailadres is niet bekend.");
      await send([
        await mail(to, "jongere", EXAMPLE_TOKEN),
        await mail(to, "ouder", EXAMPLE_TOKEN),
      ]);
      return { sent: 2, left: 0, test: true, to };
    }

    const targets = async (limit: number) => {
      const { data: t, error } = await supabaseAdmin.rpc(
        "survey_targets" as never,
        { _limit: limit } as never,
      );
      if (error) throw new Error("De accounts lezen lukte niet. Is update-120 al gedraaid?");
      return (t ?? []) as unknown as {
        user_id: string;
        email: string;
        kind: string;
        token: string;
      }[];
    };
    const rows = await targets(LAUNCH_BATCH);
    if (rows.length) {
      await send(
        await Promise.all(
          rows.map((r) => mail(r.email, isSurveyKind(r.kind) ? r.kind : "jongere", r.token)),
        ),
      );
      const { error } = await supabaseAdmin
        .from("survey_invites" as never)
        .update({ mailed_at: new Date().toISOString() } as never)
        .in("user_id" as never, rows.map((r) => r.user_id) as never);
      if (error) throw new Error("Verstuurd, maar markeren lukte niet. Stuur niet opnieuw.");
    }
    const left = (await targets(10000)).length;
    return { sent: rows.length, left, test: false, to: null };
  });
