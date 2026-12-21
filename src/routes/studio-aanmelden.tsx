import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useMe } from "@/lib/auth";
import { friendlyAuthError, passwordProgress } from "@/lib/auth-messages";
import { safeReturnPath } from "@/lib/return-path";
import { STUDIO_TAGLINE, talentAgeOk, TALENT_MAX_AGE, TALENT_MIN_AGE } from "@/lib/studio";

type Side = "org" | "talent";
type Mode = "aanmelden" | "inloggen" | "vergeten";

export const Route = createFileRoute("/studio-aanmelden")({
  validateSearch: (s: Record<string, unknown>) => ({
    kant: s["kant"] === "org" || s["kant"] === "talent" ? (s["kant"] as Side) : undefined,
    inloggen:
      s["inloggen"] === 1 || s["inloggen"] === "1" || s["inloggen"] === true ? true : undefined,
    terug: typeof s["terug"] === "string" ? (s["terug"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Aanmelden bij CeritaStudio" },
      {
        name: "description",
        content:
          "Maak je account voor CeritaStudio, als organisatie of als jongere van 18 tot en met 27.",
      },
    ],
  }),
  component: StudioSignup,
});

const field = "mt-1 h-12 w-full rounded-2xl border border-input bg-background px-4 text-base";

/**
 * CeritaStudio's own sign-up and login, separate from CeritaProject's /auth. A new account gets
 * wants_studio, studio_name and (for young people) studio_birthdate in its metadata; after confirming
 * the e-mail, BirthdateGate turns it into a studio account by itself (become_studio).
 */
function StudioSignup() {
  const search = Route.useSearch();
  const nav = useNavigate();
  const { data: me } = useMe();
  const [mode, setMode] = useState<Mode>(search.inloggen ? "inloggen" : "aanmelden");
  const [side, setSide] = useState<Side | null>(search.kant ?? null);
  const [name, setName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<"aanmelden" | "vergeten" | null>(null);
  const pw = passwordProgress(password);
  const next = search.terug ? safeReturnPath(search.terug) : "/studio";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === "aanmelden") {
      if (!side) return setError("Kies eerst: organisatie of jongere.");
      if (name.trim().length < 2)
        return setError(
          side === "org" ? "Vul de naam van je organisatie in." : "Vul je voornaam in.",
        );
      if (side === "talent" && (!birthdate || !talentAgeOk(birthdate)))
        return setError(
          `CeritaStudio is nu voor jongeren van ${TALENT_MIN_AGE} tot en met ${TALENT_MAX_AGE} jaar.`,
        );
      if (!pw.ok) return setError("Kies een wachtwoord van minstens 8 tekens.");
      if (!agree)
        return setError("Vink aan dat je akkoord gaat met de regels en de privacyverklaring.");
    }
    setBusy(true);
    try {
      if (mode === "aanmelden") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/studio`,
            data: {
              display_name: name.trim(),
              wants_studio: side,
              studio_name: name.trim(),
              ...(side === "talent" ? { studio_birthdate: birthdate } : {}),
            },
          },
        });
        if (error) throw error;
        if (data.user && !data.user.identities?.length) {
          setMode("inloggen");
          setError(
            "Dit e-mailadres heeft al een account. Log hieronder in of kies ‘Wachtwoord vergeten?’.",
          );
          return;
        }
        // With e-mail confirmation off in Supabase, sign-up hands back a session: go straight in.
        if (data.session) {
          nav({ href: next });
          return;
        }
        setSent("aanmelden");
      } else if (mode === "inloggen") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        nav({ href: next });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("vergeten");
      }
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : ""));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout brand="studio">
      <div className="mx-auto mt-8 max-w-md space-y-4">
        <div className="text-center">
          <p className="text-4xl" aria-hidden>
            ✨
          </p>
          <h1 className="mt-2 text-3xl font-bold">CeritaStudio</h1>
          <p className="text-muted-foreground">{STUDIO_TAGLINE}</p>
        </div>

        {me?.user ? (
          <div className="space-y-3 rounded-3xl bg-card p-6 text-center shadow-soft">
            <p>Je bent al ingelogd 🙌</p>
            {me.isAdmin ? (
              <Button
                className="h-12 w-full rounded-full"
                onClick={() => nav({ to: "/studio-beheer" })}
              >
                ✨ Naar het beheer
              </Button>
            ) : (
              <Button className="h-12 w-full rounded-full" onClick={() => nav({ to: "/studio" })}>
                Naar mijn CeritaStudio
              </Button>
            )}
          </div>
        ) : sent ? (
          <div className="space-y-3 rounded-3xl bg-card p-6 text-center shadow-soft">
            <p className="text-4xl">💌</p>
            <h2 className="text-xl font-bold">Check je mail</h2>
            <p className="text-sm text-muted-foreground">
              {sent === "aanmelden"
                ? `We hebben een mail gestuurd naar ${email}. Tik op de knop in de mail, dan staat je CeritaStudio-account klaar.`
                : `Als ${email} een account heeft, staat er een link klaar om een nieuw wachtwoord te kiezen.`}
            </p>
            {sent === "aanmelden" && (
              <button
                type="button"
                className="text-sm font-semibold text-primary underline"
                onClick={async () => {
                  const { error } = await supabase.auth.resend({
                    type: "signup",
                    email,
                    options: { emailRedirectTo: `${window.location.origin}/studio` },
                  });
                  setError(error ? friendlyAuthError(error.message) : null);
                }}
              >
                Geen mail gekregen? Opnieuw sturen
              </button>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
        ) : (
          <>
            <div
              role="tablist"
              aria-label="Aanmelden of inloggen"
              className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1 text-sm font-semibold"
            >
              {(
                [
                  ["aanmelden", "Account maken"],
                  ["inloggen", "Inloggen"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={mode === id || (id === "inloggen" && mode === "vergeten")}
                  onClick={() => {
                    setMode(id);
                    setError(null);
                  }}
                  className={`rounded-full py-2 ${mode === id || (id === "inloggen" && mode === "vergeten") ? "bg-primary text-primary-foreground" : ""}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
              {mode === "aanmelden" && (
                <>
                  <p className="text-sm font-semibold">Wie ben jij?</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ["org", "🏢", "Organisatie", "Bedrijf, organisatie of particulier"],
                        [
                          "talent",
                          "🙋",
                          "Jongere",
                          `${TALENT_MIN_AGE} tot en met ${TALENT_MAX_AGE} jaar`,
                        ],
                      ] as const
                    ).map(([id, emoji, label, sub]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={side === id}
                        onClick={() => setSide(id)}
                        className={`rounded-2xl border-2 p-3 text-left ${side === id ? "border-primary bg-primary/10" : "border-input"}`}
                      >
                        <span className="block text-2xl" aria-hidden>
                          {emoji}
                        </span>
                        <span className="block font-semibold">{label}</span>
                        <span className="block text-xs text-muted-foreground">{sub}</span>
                      </button>
                    ))}
                  </div>
                  {side && (
                    <label className="block text-sm">
                      {side === "org"
                        ? "Naam van je organisatie (of je eigen naam als particulier)"
                        : "Je voornaam"}
                      <input
                        className={field}
                        value={name}
                        maxLength={side === "org" ? 120 : 60}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete={side === "org" ? "organization" : "given-name"}
                      />
                    </label>
                  )}
                  {side === "talent" && (
                    <label className="block text-sm">
                      Je geboortedatum
                      <input
                        type="date"
                        className={field}
                        value={birthdate}
                        max={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => setBirthdate(e.target.value)}
                      />
                      <span className="mt-1 block text-xs text-muted-foreground">
                        Organisaties zien alleen je leeftijd, nooit je geboortedatum.
                      </span>
                    </label>
                  )}
                </>
              )}

              <label className="block text-sm">
                E-mailadres
                <input
                  type="email"
                  required
                  className={field}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </label>
              {mode !== "vergeten" && (
                <label className="block text-sm">
                  Wachtwoord
                  <input
                    type="password"
                    required
                    className={field}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === "aanmelden" ? "new-password" : "current-password"}
                  />
                  {mode === "aanmelden" && password && !pw.ok && (
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Nog {pw.left} tekens
                    </span>
                  )}
                </label>
              )}

              {mode === "aanmelden" && (
                <label className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={agree}
                    onChange={(e) => setAgree(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Ik ga akkoord met de{" "}
                    <Link to="/voorwaarden" className="underline">
                      voorwaarden
                    </Link>{" "}
                    en de{" "}
                    <Link to="/privacy" className="underline">
                      privacyverklaring
                    </Link>
                    . Alles wat ik plaats, bekijkt CeritaStudio eerst.
                  </span>
                </label>
              )}

              {error && (
                <p className="rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </p>
              )}

              <Button type="submit" disabled={busy} className="h-12 w-full rounded-full text-base">
                {busy
                  ? "Even geduld…"
                  : mode === "aanmelden"
                    ? "Account maken"
                    : mode === "inloggen"
                      ? "Inloggen"
                      : "Stuur herstel-link"}
              </Button>

              {mode === "inloggen" && (
                <button
                  type="button"
                  onClick={() => setMode("vergeten")}
                  className="block w-full text-center text-sm font-semibold text-primary"
                >
                  Wachtwoord vergeten?
                </button>
              )}
              {mode === "vergeten" && (
                <button
                  type="button"
                  onClick={() => setMode("inloggen")}
                  className="block w-full text-center text-sm text-muted-foreground underline"
                >
                  Terug naar inloggen
                </button>
              )}
            </form>
            <p className="text-center text-xs text-muted-foreground">
              Met een CeritaStudio-account zie je alleen CeritaStudio, niets van de jongeren-app van
              CeritaProject.
            </p>
          </>
        )}
      </div>
    </SiteLayout>
  );
}
