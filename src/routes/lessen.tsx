import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Download, Lock } from "lucide-react";
import { Riti } from "@/components/Riti";
import { LegalLinks } from "@/components/LegalPage";
import { Button } from "@/components/ui/button";
import { lessonCatalog, lessonDownload } from "@/lib/lessons.functions";
import { normalizeCode } from "@/lib/lessons";
import { lessonsByLevel } from "@/lib/teacher";
import { normalizeRefCode } from "@/lib/partner";
import { OrgTypeOptions } from "@/components/OrgTypeOptions";
import { supabase } from "@/integrations/supabase/client";
import { FREE_TRIAL_COUNT } from "@/lib/sales-page";

export const Route = createFileRoute("/lessen")({
  // ?ref=<klantenzoeker code> from the sales page: stored with the trial sign-up.
  validateSearch: (s: Record<string, unknown>): { ref?: string } => {
    const ref = typeof s["ref"] === "string" ? normalizeRefCode(s["ref"]) : null;
    return ref ? { ref } : {};
  },
  head: () => ({
    meta: [
      { title: "Lessen — CeritaProject" },
      {
        name: "description",
        content:
          "Kant-en-klare mentorlessen over welzijn: dia's, handleiding en werkbladen. Je geeft ze zelf, zonder voorbereiding van uren.",
      },
      { property: "og:title", content: "Lessen — CeritaProject" },
      { property: "og:image", content: "https://app.ceritaproject.nl/icon-512.png" },
    ],
  }),
  component: LessonsPage,
});

const CODE_KEY = "cerita-schoolcode";
/** The trial sign-up id (trial_signups.id) once the visitor gave their e-mail address. */
const TRIAL_KEY = "cerita-proefles";

/** Teachers' corner: no account; a school code unlocks the lessons of the licence. */
function LessonsPage() {
  const catalog = useServerFn(lessonCatalog);
  const download = useServerFn(lessonDownload);
  const [code, setCode] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [busyFile, setBusyFile] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trialId, setTrialId] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const { ref } = Route.useSearch();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CODE_KEY);
      if (saved) setCode(saved);
      const trial = localStorage.getItem(TRIAL_KEY);
      if (trial) setTrialId(trial);
    } catch {
      // No storage: the code is simply asked again next time.
    }
  }, []);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["lessons", code],
    queryFn: () => catalog({ data: code ? { code } : {} }),
  });
  // A code that turned out not to work is forgotten again.
  useEffect(() => {
    if (data?.codeProblem) {
      try {
        localStorage.removeItem(CODE_KEY);
      } catch {
        // ignore
      }
    }
  }, [data?.codeProblem]);

  function applyCode() {
    const norm = normalizeCode(typed);
    if (!norm) {
      setCodeError("Een schoolcode heeft 8 tekens, bijvoorbeeld KX7P-2M9Q.");
      return;
    }
    setCodeError(null);
    try {
      localStorage.setItem(CODE_KEY, norm);
    } catch {
      // ignore
    }
    setCode(norm);
  }

  async function get(fileId: string, isFree = false) {
    // A free lesson without a school code: first the e-mail address (the form at the top).
    if (isFree && !data?.school && !trialId) {
      setError(
        "Vul eerst je e-mailadres in bij de proeflessen bovenaan, dan kun je meteen downloaden.",
      );
      document.getElementById("proeflessen")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    setBusyFile(fileId);
    setError(null);
    try {
      const { url } = await download({
        data: { fileId, ...(code ? { code } : {}), ...(trialId ? { trialId } : {}) },
      });
      window.location.href = url;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Downloaden lukte niet.";
      // The sign-up is gone (e.g. removed in Beheer): ask the e-mail address again.
      if (msg.includes("e-mailadres")) {
        try {
          localStorage.removeItem(TRIAL_KEY);
        } catch {
          // ignore
        }
        setTrialId(null);
      }
      setError(msg);
    } finally {
      setBusyFile(null);
    }
  }

  const unlockedAll = !!data?.school;
  const freeLessons = (data?.lessons ?? []).filter((l) => l.isFree);
  // One block per group (groep 7/8, klas 1–3, klas 4–6), with buttons to show just one group.
  const [level, setLevel] = useState("alle-groepen");
  const blocks = lessonsByLevel(data?.lessons ?? []);
  const shownBlocks = level === "alle-groepen" ? blocks : blocks.filter((b) => b.id === level);

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-5 py-8">
        <div className="flex items-center gap-3">
          <Riti size={100} expression="blij" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary">CeritaProject</p>
            <h1 className="text-3xl leading-tight sm:text-4xl">Lessen</h1>
          </div>
        </div>
        <p className="mt-4 max-w-prose text-muted-foreground">
          Kant-en-klare lessen over welzijn, met echte verhalen van jongeren. Elke les heeft dia's
          met aantekeningen, een handleiding en een werkblad.
        </p>

        {!unlockedAll && (
          <section
            id="proeflessen"
            aria-labelledby="proef-titel"
            className="mt-6 space-y-3 rounded-3xl bg-secondary p-5 text-secondary-foreground shadow-soft"
          >
            <h2 id="proef-titel" className="text-xl">
              🎁 {FREE_TRIAL_COUNT} gratis proeflessen
            </h2>
            <p className="text-sm">Eerst ervaren, dan beslissen. Zonder aankoopverplichting.</p>
            {trialId ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {freeLessons.map((l) => (
                  <LessonCard
                    key={l.id}
                    l={l}
                    busyFile={busyFile}
                    onGet={(id) => void get(id, true)}
                  />
                ))}
                {freeLessons.length === 0 && !isLoading && (
                  <p className="text-sm">De proeflessen komen er binnenkort aan.</p>
                )}
              </div>
            ) : (
              <TrialForm
                refCode={ref ?? null}
                onDone={(id) => {
                  try {
                    localStorage.setItem(TRIAL_KEY, id);
                  } catch {
                    // No storage: the form is asked again next time.
                  }
                  setTrialId(id);
                  setError(null);
                }}
              />
            )}
            {!unlockedAll && error && (
              <p className="text-sm font-semibold text-destructive">{error}</p>
            )}
          </section>
        )}

        <section className="mt-4 space-y-3 rounded-3xl bg-card p-5 shadow-soft">
          {unlockedAll ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-2xl">🏫</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{data?.school}</p>
                <p className="text-sm text-muted-foreground">
                  Alle lessen staan voor je klaar
                  {data?.validUntil
                    ? ` (tot en met ${new Date(data.validUntil).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" })})`
                    : ""}
                  .
                </p>
              </div>
              <button
                onClick={() => {
                  try {
                    localStorage.removeItem(CODE_KEY);
                  } catch {
                    // ignore
                  }
                  setCode(null);
                  setTyped("");
                }}
                className="text-xs text-muted-foreground underline"
              >
                Andere code
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyCode();
              }}
              className="space-y-2"
            >
              <label htmlFor="schoolcode" className="block text-lg font-semibold">
                🔑 Heb je al een code?
              </label>
              <div className="flex gap-2">
                <input
                  id="schoolcode"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder="Bijv. KX7P-2M9Q"
                  autoComplete="off"
                  className="h-11 min-w-0 flex-1 rounded-2xl border border-input bg-background px-3 uppercase tracking-wider"
                />
                <Button type="submit" className="h-11 rounded-full">
                  Openen
                </Button>
              </div>
              {(codeError || data?.codeProblem) && (
                <p className="text-sm text-destructive">{codeError ?? data?.codeProblem}</p>
              )}
            </form>
          )}
          <a
            href="/auth?rol=leraar"
            className="block rounded-2xl bg-primary px-4 py-3 text-center font-semibold text-primary-foreground"
          >
            🎓 Maak een account met je code
          </a>
          <p className="text-center text-xs text-muted-foreground">
            Dan staan je lessen altijd klaar, ook op het digibord. Nog geen code?{" "}
            <Link to="/intake" className="font-semibold underline">
              Doe de intake van twee minuten
            </Link>
            .
          </p>
        </section>

        {unlockedAll && error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        {data && data.lessons.length > 0 && <h2 className="mt-8 text-2xl">Alle lessen</h2>}

        {isLoading && <p className="mt-6 text-sm text-muted-foreground">Lessen laden…</p>}
        {isError && (
          <p className="mt-6 text-sm text-muted-foreground">
            De lessen laden lukte even niet. Probeer het later nog eens.
          </p>
        )}
        {data && data.lessons.length === 0 && (
          <p className="mt-6 text-sm text-muted-foreground">
            De eerste lessen komen er binnenkort aan.
          </p>
        )}
        {blocks.length > 1 && (
          <nav aria-label="Kies een groep" className="mt-6 flex flex-wrap gap-2">
            {[{ id: "alle-groepen", label: "Alle lessen" }, ...blocks].map((b) => (
              <button
                key={b.id}
                onClick={() => setLevel(b.id)}
                aria-pressed={level === b.id}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${level === b.id ? "bg-primary text-primary-foreground" : "bg-card shadow-soft"}`}
              >
                {b.label}
              </button>
            ))}
          </nav>
        )}
        {shownBlocks.map((block) => (
          <section key={block.id} className="mt-6" aria-labelledby={`groep-${block.id}`}>
            <h2 id={`groep-${block.id}`} className="text-xl">
              {block.label}
              {block.hint && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">{block.hint}</span>
              )}
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {block.lessons.map((l) => (
                <LessonCard
                  key={l.id}
                  l={l}
                  busyFile={busyFile}
                  onGet={(id) => void get(id, l.isFree)}
                />
              ))}
            </div>
          </section>
        ))}

        <section className="mt-8 rounded-3xl bg-secondary p-5 text-sm text-secondary-foreground">
          <p className="font-semibold">Zorg goed voor je klas</p>
          <p className="mt-1">
            Laat de zorgcoördinator weten wanneer je een les geeft. Vertelt een leerling iets
            zorgelijks, volg dan het protocol van je school. Hulplijnen voor jongeren:
            Kindertelefoon 0800-0432 en 113 Zelfmoordpreventie 0800-0113.
          </p>
        </section>

        <LegalLinks className="mt-8" />
      </div>
    </div>
  );
}

type CatalogLesson = Awaited<ReturnType<typeof lessonCatalog>>["lessons"][number];

/** One lesson with its files: download buttons when it is open, a lock when it needs a school code. */
function LessonCard({
  l,
  busyFile,
  onGet,
}: {
  l: CatalogLesson;
  busyFile: string | null;
  onGet: (fileId: string) => void;
}) {
  return (
    <article className="flex flex-col gap-2 rounded-3xl bg-card p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="text-2xl" aria-hidden>
          {l.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-snug">{l.title}</h3>
          <p className="text-xs text-muted-foreground">
            {[`${l.minutes} min`, l.theme].filter(Boolean).join(" · ")}
          </p>
        </div>
        {l.isFree && (
          <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
            Gratis
          </span>
        )}
      </div>
      {l.summary && <p className="text-sm text-muted-foreground">{l.summary}</p>}
      <div className="mt-auto">
        {l.unlocked ? (
          l.files.length ? (
            <details className="group rounded-2xl bg-muted">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <Download className="size-4 shrink-0" />
                <span className="flex-1">Downloaden ({l.files.length})</span>
                <span aria-hidden className="transition group-open:rotate-180">
                  ⌄
                </span>
              </summary>
              <div className="space-y-1 px-2 pb-2">
                {l.files.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => onGet(f.id)}
                    disabled={busyFile === f.id}
                    className="flex w-full items-center gap-2 rounded-xl bg-card px-3 py-2 text-left text-sm transition-colors hover:bg-secondary disabled:opacity-60"
                  >
                    <span className="flex-1">{f.label}</span>
                    {busyFile === f.id ? (
                      <span className="text-xs text-muted-foreground">bezig…</span>
                    ) : (
                      <Download className="size-4 shrink-0 opacity-60" />
                    )}
                  </button>
                ))}
              </div>
            </details>
          ) : (
            <p className="text-xs text-muted-foreground">De bestanden komen er binnenkort bij.</p>
          )
        ) : (
          <p className="flex items-center gap-2 rounded-2xl bg-muted px-3 py-2 text-sm text-muted-foreground">
            <Lock className="size-4 shrink-0" /> Met een schoolcode
          </p>
        )}
      </div>
    </article>
  );
}

/**
 * The e-mail sign-up for the free trial lessons (trial_signup, update-89). The owner sees it in
 * Beheer → Proeflessen and may get in touch about the lessons, which the visitor agrees to here.
 */
function TrialForm({ refCode, onDone }: { refCode: string | null; onDone: (id: string) => void }) {
  const [f, setF] = useState({ email: "", name: "", organisation: "", org_type: "" });
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) {
      setProblem("Vul een geldig e-mailadres in.");
      return;
    }
    if (!ok) {
      setProblem("Vink aan dat we contact met je mogen opnemen over de lessen.");
      return;
    }
    setBusy(true);
    setProblem(null);
    const { data, error } = await supabase.rpc("trial_signup", {
      _email: f.email,
      _name: f.name,
      _organisation: f.organisation,
      _org_type: f.org_type,
      _contact_ok: ok,
      _ref: refCode,
    });
    setBusy(false);
    if (error || !data) {
      setProblem(
        error?.message.includes("e-mailadres")
          ? error.message
          : "Dat lukte niet. Probeer het nog eens.",
      );
      return;
    }
    onDone(data);
  }
  const field =
    "mt-1 h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm text-foreground";
  return (
    <form onSubmit={send} noValidate className="space-y-3">
      <label className="block text-sm font-semibold">
        Je e-mailadres *
        <input
          className={field}
          type="email"
          autoComplete="email"
          maxLength={200}
          value={f.email}
          onChange={set("email")}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Naam <span className="font-normal opacity-75">(mag leeg)</span>
          <input
            className={field}
            autoComplete="name"
            maxLength={80}
            value={f.name}
            onChange={set("name")}
          />
        </label>
        <label className="block text-sm font-semibold">
          School of organisatie <span className="font-normal opacity-75">(mag leeg)</span>
          <input
            className={field}
            autoComplete="organization"
            maxLength={120}
            value={f.organisation}
            onChange={set("organisation")}
          />
        </label>
      </div>
      <label className="block text-sm font-semibold">
        Soort <span className="font-normal opacity-75">(mag leeg)</span>
        <select className={field} value={f.org_type} onChange={set("org_type")}>
          <OrgTypeOptions />
        </select>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={ok}
          onChange={(e) => setOk(e.target.checked)}
          className="mt-1 size-5 shrink-0"
        />
        <span>
          CeritaProject mag me mailen of bellen over de lessen. *{" "}
          <a href="/privacy" className="underline">
            Privacy
          </a>
        </span>
      </label>
      {problem && <p className="text-sm font-semibold text-destructive">{problem}</p>}
      <Button type="submit" disabled={busy} className="h-12 w-full rounded-full text-base">
        {busy ? "Bezig…" : `Geef me de ${FREE_TRIAL_COUNT} proeflessen`}
      </Button>
    </form>
  );
}
