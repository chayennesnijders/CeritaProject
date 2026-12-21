import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TEXT_SIZE_BOOT } from "@/lib/text-size";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ambSourceFrom, rememberSource } from "@/lib/referral";
import { supabase } from "@/integrations/supabase/client";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <p className="mt-2 text-sm text-muted-foreground">Deze pagina bestaat niet.</p>
        <Link to="/" className="mt-6 inline-flex rounded-full bg-primary px-5 py-2 text-sm text-primary-foreground">
          Naar home
        </Link>
      </div>
    </div>
  );
}

/** After a new version goes live, an open app can still ask for old files: then reloading once fixes it. */
const isStaleVersion = (e: unknown) =>
  /dynamically imported module|Importing a module script failed|Loading chunk|error loading dynamically/i.test(
    e instanceof Error ? e.message : String(e),
  );

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    if (!isStaleVersion(error)) return;
    // Reload by itself, at most once a minute (so a new version later in the same visit also gets one,
    // but a file that is really missing never loops).
    try {
      const last = Number(sessionStorage.getItem("cerita-reloaded")) || 0;
      if (Date.now() - last < 60_000) return;
      sessionStorage.setItem("cerita-reloaded", String(Date.now()));
    } catch {
      return;
    }
    window.location.reload();
  }, [error]);
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-foreground">
          {isStaleVersion(error) ? "Er is een nieuwe versie" : "Er ging iets mis"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {isStaleVersion(error)
            ? "Tik op ‘Pagina herladen’ om verder te gaan."
            : "Probeer het opnieuw. Blijft het gebeuren? Maak een screenshot van dit scherm."}
        </p>
        <button
          onClick={() => { router.invalidate(); reset(); }}
          className="mt-6 rounded-full bg-primary px-5 py-2 text-sm text-primary-foreground"
        >
          Opnieuw proberen
        </button>
        <button onClick={() => window.location.reload()} className="mt-3 block w-full text-sm text-primary underline">
          Pagina herladen
        </button>
        <p className="mt-6 break-words font-mono text-[11px] text-muted-foreground">{message.slice(0, 300)}</p>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" },
      // Google Search Console: proves ownership of https://app.ceritaproject.nl/
      { name: "google-site-verification", content: "HNzL897g4yPsOo2YIxqOPjaYxyJHU9cXxQTuIPH244w" },
      { name: "theme-color", content: "#5a3a26" },
      { name: "apple-mobile-web-app-title", content: "CeritaProject" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700;800&family=Figtree:wght@400;500;600;700&family=Caveat:wght@500;600;700&display=swap" },
    ],
    scripts: [
      // Thema uit de opslag van dit apparaat toepassen vóór de eerste verfbeurt
      { children: "try{var t=localStorage.getItem('cerita-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}" },
      { children: TEXT_SIZE_BOOT },
      // In the iPhone app: hide the grey bar with arrows above the keyboard.
      { children: "if(/CeritaApp/.test(navigator.userAgent)||window.Capacitor){var n=0,k=function(){var K=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.Keyboard;if(K&&K.setAccessoryBarVisible){K.setAccessoryBarVisible({isVisible:false})}else if(n++<40){setTimeout(k,250)}};k()}" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="nl">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  // Remember an ambassador's link (?bron=amb-<code>) so an account made later counts for them.
  useEffect(() => {
    try {
      const source = ambSourceFrom(window.location.search);
      if (source) rememberSource(localStorage, source);
    } catch {
      /* no storage: the waitlist still counts the source itself */
    }
  }, []);
  // Push + offline screen: one service worker for every page.
  useEffect(() => {
    void import("@/lib/push-client").then((m) => m.registerAppServiceWorker());
  }, []);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event === "SIGNED_OUT") queryClient.clear();
      else queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      {/* offset + mobileOffset houden meldingen onder de vaste kopbalk, zodat die aantikbaar blijft */}
      <Toaster position="top-center" offset="4.5rem" mobileOffset="4.5rem" closeButton />
    </QueryClientProvider>
  );
}
