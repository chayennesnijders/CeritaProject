import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LAUNCH_BATCH, launchPhones, launchSubject, reminderSubject } from "@/lib/launch-mail";

/**
 * Beheer → Wachtlijst: send the launch mail. `test` sends one example (both phones) to the admin's own
 * address and marks nobody. Otherwise it sends the next batch of unmailed rows of that kind, one mail per
 * address through Resend's batch endpoint, and marks exactly those rows mailed. The page calls it again
 * until nothing is left.
 */
export const sendLaunchMails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        kind: z.enum(["jongere", "ouder"]),
        test: z.boolean().optional(),
        reminder: z.boolean().optional(),
        peek: z.boolean().optional(),
        appstore: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    try {
      return await run();
    } catch (e) {
      console.error("launch-mail failed:", e instanceof Error ? e.message : e);
      throw e;
    }
    async function run() {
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
      let appStore = site.APP_STORE_LIVE;
      if (!appStore)
        try {
          const res = await fetch(site.APP_STORE_LOOKUP, { signal: AbortSignal.timeout(4000) });
          appStore = res.ok && site.appStoreLiveFrom(await res.json());
        } catch {
          /* Apple not reachable: iPhones get the home-screen steps */
        }
      const React = await import("react");
      const { render } = await import("@react-email/render");
      const { LaunchEmail } = await import("@/lib/email-templates/launch");
      const parent = data.kind === "ouder";
      const { clickUrl } = await import("@/lib/mail-clicks");
      const who = parent ? "ouder" : "jongere";
      // The buttons go through /m with the row's random code, so Beheer can count clicks (update-115).
      const html = (store: string | null, token?: string | null) => {
        const mail = data.reminder ? "herinnering" : "lancering";
        return render(
          React.createElement(LaunchEmail, {
            parent,
            ...launchPhones(store),
            appStore,
            playUrl: clickUrl(token, mail, "play"),
            appStoreUrl: clickUrl(token, mail, "appstore"),
            appUrl: site.APP_URL,
            signupUrl: clickUrl(token, mail, who),
            reminder: !!data.reminder,
          }),
        );
      };

      async function sendBatch(mails: { to: string; html: string }[]) {
        const res = await fetch("https://api.resend.com/emails/batch", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify(
            mails.map((m) => ({
              from,
              to: [m.to],
              subject: data.reminder ? reminderSubject(data.kind) : launchSubject(data.kind),
              html: m.html,
            })),
          ),
        });
        if (!res.ok) {
          const body = (await res.text()).slice(0, 300);
          console.error("launch-mail: Resend", res.status, body);
          throw new Error(`Versturen lukte niet (Resend ${res.status}): ${body.slice(0, 200)}`);
        }
      }

      /** The third mail (update-112): its own subject and template, with real numbers from the app. */
      async function peekLines() {
        const { peekLines: lines } = await import("@/lib/peek-mail");
        const { data: n, error: e } = await supabaseAdmin.rpc("app_peek_numbers" as never);
        if (e || !n) throw new Error("De cijfers lezen lukte niet. Is update-112 al gedraaid?");
        return lines(n as never, parent);
      }
      async function peekHtml(store: string | null, token: string, lines: string[]) {
        const { PeekEmail } = await import("@/lib/email-templates/peek");
        const { EXAMPLE_TOKEN: EXAMPLE } = await import("@/lib/peek-mail");
        return render(
          React.createElement(PeekEmail, {
            parent,
            lines,
            signupUrl: clickUrl(token === EXAMPLE ? null : token, "kijkje", who),
            playUrl: clickUrl(token === EXAMPLE ? null : token, "kijkje", "play"),
            android: launchPhones(store).android,
            answerBase: site.APP_URL,
            token,
          }),
        );
      }
      async function sendPeek(mails: { to: string; html: string }[]) {
        const { peekSubject } = await import("@/lib/peek-mail");
        const res = await fetch("https://api.resend.com/emails/batch", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify(
            mails.map((m) => ({ from, to: [m.to], subject: peekSubject(data.kind), html: m.html })),
          ),
        });
        if (!res.ok) {
          const body = (await res.text()).slice(0, 300);
          console.error("peek-mail: Resend", res.status, body);
          throw new Error(`Versturen lukte niet (Resend ${res.status}): ${body.slice(0, 200)}`);
        }
      }

      /** The App Store mail (update-129): short, one App Store button, only for the iPhone group. */
      async function appStoreHtml(token: string | null) {
        const { AppStoreEmail } = await import("@/lib/email-templates/appstore");
        return render(
          React.createElement(AppStoreEmail, {
            parent,
            appStoreUrl: clickUrl(token, "appstore", "appstore"),
          }),
        );
      }
      async function sendAppStore(mails: { to: string; html: string }[]) {
        const { appStoreSubject } = await import("@/lib/appstore-mail");
        const res = await fetch("https://api.resend.com/emails/batch", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify(
            mails.map((m) => ({
              from,
              to: [m.to],
              subject: appStoreSubject(data.kind),
              html: m.html,
            })),
          ),
        });
        if (!res.ok) {
          const body = (await res.text()).slice(0, 300);
          console.error("appstore-mail: Resend", res.status, body);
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
        if (data.appstore) {
          await sendAppStore([{ to, html: await appStoreHtml(null) }]);
        } else if (data.peek) {
          const { EXAMPLE_TOKEN } = await import("@/lib/peek-mail");
          await sendPeek([{ to, html: await peekHtml("beide", EXAMPLE_TOKEN, await peekLines()) }]);
        } else await sendBatch([{ to, html: await html("beide") }]);
        return { sent: 1, left: 0, test: true, to };
      }

      if (data.reminder) return remind();
      if (data.peek) return peek();
      if (data.appstore) return appStoreMail();

      const { data: rows, error } = await supabaseAdmin
        .from("waitlist")
        .select("id, email, store, feedback_token" as "id, email, store")
        .eq("kind", data.kind)
        .is("mailed_at", null)
        .order("created_at")
        .limit(LAUNCH_BATCH);
      if (error) throw new Error("De wachtlijst lezen lukte niet.");
      if (rows.length) {
        await sendBatch(
          await Promise.all(
            rows.map(async (r) => ({
              to: r.email,
              html: await html(r.store, (r as { feedback_token?: string }).feedback_token),
            })),
          ),
        );
        const { error: markErr } = await supabaseAdmin
          .from("waitlist")
          .update({ mailed_at: new Date().toISOString() })
          .in(
            "id",
            rows.map((r) => r.id),
          );
        if (markErr)
          throw new Error("Verstuurd, maar markeren als gemaild lukte niet. Stuur niet opnieuw.");
      }
      const { count } = await supabaseAdmin
        .from("waitlist")
        .select("id", { count: "exact", head: true })
        .eq("kind", data.kind)
        .is("mailed_at", null);
      return { sent: rows.length, left: count ?? 0, test: false, to: null };

      /** The reminder: only addresses without an account, each marked reminded_at once sent. */
      async function remind() {
        const targets = async (limit: number) => {
          const { data: t, error: e } = await supabaseAdmin.rpc(
            "waitlist_reminder_targets" as never,
            { _kind: data.kind, _limit: limit } as never,
          );
          if (e) throw new Error("De wachtlijst lezen lukte niet. Is update-115 al gedraaid?");
          return (t ?? []) as unknown as {
            id: string;
            email: string;
            store: string | null;
            feedback_token?: string;
          }[];
        };
        const rows = await targets(LAUNCH_BATCH);
        if (rows.length) {
          await sendBatch(
            await Promise.all(
              rows.map(async (r) => ({ to: r.email, html: await html(r.store, r.feedback_token) })),
            ),
          );
          const { error: markErr } = await supabaseAdmin
            .from("waitlist")
            .update({ reminded_at: new Date().toISOString() } as never)
            .in(
              "id",
              rows.map((r) => r.id),
            );
          if (markErr) throw new Error("Verstuurd, maar markeren lukte niet. Stuur niet opnieuw.");
        }
        const left = (await targets(10000)).length;
        return { sent: rows.length, left, test: false, to: null };
      }

      /** The App Store mail: iPhone group without an account, each marked appstore_mailed_at once sent. */
      async function appStoreMail() {
        const targets = async (limit: number) => {
          const { data: t, error: e } = await supabaseAdmin.rpc(
            "waitlist_appstore_targets" as never,
            { _kind: data.kind, _limit: limit } as never,
          );
          if (e) throw new Error("De wachtlijst lezen lukte niet. Is update-129 al gedraaid?");
          return (t ?? []) as unknown as { id: string; email: string; feedback_token: string }[];
        };
        const rows = await targets(LAUNCH_BATCH);
        if (rows.length) {
          await sendAppStore(
            await Promise.all(
              rows.map(async (r) => ({ to: r.email, html: await appStoreHtml(r.feedback_token) })),
            ),
          );
          const { error: markErr } = await supabaseAdmin
            .from("waitlist")
            .update({ appstore_mailed_at: new Date().toISOString() } as never)
            .in(
              "id",
              rows.map((r) => r.id),
            );
          if (markErr) throw new Error("Verstuurd, maar markeren lukte niet. Stuur niet opnieuw.");
        }
        const left = (await targets(10000)).length;
        return { sent: rows.length, left, test: false, to: null };
      }

      /** The third mail: only addresses without an account, each marked peeked_at once sent. */
      async function peek() {
        const targets = async (limit: number) => {
          const { data: t, error: e } = await supabaseAdmin.rpc(
            "waitlist_peek_targets" as never,
            { _kind: data.kind, _limit: limit } as never,
          );
          if (e) throw new Error("De wachtlijst lezen lukte niet. Is update-112 al gedraaid?");
          return (t ?? []) as unknown as {
            id: string;
            email: string;
            store: string | null;
            feedback_token: string;
          }[];
        };
        const rows = await targets(LAUNCH_BATCH);
        if (rows.length) {
          const lines = await peekLines();
          await sendPeek(
            await Promise.all(
              rows.map(async (r) => ({
                to: r.email,
                html: await peekHtml(r.store, r.feedback_token, lines),
              })),
            ),
          );
          const { error: markErr } = await supabaseAdmin
            .from("waitlist")
            .update({ peeked_at: new Date().toISOString() } as never)
            .in(
              "id",
              rows.map((r) => r.id),
            );
          if (markErr) throw new Error("Verstuurd, maar markeren lukte niet. Stuur niet opnieuw.");
        }
        const left = (await targets(10000)).length;
        return { sent: rows.length, left, test: false, to: null };
      }
    }
  });
