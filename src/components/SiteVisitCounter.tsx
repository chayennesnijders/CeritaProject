import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { deviceKind } from "@/lib/install";
import { cleanPath, isBot, NO_COUNT_KEY, VISIT_KEY, visitSource } from "@/lib/site-stats";

/**
 * Counts a page view on the public website (update-110): no cookies, no IP address, no account.
 * The first page of a browser session counts as a visit (sessionStorage), so nobody is followed.
 */
export function SiteVisitCounter({ site }: { site: "project" | "studio" }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    try {
      if (isBot(navigator.userAgent, navigator.webdriver)) return;
      if (localStorage.getItem(NO_COUNT_KEY) === "1") return;
      const visit = !sessionStorage.getItem(VISIT_KEY);
      if (visit) sessionStorage.setItem(VISIT_KEY, "1");
      const standalone = window.matchMedia?.("(display-mode: standalone)").matches ?? false;
      void supabase.rpc(
        "log_site_view" as never,
        {
          _path: cleanPath(path),
          _visit: visit,
          _source: visit
            ? visitSource(location.search, document.referrer, location.hostname)
            : "direct",
          _device: deviceKind(navigator.userAgent, navigator.maxTouchPoints, standalone),
          _site: site,
        } as never,
      );
    } catch {
      /* counting never gets in the way */
    }
  }, [path, site]);
  return null;
}
