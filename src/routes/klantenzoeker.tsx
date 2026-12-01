import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { SiteHero, SiteLayout, SiteSection } from "@/components/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { applicationProblem, PARTNER_RULES, PARTNER_TIPS } from "@/lib/partner";

export const Route = createFileRoute("/klantenzoeker")({
  head: () => ({
    meta: [
      { title: "Werken vanuit huis als klantenzoeker — CeritaProject" },
      {
        name: "description",
        content:
          "Zoek scholen en organisaties voor CeritaProject en verdien commissie per kennismaking en per licentie. Vanuit huis, in je eigen tijd, vanaf 18 jaar.",
      },
    ],
  }),
  component: PartnerPage,
});

const HOURS = [
  "Een paar uur per week",
  "4 tot 8 uur per week",
  "8 tot 16 uur per week",
  "Meer dan 16 uur per week",
];

function PartnerPage() {
  return (
    <SiteLayout>
      <SiteHero
        emoji="💼"
        title="Verdien vanuit huis met werk dat ertoe doet"
        text="Help scholen en organisaties kennismaken met CeritaProject: een veilige app en lessen over mentaal welzijn voor jongeren. Jij regelt de afspraak, wij doen het gesprek. Je verdient commissie, in je eigen tijd."
        primary={{ label: "Meld je aan", href: "#aanmelden" }}
        secondary={{ label: "Hoe werkt het?", href: "#hoe" }}
      />

      <SiteSection title="Wat ga je doen?">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            [
              "🔎",
              "Organisaties zoeken",
              "Middelbare scholen, mbo's, gemeenten, jongerenwerk en hulpverlening. Vaak begin je in je eigen netwerk.",
            ],
            [
              "📞",
              "Een kennismaking regelen",
              "Je legt kort uit wat CeritaProject doet en vraagt of ze open staan voor een gesprek van twintig minuten.",
            ],
            [
              "📲",
              "Doorgeven in je portaal",
              "Je geeft de organisatie en contactpersoon door. CeritaProject neemt het gesprek over.",
            ],
          ].map(([emoji, title, text]) => (
            <div key={title} className="rounded-3xl border border-border bg-card p-5 shadow-soft">
              <p className="text-3xl" aria-hidden>
                {emoji}
              </p>
              <h3 className="mt-2 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </SiteSection>

      <SiteSection title="Wat verdien je?">
        <div className="max-w-2xl space-y-3">
          <p>
            Je verdient <b>commissie van CeritaProject</b>: een bedrag voor elk kennismakingsgesprek
            dat doorgaat, en een extra bedrag als de organisatie een licentie neemt. In je portaal
            zie je precies wat je hebt verdiend en wat al is uitbetaald.
          </p>
          <p>
            De bedragen hoor je als je aanmelding is goedgekeurd, en ze staan altijd in je portaal.
          </p>
          <p className="rounded-2xl bg-muted p-4 text-sm">
            <b>Eerlijk vooraf:</b> dit is geen baan met een vast salaris. Je werkt als zelfstandige
            en verdient alleen als er een gesprek of licentie uit komt. Je geeft je inkomsten zelf
            op bij de Belastingdienst, met een inschrijving bij de KvK of als bijverdienste. Twijfel
            je wat voor jou past? Vraag het dan even na bij een boekhouder.
          </p>
        </div>
      </SiteSection>

      <section id="hoe" className="scroll-mt-24">
        <SiteSection title="Zo werkt het">
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["1", "Meld je aan", "Met het formulier hieronder. Dat duurt twee minuten."],
              [
                "2",
                "We bekijken je aanmelding",
                "Vaak nemen we even contact met je op voor een kort gesprek.",
              ],
              [
                "3",
                "Je krijgt een mail",
                "Met uitleg, je eigen code en de link om in te loggen als klantenzoeker.",
              ],
              [
                "4",
                "Aan de slag",
                "In je portaal vind je tips, geef je organisaties door en zie je je resultaten en vergoedingen.",
              ],
            ].map(([n, title, text]) => (
              <li key={n} className="rounded-3xl bg-secondary p-5 text-secondary-foreground">
                <p className="font-display text-3xl font-bold" aria-hidden>
                  {n}
                </p>
                <h3 className="mt-1 text-lg font-bold">{title}</h3>
                <p className="mt-1 text-sm">{text}</p>
              </li>
            ))}
          </ol>
        </SiteSection>
      </section>

      <SiteSection title="Wie zoeken we?">
        <ul className="max-w-2xl list-inside list-disc space-y-2">
          <li>Je bent 18 jaar of ouder en woont in Nederland.</li>
          <li>
            Je spreekt en schrijft goed Nederlands en vindt het leuk om mensen te bellen of te
            mailen.
          </li>
          <li>
            Je hebt een telefoon of laptop en een paar uur per week. Wanneer je werkt, bepaal je
            zelf.
          </li>
          <li>
            Je vindt het belangrijk dat jongeren een veilige plek hebben. Ervaring met verkoop of
            onderwijs is fijn, maar niet nodig.
          </li>
        </ul>
      </SiteSection>

      <SiteSection
        title="De afspraken"
        intro="Iedere klantenzoeker houdt zich hieraan. Zo blijft CeritaProject betrouwbaar voor scholen en veilig voor jongeren."
      >
        <ul className="max-w-2xl space-y-2">
          {PARTNER_RULES.map((r) => (
            <li key={r} className="flex gap-2">
              <span aria-hidden>✅</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </SiteSection>

      <SiteSection title="Een voorproefje van de tips">
        <div className="grid gap-4 sm:grid-cols-3">
          {PARTNER_TIPS.slice(0, 3).map((t) => (
            <div key={t.title} className="rounded-3xl border border-border bg-card p-5">
              <h3 className="font-bold">{t.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t.text}</p>
            </div>
          ))}
        </div>
      </SiteSection>

      <section id="aanmelden" className="scroll-mt-24">
        <SiteSection title="Meld je aan">
          <ApplicationForm />
        </SiteSection>
      </section>
    </SiteLayout>
  );
}

function ApplicationForm() {
  const [f, setF] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    hours: "",
    experience: "",
    motivation: "",
  });
  const [adult, setAdult] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [trap, setTrap] = useState(""); // hidden field: only bots fill it in
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set =
    (k: keyof typeof f) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setF({ ...f, [k]: e.target.value });

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const problem = applicationProblem({ ...f, adult, privacy });
    if (problem) {
      setError(problem);
      return;
    }
    if (trap) {
      setDone(true);
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc("apply_partner", {
      _name: f.name,
      _email: f.email,
      _phone: f.phone,
      _city: f.city,
      _hours: f.hours,
      _experience: f.experience,
      _motivation: f.motivation,
      _adult: adult,
      _privacy: privacy,
    });
    setBusy(false);
    if (error) {
      setError(
        error.code === "PGRST202"
          ? "Aanmelden kan nog niet. Probeer het later opnieuw."
          : error.message,
      );
      return;
    }
    setDone(true);
  }

  if (done)
    return (
      <div
        role="status"
        className="max-w-2xl rounded-3xl bg-secondary p-6 text-secondary-foreground"
      >
        <p className="text-2xl font-bold">Dank je wel! 🎉</p>
        <p className="mt-2">
          Je aanmelding is binnen. We bekijken hem zo snel mogelijk en nemen contact met je op via{" "}
          {f.email.trim() || "je e-mailadres"}. Is je aanmelding goedgekeurd? Dan krijg je een mail
          met je code en de link naar je portaal.
        </p>
      </div>
    );

  const field = "mt-1 w-full rounded-2xl border border-input bg-background px-4 py-3 text-base";
  return (
    <form
      onSubmit={send}
      className="max-w-2xl space-y-4 rounded-3xl border border-border bg-card p-5 sm:p-8"
      noValidate
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Je naam *
          <input
            className={field}
            value={f.name}
            onChange={set("name")}
            autoComplete="name"
            maxLength={80}
            required
          />
        </label>
        <label className="block text-sm font-semibold">
          Je e-mailadres *
          <input
            className={field}
            type="email"
            value={f.email}
            onChange={set("email")}
            autoComplete="email"
            maxLength={200}
            required
          />
        </label>
        <label className="block text-sm font-semibold">
          Telefoonnummer <span className="font-normal text-muted-foreground">(mag leeg)</span>
          <input
            className={field}
            type="tel"
            value={f.phone}
            onChange={set("phone")}
            autoComplete="tel"
            maxLength={30}
          />
        </label>
        <label className="block text-sm font-semibold">
          Woonplaats <span className="font-normal text-muted-foreground">(mag leeg)</span>
          <input
            className={field}
            value={f.city}
            onChange={set("city")}
            autoComplete="address-level2"
            maxLength={80}
          />
        </label>
      </div>
      <label className="block text-sm font-semibold">
        Hoeveel tijd heb je ongeveer?
        <select className={field} value={f.hours} onChange={set("hours")}>
          <option value="">Kies…</option>
          {HOURS.map((h) => (
            <option key={h}>{h}</option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-semibold">
        Ervaring <span className="font-normal text-muted-foreground">(mag leeg)</span>
        <textarea
          className={field}
          rows={3}
          value={f.experience}
          onChange={set("experience")}
          maxLength={1000}
          placeholder="Bijvoorbeeld verkoop, klantenservice, onderwijs of jongerenwerk"
        />
      </label>
      <label className="block text-sm font-semibold">
        Waarom wil je dit doen? *
        <textarea
          className={field}
          rows={4}
          value={f.motivation}
          onChange={set("motivation")}
          maxLength={1000}
          required
        />
      </label>
      <input
        tabIndex={-1}
        aria-hidden
        autoComplete="off"
        value={trap}
        onChange={(e) => setTrap(e.target.value)}
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
        name="website"
      />
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={adult}
          onChange={(e) => setAdult(e.target.checked)}
          className="mt-1 size-5 shrink-0"
        />
        <span>Ik ben 18 jaar of ouder. *</span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={privacy}
          onChange={(e) => setPrivacy(e.target.checked)}
          className="mt-1 size-5 shrink-0"
        />
        <span>
          Ik heb de{" "}
          <Link to="/privacy" className="underline">
            privacyverklaring
          </Link>{" "}
          gelezen. CeritaProject gebruikt mijn gegevens alleen om mijn aanmelding te bekijken en
          contact met mij op te nemen. *
        </span>
      </label>
      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive"
        >
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-full bg-primary px-6 py-4 text-base font-semibold text-primary-foreground disabled:opacity-60 sm:w-auto"
      >
        {busy ? "Bezig…" : "Aanmelding versturen"}
      </button>
    </form>
  );
}
