import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { OrgTypeOptions } from "@/components/OrgTypeOptions";
import { supabase } from "@/integrations/supabase/client";
import { normalizeRefCode } from "@/lib/partner";
import {
  CONTACT_WAYS as MEET_WAYS,
  needsPhone,
  preferredFromWays,
  PROVINCES,
} from "@/lib/assignments";
import {
  INTAKE_QUESTIONS,
  intakeAdvice,
  intakeProblem,
  type IntakeAdvice,
  type IntakeAnswers,
  type IntakeContact,
} from "@/lib/school-intake";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/intake")({
  // ?via=<klantenzoeker id> or ?code=<their code> links the school to whoever sent it (checked in the database).
  validateSearch: (s: Record<string, unknown>): { via?: string; code?: string } => {
    const out: { via?: string; code?: string } = {};
    if (typeof s["via"] === "string" && UUID.test(s["via"])) out.via = s["via"];
    const code = typeof s["code"] === "string" ? normalizeRefCode(s["code"]) : null;
    if (code) out.code = code;
    return out;
  },
  head: () => ({
    meta: [
      { title: "Intake — CeritaProject" },
      {
        name: "description",
        content:
          "Vijf korte vragen, een advies op maat en u kiest zelf hoe we contact opnemen: mail, WhatsApp of bellen.",
      },
    ],
  }),
  component: IntakePage,
});

type Stage = "start" | "vragen" | "advies" | "gegevens" | "klaar";

function IntakePage() {
  const { via, code } = Route.useSearch();
  const [stage, setStage] = useState<Stage>("start");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<IntakeAnswers>({});
  const [advice, setAdvice] = useState<IntakeAdvice | null>(null);
  const card = "mt-6 max-w-2xl rounded-3xl border border-border bg-card p-5 sm:p-8";

  function next(a: IntakeAnswers) {
    if (step + 1 < INTAKE_QUESTIONS.length) setStep(step + 1);
    else {
      setAdvice(intakeAdvice(a));
      setStage("advies");
    }
  }
  function pick(id: string) {
    const q = INTAKE_QUESTIONS[step]!;
    if (q.multi) {
      const cur = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
      setAnswers({
        ...answers,
        [q.id]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
      });
      return;
    }
    const a = { ...answers, [q.id]: id };
    setAnswers(a);
    next(a);
  }

  return (
    <SiteLayout>
      <section className="mt-6">
        <p className="text-4xl" aria-hidden>
          🏫
        </p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Intake voor scholen en organisaties</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Vijf korte vragen, een advies dat bij u past en u kiest zelf hoe we contact opnemen. Geen
          verkooppraatje: u beslist zelf of en wanneer u een gesprek wilt.
        </p>
      </section>

      {stage === "start" && (
        <div className={card}>
          <ul className="space-y-2 text-sm">
            <li>⏱️ Duurt ongeveer twee minuten</li>
            <li>💬 U kiest: een mail, een WhatsApp-bericht of een belletje</li>
            <li>🔑 Past het? Dan krijgt u een code om met de lessen te beginnen</li>
          </ul>
          <button
            onClick={() => setStage("vragen")}
            className="mt-5 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
          >
            Start de intake
          </button>
        </div>
      )}

      {stage === "vragen" && (
        <div className={card}>
          {(() => {
            const q = INTAKE_QUESTIONS[step]!;
            const chosen = answers[q.id];
            const isOn = (id: string) =>
              Array.isArray(chosen) ? chosen.includes(id) : chosen === id;
            return (
              <>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={INTAKE_QUESTIONS.length}
                  aria-valuenow={step + 1}
                  aria-label={`Vraag ${step + 1} van ${INTAKE_QUESTIONS.length}`}
                  className="h-2 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${((step + 1) / INTAKE_QUESTIONS.length) * 100}%` }}
                  />
                </div>
                <p className="mt-3 text-xs font-semibold text-muted-foreground">
                  Vraag {step + 1} van {INTAKE_QUESTIONS.length}
                  {q.multi ? " · kies er gerust meer" : ""}
                </p>
                <h2
                  key={q.id}
                  className="mt-1 animate-in fade-in text-xl font-bold motion-reduce:animate-none"
                >
                  {q.question}
                </h2>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {q.options.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => pick(o.id)}
                      aria-pressed={isOn(o.id)}
                      className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition active:scale-[0.98] ${isOn(o.id) ? "border-primary bg-primary/10" : "border-input hover:border-primary/50"}`}
                    >
                      <span className="text-3xl" aria-hidden>
                        {o.emoji}
                      </span>
                      <span className="font-semibold">{o.text}</span>
                      {isOn(o.id) && (
                        <span
                          className="ml-auto grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs text-primary-foreground"
                          aria-hidden
                        >
                          ✓
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {step > 0 && (
                    <button onClick={() => setStep(step - 1)} className="text-sm underline">
                      ← Vorige vraag
                    </button>
                  )}
                  {q.multi && (
                    <button
                      onClick={() => next(answers)}
                      disabled={!Array.isArray(chosen) || chosen.length === 0}
                      className="ml-auto rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-foreground disabled:opacity-50"
                    >
                      Volgende
                    </button>
                  )}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {stage === "advies" && advice && (
        <div role="status" className={`${card} animate-in zoom-in-95 motion-reduce:animate-none`}>
          <p className="text-sm font-semibold text-muted-foreground">Ons advies voor u</p>
          <h2 className="mt-1 text-2xl font-bold">✨ {advice.title}</h2>
          <p className="mt-2">{advice.text}</p>
          <ul className="mt-3 space-y-1 text-sm">
            {advice.includes.map((i) => (
              <li key={i}>✅ {i}</li>
            ))}
          </ul>
          <p className="mt-3 rounded-2xl bg-muted p-3 text-sm">
            De prijs hangt af van het aantal jongeren en wat u wilt gebruiken. U krijgt een voorstel
            op maat, zonder verplichtingen.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => setStage("gegevens")}
              className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground"
            >
              Ik wil meer weten
            </button>
            <button
              onClick={() => {
                setStep(0);
                setStage("vragen");
              }}
              className="rounded-full border-2 border-input px-6 py-3 font-semibold"
            >
              Antwoorden aanpassen
            </button>
          </div>
        </div>
      )}

      {stage === "gegevens" && advice && (
        <ContactForm
          answers={answers}
          advice={advice}
          via={via}
          code={code}
          onDone={() => setStage("klaar")}
        />
      )}

      {stage === "klaar" && (
        <div
          role="status"
          className="mt-6 max-w-2xl rounded-3xl bg-secondary p-6 text-secondary-foreground"
        >
          <p className="text-2xl font-bold">Dank u wel! 🎉</p>
          <p className="mt-2">
            Uw intake is binnen. U krijgt binnen twee werkdagen bericht, zoals u hebt gekozen.
            Daarin beantwoorden we uw vragen en, als het past, krijgt u een code om te beginnen.
          </p>
          <p className="mt-3 text-sm">
            Benieuwd naar de lessen?{" "}
            <Link to="/lessen" className="font-semibold underline">
              Bekijk ze alvast
            </Link>
            .
          </p>
        </div>
      )}
    </SiteLayout>
  );
}

function ContactForm({
  answers,
  advice,
  via,
  code,
  onDone,
}: {
  answers: IntakeAnswers;
  advice: IntakeAdvice;
  via: string | undefined;
  code: string | undefined;
  onDone: () => void;
}) {
  const [c, setC] = useState<IntakeContact & { contact_role: string; notes: string }>({
    organisation: "",
    org_type: "",
    city: "",
    contact_name: "",
    contact_role: "",
    email: "",
    phone: "",
    preferred: "mail",
    notes: "",
    privacy: false,
  });
  const [ref, setRef] = useState(code ?? "");
  // How the school wants to get to know us (one or more), its province, and whether a klantenzoeker
  // may get in touch (update-90: then it can become an assignment).
  const [ways, setWays] = useState<string[]>(["email"]);
  const [province, setProvince] = useState("");
  const [shareOk, setShareOk] = useState(false);
  const toggleWay = (w: string) =>
    setWays(ways.includes(w) ? ways.filter((x) => x !== w) : [...ways, w]);
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set =
    (k: keyof typeof c) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setC({ ...c, [k]: e.target.value });

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!ways.length) {
      setError("Kies hoe u graag kennismaakt.");
      return;
    }
    const preferred = preferredFromWays(ways);
    const problem = intakeProblem({ ...c, preferred });
    if (problem) {
      setError(problem);
      return;
    }
    if (ref.trim() && !normalizeRefCode(ref)) {
      setError(
        "Een code heeft 8 tekens, bijvoorbeeld SARA-7K2P. Laat het veld leeg als u geen code hebt.",
      );
      return;
    }
    if (trap) {
      onDone();
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc("submit_school_intake", {
      _organisation: c.organisation,
      _org_type: c.org_type,
      _city: c.city,
      _contact_name: c.contact_name,
      _contact_role: c.contact_role,
      _email: c.email,
      _phone: c.phone,
      _preferred: preferred,
      _answers: answers,
      _advice: advice.id,
      _notes: c.notes,
      _via: via ?? null,
      _privacy: c.privacy,
      _ref: normalizeRefCode(ref),
      _contact_ways: ways,
      _province: province || null,
      _share_ok: shareOk,
    });
    setBusy(false);
    if (error) {
      setError(
        error.code === "PGRST202"
          ? "De intake kan nog niet worden verstuurd. Probeer het later opnieuw."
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
      noValidate
      className="mt-6 max-w-2xl space-y-4 rounded-3xl border border-border bg-card p-5 sm:p-8"
    >
      <p className="font-semibold">Fijn! Waar kunnen we u bereiken?</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          School of organisatie *
          <input
            className={field}
            value={c.organisation}
            onChange={set("organisation")}
            autoComplete="organization"
            maxLength={120}
          />
        </label>
        <label className="block text-sm font-semibold">
          Soort *
          <select className={field} value={c.org_type} onChange={set("org_type")}>
            <OrgTypeOptions />
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Plaats *
          <input
            className={field}
            value={c.city}
            onChange={set("city")}
            autoComplete="address-level2"
            maxLength={80}
          />
        </label>
        <label className="block text-sm font-semibold">
          Uw naam *
          <input
            className={field}
            value={c.contact_name}
            onChange={set("contact_name")}
            autoComplete="name"
            maxLength={80}
          />
        </label>
        <label className="block text-sm font-semibold">
          Uw functie <span className="font-normal text-muted-foreground">(mag leeg)</span>
          <input
            className={field}
            value={c.contact_role}
            onChange={set("contact_role")}
            autoComplete="organization-title"
            maxLength={80}
          />
        </label>
        <label className="block text-sm font-semibold">
          E-mailadres *
          <input
            className={field}
            type="email"
            value={c.email}
            onChange={set("email")}
            autoComplete="email"
            maxLength={200}
          />
        </label>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">
          Hoe wilt u graag kennismaken? *{" "}
          <span className="font-normal text-muted-foreground">(meer kiezen mag)</span>
        </legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {MEET_WAYS.map((w) => (
            <button
              key={w.id}
              type="button"
              aria-pressed={ways.includes(w.id)}
              onClick={() => toggleWay(w.id)}
              className={`rounded-2xl border-2 p-3 text-left text-sm font-semibold ${ways.includes(w.id) ? "border-primary bg-primary/10" : "border-input"}`}
            >
              {ways.includes(w.id) ? "✓ " : ""}
              {w.emoji} {w.label}
            </button>
          ))}
        </div>
      </fieldset>
      {needsPhone(ways) && (
        <label className="block text-sm font-semibold">
          Telefoonnummer *
          <input
            className={field}
            type="tel"
            value={c.phone}
            onChange={set("phone")}
            autoComplete="tel"
            maxLength={30}
          />
        </label>
      )}
      <label className="block text-sm font-semibold">
        Provincie <span className="font-normal text-muted-foreground">(mag leeg)</span>
        <select className={field} value={province} onChange={(e) => setProvince(e.target.value)}>
          <option value="">Kies…</option>
          {PROVINCES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>
      {!via && (
        <label className="block text-sm font-semibold">
          Code van uw contactpersoon{" "}
          <span className="font-normal text-muted-foreground">(mag leeg)</span>
          <input
            className={field}
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            placeholder="Bijv. SARA-7K2P"
            autoCapitalize="characters"
            maxLength={12}
          />
        </label>
      )}
      <label className="block text-sm font-semibold">
        Vragen of wensen? <span className="font-normal text-muted-foreground">(mag leeg)</span>
        <textarea
          className={field}
          rows={3}
          value={c.notes}
          onChange={set("notes")}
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
      {!via && !normalizeRefCode(ref) && (
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={shareOk}
            onChange={(e) => setShareOk(e.target.checked)}
            className="mt-1 size-5 shrink-0"
          />
          <span>
            Een partner van CeritaProject mag mij benaderen op de manier die ik hierboven koos. We
            geven uw naam en contactgegevens alleen door aan die ene partner.{" "}
            <span className="text-muted-foreground">(mag leeg: dan nemen wij zelf contact op)</span>
          </span>
        </label>
      )}
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={c.privacy}
          onChange={(e) => setC({ ...c, privacy: e.target.checked })}
          className="mt-1 size-5 shrink-0"
        />
        <span>
          Ik heb de{" "}
          <Link to="/privacy" className="underline">
            privacyverklaring
          </Link>{" "}
          gelezen. CeritaProject gebruikt deze gegevens alleen om contact met u op te nemen over
          deze intake. *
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
        {busy ? "Bezig…" : "Intake versturen"}
      </button>
    </form>
  );
}
