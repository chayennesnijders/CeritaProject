import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Beheer → Klantenzoekers: approve an application. Gives it a code and mails the applicant the
 * explanation, the code and the login link with the klantenzoeker option already chosen. Without
 * RESEND_API_KEY it is still approved, and the admin gets the code and link to send themselves.
 */
export const approvePartner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ applicationId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Alleen voor beheerders.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: app } = await supabaseAdmin
      .from("partner_applications")
      .select("id, name, email, status, code")
      .eq("id", data.applicationId)
      .maybeSingle();
    if (!app) throw new Error("Deze aanmelding bestaat niet meer.");

    // Keep an existing code (sending the mail again), otherwise make a new unique one.
    let code = app.code;
    if (!code) {
      const { makeCode } = await import("@/lib/lessons");
      for (let i = 0; i < 5 && !code; i++) {
        const c = makeCode(crypto.getRandomValues(new Uint8Array(8)));
        const { error } = await supabaseAdmin
          .from("partner_applications")
          .update({ code: c, status: "goedgekeurd", decided_at: new Date().toISOString() })
          .eq("id", app.id);
        if (!error) code = c;
        else if (error.code !== "23505") throw new Error("Goedkeuren lukte niet.");
      }
      if (!code) throw new Error("Goedkeuren lukte niet. Probeer het nog eens.");
    } else if (app.status !== "goedgekeurd") {
      await supabaseAdmin
        .from("partner_applications")
        .update({ status: "goedgekeurd", decided_at: new Date().toISOString() })
        .eq("id", app.id);
    }

    const { loginFor } = await import("@/lib/site");
    const loginUrl = loginFor("klantenzoeker", code);
    const apiKey = process.env["RESEND_API_KEY"]?.trim();
    if (!apiKey) return { mailed: false, code, loginUrl };
    const { data: settings } = await supabaseAdmin
      .from("partner_settings")
      .select("whatsapp_group")
      .maybeSingle();
    const React = await import("react");
    const { PartnerWelcomeEmail } = await import("@/lib/email-templates/partner-welcome");
    const { sendWithResend } = await import("@/lib/auth-email.server");
    const from = process.env["EMAIL_FROM"] ?? "CeritaProject <noreply@notify.ceritaproject.nl>";
    try {
      await sendWithResend(apiKey, from, {
        to: app.email,
        subject: "Welkom als klantenzoeker bij CeritaProject",
        element: React.createElement(PartnerWelcomeEmail, {
          name: app.name,
          code,
          loginUrl,
          infoUrl: "https://ceritaproject.nl/klantenzoeker",
          groupUrl: settings?.whatsapp_group ?? null,
        }),
      });
      return { mailed: true, code, loginUrl };
    } catch (e) {
      console.error("Partner welcome mail failed", e);
      return { mailed: false, code, loginUrl };
    }
  });
