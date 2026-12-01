import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { SiteHero, SiteLayout, SiteSection } from "@/components/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { applicationProblem, BRANDS, PARTNER_RULES, type Brand } from "@/lib/partner";
import { QUIZ, QUIZ_TYPES, quizResult, type QuizResult } from "@/lib/partner-quiz";

export const Route = createFileRoute("/klantenzoeker")({
  head: () => ({
    meta: [
      { title: "Werken vanuit huis als klantenzoeker — CeritaProject" },
      {
        name: "description",
        content:
          "Zoek klanten voor CeritaProject en CeritaStudio en verdien commissie op abonnementen en deals. Vanuit huis, in je eigen tijd, vanaf 18 jaar. Doe de test!",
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
        title="Verdien vanuit huis, in je eigen tijd"
        text="Zoek klanten voor CeritaProject en CeritaStudio. Jij regelt de kennismaking, wij doen het gesprek, en jij verdient commissie. Benieuwd wat voor klantenzoeker jij bent?"
        primary={{ label: "Doe de test 🎲", href: "#aanmelden" }}
        secondary={{ label: "Hoe werkt het?", href: "#hoe" }}
      />

      <SiteSection title="Twee manieren om te verdienen">
        <div className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(BRANDS) as Brand[]).map((b) => (
            <div key={b} className="rounded-3xl border border-border bg-card p-5 shadow-soft">
              <p className="text-3xl" aria-hidden>
                {BRANDS[b].emoji}
              </p>
              <h3 className="mt-2 text-xl font-bold">{BRANDS[b].name}</h3>
              <p className="mt-1 text-sm">{BRANDS[b].what}</p>
              <p className="mt-2 text-sm text-muted-foreground">Voor: {BRANDS[b].who}.</p>
              <p className="mt-3 rounded-2xl bg-secondary p-3 text-sm text-secondary-foreground">
                {b === "project"
                  ? "💶 Commissie op maandabonnementen en jaarabonnementen."
                  : "💶 Commissie op deals, en op maandelijkse diensten zolang de klant blijft."}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 max-w-2xl rounded-2xl bg-muted p-4 text-sm">
          <b>Eerlijk vooraf:</b> geen vast salaris. Je werkt als zelfstandige en verdient als er een
          klant uit komt. Je geeft je inkomsten zelf op bij de Belastingdienst. De bedragen zie je
          in je portaal.
        </p>
      </SiteSection>

      <section id="hoe" className="scroll-mt-24">
        <SiteSection title="Zo werkt het">
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["1", "Doe de test", "Acht vragen, twee minuten. Wat voor klantenzoeker ben jij?"],
              [
                "2",
                "Wij kijken mee",
                "Past het? Dan krijg je een mail met je code en de link naar je portaal.",
              ],
              [
                "3",
                "Samen sparren",
                "In onze WhatsApp-groep wissel je tips uit met de andere klantenzoekers.",
              ],
              [
                "4",
                "Klanten doorgeven",
                "In je portaal geef je klanten door en zie je wat je verdient.",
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

      <SiteSection title="De afspraken">
        <ul className="max-w-2xl space-y-2">
          {PARTNER_RULES.map((r) => (
            <li key={r} className="flex gap-2">
              <span aria-hidden>✅</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </SiteSection>

      <section id="aanmelden" className="scroll-mt-24">
        <SiteSection title="Wat voor klantenzoeker ben jij?">
          <SignUpFlow />
        </SiteSection>
      </section>
    </SiteLayout>
  );
}

type Stage = "start" | "quiz" | "result" | "details" | "done";

/** The playful test, its result, then the few details we need, all in one card. */
function SignUpFlow() {
  const [stage, setStage] = useState<Stage>("start");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizResult | null>(null);

  function pick(optionId: string) {
    const q = QUIZ[step]!;
    const next = { ...answers, [q.id]: optionId };
    setAnswers(next);
    if (step + 1 < QUIZ.length) setStep(step + 1);
    else {
      setResult(quizResult(next));
      setStage("result");
    }
  }

  const card = "max-w-2xl rounded-3xl border border-border bg-card p-5 sm:p-8";
  if (stage === "start")
    return (
      <div className={card}>
        <p className="text-4xl" aria-hidden>
          🎲
        </p>
        <p className="mt-2 text-lg">
          Acht snelle vragen, geen goede of foute antwoorden. Daarna zie je welk type klantenzoeker
          je bent, en meld je je meteen aan.
        </p>
        <button
          onClick={() => setStage("quiz")}
          className="mt-4 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
        >
          Start de test
        </button>
      </div>
    );

  if (stage === "quiz") {
    const q = QUIZ[step]!;
    return (
      <div className={card}>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={QUIZ.length}
          aria-valuenow={step + 1}
          aria-label={`Vraag ${step + 1} van ${QUIZ.length}`}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${((step + 1) / QUIZ.length) * 100}%` }}
          />
        </div>
        <p className="mt-3 text-xs font-semibold text-muted-foreground">
          Vraag {step + 1} van {QUIZ.length}
        </p>
        <h3
          key={q.id}
          className="mt-1 animate-in fade-in text-xl font-bold motion-reduce:animate-none"
        >
          {q.question}
        </h3>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {q.options.map((o) => (
            <button
              key={o.id}
              onClick={() => pick(o.id)}
              aria-pressed={answers[q.id] === o.id}
              className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition active:scale-[0.98] ${
                answers[q.id] === o.id
                  ? "border-primary bg-primary/10"
                  : "border-input hover:border-primary/50"
              }`}
            >
              <span className="text-3xl" aria-hidden>
                {o.emoji}
              </span>
              <span className="font-semibold">{o.text}</span>
            </button>
          ))}
        </div>
        {step > 0 && (
          <button onClick={() => setStep(step - 1)} className="mt-4 text-sm underline">
            ← Vorige vraag
          </button>
        )}
      </div>
    );
  }

  if (stage === "result" && result) {
    const t = QUIZ_TYPES[result.type];
    return (
      <div
        role="status"
        className={`${card} animate-in zoom-in-95 text-center motion-reduce:animate-none`}
      >
        <p className="text-6xl" aria-hidden>
          {t.emoji}
        </p>
        <p className="mt-2 text-sm font-semibold text-muted-foreground">Jij bent…</p>
        <h3 className="text-3xl font-bold">{t.name}!</h3>
        <p className="mx-auto mt-3 max-w-md">{t.text}</p>
        <p className="mx-auto mt-3 max-w-md rounded-2xl bg-secondary p-3 text-sm text-secondary-foreground">
          💡 {t.tip}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            onClick={() => setStage("details")}
            className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
          >
            Meld je aan
          </button>
          <button
            onClick={() => {
              setStep(0);
              setAnswers({});
              setStage("quiz");
            }}
            className="rounded-full border-2 border-input px-6 py-3 font-semibold"
          >
            Opnieuw
          </button>
        </div>
      </div>
    );
  }

  if (stage === "details" && result)
    return <Details result={result} onDone={() => setStage("done")} />;

  return (
    <div role="status" className="max-w-2xl rounded-3xl bg-secondary p-6 text-secondary-foreground">
      <p className="text-2xl font-bold">Dank je wel! 🎉</p>
      <p className="mt-2">
        Je aanmelding en je testuitslag zijn binnen. We kijken ernaar en laten zo snel mogelijk van
        ons horen. Past het? Dan krijg je een mail met je code, de link naar je portaal en de
        WhatsApp-groep.
      </p>
    </div>
  );
}

function Details({ result, onDone }: { result: QuizResult; onDone: () => void }) {
  const [f, setF] = useState({ name: "", email: "", phone: "", city: "", note: "" });
  const [brands, setBrands] = useState<Brand[]>(["project", "studio"]);
  const [adult, setAdult] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [trap, setTrap] = useState(""); // hidden field: only bots fill it in
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set =
    (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setF({ ...f, [k]: e.target.value });
  const toggle = (b: Brand) =>
    setBrands(brands.includes(b) ? brands.filter((x) => x !== b) : [...brands, b]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const problem = applicationProblem({ ...f, brands, adult, privacy });
    if (problem) {
      setError(problem);
      return;
    }
    if (trap) {
      onDone();
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc("apply_partner", {
      _name: f.name,
      _email: f.email,
      _phone: f.phone,
      _city: f.city,
      _hours: result.hours,
      _motivation: f.note,
      _brands: brands,
      _quiz: { type: result.type, scores: result.scores, answers: result.answers },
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
    onDone();
  }

  const field = "mt-1 w-full rounded-2xl border border-input bg-background px-4 py-3 text-base";
  return (
    <form
      onSubmit={send}
      className="max-w-2xl space-y-4 rounded-3xl border border-border bg-card p-5 sm:p-8"
      noValidate
    >
      <p className="font-semibold">
        {QUIZ_TYPES[result.type].emoji} Leuk, {QUIZ_TYPES[result.type].name}! Nog even dit:
      </p>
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
          Telefoonnummer{" "}
          <span className="font-normal text-muted-foreground">(voor de WhatsApp-groep)</span>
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
      <fieldset>
        <legend className="text-sm font-semibold">Waarmee wil je verdienen? *</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {(Object.keys(BRANDS) as Brand[]).map((b) => (
            <label
              key={b}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-3 text-sm ${brands.includes(b) ? "border-primary bg-primary/10" : "border-input"}`}
            >
              <input
                type="checkbox"
                checked={brands.includes(b)}
                onChange={() => toggle(b)}
                className="mt-1 size-5 shrink-0"
              />
              <span>
                <span className="block font-semibold">
                  {BRANDS[b].emoji} {BRANDS[b].name}
                </span>
                <span className="block text-muted-foreground">{BRANDS[b].who}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-semibold">
        Wil je nog iets kwijt? <span className="font-normal text-muted-foreground">(mag leeg)</span>
        <textarea
          className={field}
          rows={3}
          value={f.note}
          onChange={set("note")}
          maxLength={1000}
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
          gelezen. CeritaProject gebruikt mijn gegevens en testuitslag alleen om mijn aanmelding te
          bekijken en contact met mij op te nemen. *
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
