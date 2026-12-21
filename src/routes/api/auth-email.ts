import { createFileRoute } from "@tanstack/react-router";

// POST /api/auth-email — Supabase "Send Email" auth hook (Authentication → Hooks).
// Renders the Cerita templates and sends them with Resend. Without this hook
// Supabase simply sends its own standard emails.
export const Route = createFileRoute("/api/auth-email")({
  server: {
    handlers: {
      // Open this address in a browser to check that Supabase can reach the hook at all.
      GET: () => {
        const names = ["SEND_EMAIL_HOOK_SECRET", "RESEND_API_KEY", "SUPABASE_URL"];
        const mist = names.filter((k) => !process.env[k]?.trim());
        // Names only, never values. Also lists look-alike names (typos, extra spaces).
        const lijktOp = Object.keys(process.env)
          .filter((k) => /hook|resend|supabase_url/i.test(k) && !names.includes(k))
          .map((k) => JSON.stringify(k));
        return Response.json(
          { werkt: true, ingesteld: mist.length === 0, mist, lijktOp: mist.length ? lijktOp : [] },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
      POST: async ({ request }) => {
        const fail = (status: number, message: string) =>
          Response.json({ error: { http_code: status, message } }, { status });
        const secret = process.env["SEND_EMAIL_HOOK_SECRET"]?.trim();
        const resendKey = process.env["RESEND_API_KEY"]?.trim();
        const supabaseUrl = process.env["SUPABASE_URL"]?.trim();
        if (!secret || !resendKey || !supabaseUrl) {
          console.error("auth-email: missing setting", {
            secret: !!secret,
            resendKey: !!resendKey,
            supabaseUrl: !!supabaseUrl,
          });
          return fail(500, "Email hook is not configured");
        }

        const { verifyHook, mailsFor, sendWithResend } = await import("@/lib/auth-email.server");
        const body = await request.text();
        if (!(await verifyHook(secret, request.headers, body))) {
          console.error(
            "auth-email: invalid signature (SEND_EMAIL_HOOK_SECRET in Vercel differs from Supabase)",
          );
          return fail(401, "Invalid signature");
        }
        let action = "?";
        try {
          action = String(JSON.parse(body)?.email_data?.email_action_type ?? "?");
        } catch {
          /* logged below as '?' */
        }
        console.log("auth-email: request", action);

        const siteUrl = process.env["SITE_URL"] ?? new URL(request.url).origin;
        const from = process.env["EMAIL_FROM"] ?? "CeritaProject <noreply@notify.ceritaproject.nl>";
        try {
          for (const mail of mailsFor(JSON.parse(body), supabaseUrl, siteUrl))
            await sendWithResend(resendKey, from, mail);
        } catch (e) {
          // Supabase shows this message in its Auth logs, so the real Resend
          // reason (e.g. "domain is not verified") is visible there.
          console.error(e);
          const reason = e instanceof Error ? e.message : String(e);
          return fail(500, `Sending the email failed: ${reason}`.slice(0, 500));
        }
        console.log("auth-email: sent", action);
        return Response.json({});
      },
    },
  },
});
