import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { isStudioHost } from "@/lib/site";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    // Remember the page (e.g. /testlijst from a link) so login brings people right back to it.
    if (!data.user) {
      // On ceritastudio.nl logging in happens on CeritaStudio's own page.
      if (typeof window !== "undefined" && isStudioHost(window.location.host))
        throw redirect({ to: "/studio-aanmelden", search: { inloggen: true, terug: location.href } as never });
      throw redirect({ to: "/auth", search: { terug: location.href } as never });
    }
  },
  component: AppShell,
});
