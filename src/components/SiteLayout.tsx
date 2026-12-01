import { Link } from "@tanstack/react-router";
import { HELP_LINES, ORG } from "@/lib/legal";
import { APP_URL, SITE_NAV } from "@/lib/site";

/**
 * The public website (ceritaproject.nl): one calm layout for everyone, readable without an account.
 * Accessible on purpose: a skip link, real headings and landmarks, big tap targets, a menu that works
 * without JavaScript, and colours with enough contrast.
 */
export function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#inhoud"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Naar de inhoud
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link
            to="/"
            className="flex items-center gap-2 font-display text-lg font-bold"
            aria-label="CeritaProject, naar de startpagina"
          >
            <img src="/cerita-logo.webp" alt="" className="size-9 rounded-xl" />
            <span>CeritaProject</span>
          </Link>
          <nav aria-label="Hoofdmenu" className="ml-auto hidden items-center gap-1 md:flex">
            {SITE_NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="rounded-full px-3 py-2 text-sm font-semibold hover:bg-muted"
                activeProps={{ className: "bg-muted", "aria-current": "page" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <a
            href={`${APP_URL}/auth`}
            className="ml-auto rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground md:ml-2"
          >
            Inloggen
          </a>
          {/* <details> opens and closes without JavaScript, and screen readers announce it as a toggle. */}
          <details className="relative md:hidden">
            <summary className="grid size-11 cursor-pointer list-none place-items-center rounded-full border border-input [&::-webkit-details-marker]:hidden">
              <span aria-hidden>☰</span>
              <span className="sr-only">Menu</span>
            </summary>
            <nav
              aria-label="Menu"
              className="absolute right-0 top-12 w-64 space-y-1 rounded-2xl border border-border bg-card p-2 shadow-soft"
            >
              {SITE_NAV.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  className="block rounded-xl px-3 py-3 font-semibold hover:bg-muted"
                >
                  {n.emoji} {n.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </header>
      <main id="inhoud" className="mx-auto max-w-5xl px-4 pb-16">
        {children}
      </main>
      <footer className="border-t border-border bg-muted/40">
        <div className="mx-auto grid max-w-5xl gap-6 px-4 py-10 text-sm sm:grid-cols-3">
          <div>
            <p className="font-display font-bold">CeritaProject</p>
            <p className="mt-2 text-muted-foreground">
              Een veilige plek voor jongeren van 13 tot 27 jaar. Gratis en zonder advertenties.
            </p>
            {ORG.kvk && <p className="mt-2 text-muted-foreground">KvK {ORG.kvk}</p>}
          </div>
          <nav aria-label="Meer informatie">
            <p className="font-semibold">Meer informatie</p>
            <ul className="mt-2 space-y-1">
              {(
                [
                  ["/lessen", "Lessen voor leraren"],
                  ["/schoolpakket", "Schoolpakket"],
                  ["/huisregels", "Huisregels"],
                  ["/privacy", "Privacy"],
                  ["/voorwaarden", "Voorwaarden"],
                  ["/contact-ons", "Contact"],
                ] as const
              ).map(([to, label]) => (
                <li key={to}>
                  <Link to={to} className="underline-offset-2 hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="font-semibold">Heb je nu hulp nodig?</p>
            <ul className="mt-2 space-y-1">
              {HELP_LINES.slice(0, 3).map((h) => (
                <li key={h.name}>
                  <a href={h.href} className="font-semibold underline-offset-2 hover:underline">
                    {h.name}
                  </a>{" "}
                  <span className="text-muted-foreground">· {h.what}</span>
                </li>
              ))}
            </ul>
            <Link to="/hulp" className="mt-2 inline-block underline">
              Alle hulplijnen
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** A big, plain section heading with an optional intro line. */
export function SiteSection({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12">
      <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
      {intro && <p className="mt-2 max-w-2xl text-muted-foreground">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** The top of each page: a heading, a short line and up to two buttons. */
export function SiteHero({
  emoji,
  title,
  text,
  primary,
  secondary,
}: {
  emoji: string;
  title: string;
  text: string;
  primary?: { label: string; href: string };
  secondary?: { label: string; href: string };
}) {
  return (
    <section className="mt-6 rounded-[2rem] bg-warm px-6 py-10 text-blush sm:px-10 sm:py-14">
      <p className="text-4xl" aria-hidden>
        {emoji}
      </p>
      <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg opacity-90">{text}</p>
      {(primary || secondary) && (
        <div className="mt-6 flex flex-wrap gap-3">
          {primary && (
            <a
              href={primary.href}
              className="rounded-full bg-secondary px-6 py-3 font-semibold text-secondary-foreground"
            >
              {primary.label}
            </a>
          )}
          {secondary && (
            <a
              href={secondary.href}
              className="rounded-full border-2 border-current px-6 py-3 font-semibold"
            >
              {secondary.label}
            </a>
          )}
        </div>
      )}
    </section>
  );
}

/** A card with an emoji, a title and a line of text; a link when `to` is given. */
export function SiteCard({
  emoji,
  title,
  text,
  to,
}: {
  emoji: string;
  title: string;
  text: string;
  to?: string;
}) {
  const inner = (
    <>
      <p className="text-3xl" aria-hidden>
        {emoji}
      </p>
      <h3 className="mt-2 text-lg font-bold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {to && <p className="mt-3 text-sm font-semibold text-primary">Lees meer →</p>}
    </>
  );
  return to ? (
    <a
      href={to}
      className="block rounded-3xl border border-border bg-card p-5 shadow-soft transition hover:-translate-y-0.5"
    >
      {inner}
    </a>
  ) : (
    <div className="rounded-3xl border border-border bg-card p-5 shadow-soft">{inner}</div>
  );
}
