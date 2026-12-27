import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { isMailId, targetUrl } from "@/lib/mail-clicks";

/**
 * The buttons in the waitlist mails pass through here (update-115): the page notes once that this
 * address tapped a link in this mail and sends the person on. Public, no login. The note is made from
 * the browser, so most mail scanners (which do not run scripts) are not counted.
 */
export const Route = createFileRoute("/m")({
  validateSearch: (s: Record<string, unknown>): { t?: string | undefined; m?: string | undefined; to?: string | undefined } => ({
    t: typeof s["t"] === "string" ? s["t"] : undefined,
    m: typeof s["m"] === "string" ? s["m"] : undefined,
    to: typeof s["to"] === "string" ? s["to"] : undefined,
  }),
  head: () => ({ meta: [{ title: "CeritaProject" }, { name: "robots", content: "noindex" }] }),
  component: MailClick,
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function MailClick() {
  const { t, m, to } = Route.useSearch();
  const href = targetUrl(to);
  useEffect(() => {
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      window.location.replace(href);
    };
    const timer = window.setTimeout(go, 1500);
    if (t && UUID.test(t) && isMailId(m)) {
      void supabase.rpc("mail_click" as never, { _token: t, _mail: m } as never).then(go, go);
    } else go();
    return () => window.clearTimeout(timer);
  }, [t, m, href]);
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6 text-center">
      <div className="space-y-3">
        <p className="text-4xl">💗</p>
        <p className="font-semibold">Even doorsturen…</p>
        <a href={href} className="text-sm underline">
          Gebeurt er niets? Tik hier.
        </a>
      </div>
    </main>
  );
}
