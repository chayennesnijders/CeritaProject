import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { amountLabel, parseAmount } from "@/lib/partner";
import {
  allLessonsDone,
  basisProgress,
  CERTIFICATE,
  LEVELS,
  PASS_PERCENT,
  quizFor,
  trainingStage,
  type LevelId,
  type QuizQuestion,
  type TrainingRow,
} from "@/lib/training";
import {
  EXAMPLE_ASSIGNMENT,
  PRACTICE_CONVERSATION,
  PRACTICE_IDS,
  PRACTICE_TASKS,
  practiceCommission,
  practiceLeadProblem,
  type PracticeId,
} from "@/lib/practice";

type View =
  | { id: "home" }
  | { id: "les"; level: LevelId; lesson: string }
  | { id: "toets"; level: LevelId }
  | { id: "oefen"; task?: PracticeId }
  | { id: "certificaat" };

const errText = (e: unknown) =>
  e instanceof Error ? e.message : "Er ging iets mis. Probeer het opnieuw.";

/**
 * The verkoopschool in the klantenzoeker portal: the basistraining (required, with the oefenportaal and
 * a progress bar), the salestraining for salespartners, the tests and the certificate. Each step is its
 * own screen. Tests are drawn and marked by the database (update-92); the oefenportaal saves nothing but
 * "task done".
 */
export function PartnerTraining({
  uid,
  name,
  rows,
  previewOnly,
}: {
  uid: string;
  name: string;
  rows: TrainingRow[];
  /** Admins without a partner row: look around, nothing is saved. */
  previewOnly?: boolean | undefined;
}) {
  const [view, setView] = useState<View>({ id: "home" });
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["partner-portal", uid] });
  const basis = rows.find((r) => r.level === "basis") ?? null;
  const groot = rows.find((r) => r.level === "groot") ?? null;
  const home = () => setView({ id: "home" });
  const top = () => window.scrollTo({ top: 0 });

  if (view.id === "les")
    return (
      <LessonView
        level={view.level}
        lessonId={view.lesson}
        done={(view.level === "basis" ? basis : groot)?.lessons_done.includes(view.lesson) ?? false}
        previewOnly={previewOnly}
        onBack={home}
        onDone={async () => {
          if (!previewOnly) {
            const { error } = await supabase.rpc("complete_training_lesson", {
              _level: view.level,
              _lesson: view.lesson,
            });
            if (error) {
              toast.error(error.message);
              return;
            }
            await refresh();
          }
          toast.success("Les klaar! ✅");
          home();
          top();
        }}
      />
    );
  if (view.id === "toets")
    return (
      <QuizView level={view.level} previewOnly={previewOnly} onBack={home} onFinished={refresh} />
    );
  if (view.id === "oefen")
    return (
      <PracticeView
        task={view.task}
        done={basis?.practice_done ?? []}
        onOpen={(task) => {
          setView({ id: "oefen", task });
          top();
        }}
        onBack={() => (view.task ? setView({ id: "oefen" }) : home())}
        onDone={async (task) => {
          if (!previewOnly) {
            await supabase.rpc("complete_training_practice", { _task: task });
            await refresh();
          }
          setView({ id: "oefen" });
          top();
        }}
      />
    );
  if (view.id === "certificaat")
    return <Certificate name={name} date={groot?.approved_at ?? null} onBack={home} />;

  const basisDone = !!basis?.passed_at;
  const progress = basisProgress(basis, PRACTICE_IDS);
  return (
    <section className="space-y-3">
      {!basisDone && (
        <div className="rounded-3xl bg-card p-4 shadow-soft">
          <h2 className="text-lg">🎓 Eerst de basistraining</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Volg de lessen, oefen in het oefenportaal en maak de toets. Haal je {PASS_PERCENT}%? Dan
            gaat je portaal meteen open en ben je <b>Leadpartner</b>.
          </p>
          <ProgressBar done={progress.done} total={progress.total} />
        </div>
      )}
      {basisDone && (
        <div className="rounded-3xl bg-secondary p-4 text-sm text-secondary-foreground">
          <p className="font-semibold">✅ Basistraining gehaald: je bent Leadpartner</p>
          <p className="mt-1">
            Je zoekt organisaties en meldt ze aan. Daarvoor krijg je 10% als ze klant worden.
          </p>
        </div>
      )}

      <LevelCard
        level="basis"
        row={basis}
        onLesson={(lesson) => {
          setView({ id: "les", level: "basis", lesson });
          top();
        }}
        onQuiz={() => setView({ id: "toets", level: "basis" })}
        collapsed={basisDone}
      />

      <button
        type="button"
        onClick={() => setView({ id: "oefen" })}
        className="flex w-full items-center justify-between rounded-3xl bg-card p-4 text-left shadow-soft"
      >
        <span>
          <span className="block font-semibold">🧪 Oefenportaal</span>
          <span className="block text-xs text-muted-foreground">
            Probeer alles uit met nepgegevens. Er wordt niets echt opgeslagen.
          </span>
        </span>
        <span className="shrink-0 text-sm font-semibold">
          {
            (basis?.practice_done ?? []).filter((p) => PRACTICE_IDS.includes(p as PracticeId))
              .length
          }
          /{PRACTICE_IDS.length}
        </span>
      </button>

      {basisDone && (
        <LevelCard
          level="groot"
          row={groot}
          onLesson={(lesson) => {
            setView({ id: "les", level: "groot", lesson });
            top();
          }}
          onQuiz={() => setView({ id: "toets", level: "groot" })}
          onCertificate={() => setView({ id: "certificaat" })}
        />
      )}
    </section>
  );
}

function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="mt-3">
      <div
        className="h-3 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Voortgang basistraining"
      >
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1 text-xs font-semibold text-muted-foreground">
        {done} van {total} stappen · {pct}%
      </p>
    </div>
  );
}

function LevelCard({
  level,
  row,
  onLesson,
  onQuiz,
  onCertificate,
  collapsed,
}: {
  level: LevelId;
  row: TrainingRow | null;
  onLesson: (id: string) => void;
  onQuiz: () => void;
  onCertificate?: () => void;
  collapsed?: boolean;
}) {
  const L = LEVELS[level];
  const stage = trainingStage(level, row);
  const done = row?.lessons_done ?? [];
  const [open, setOpen] = useState(!collapsed);
  return (
    <div className="rounded-3xl bg-card p-4 shadow-soft">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-start justify-between gap-2 text-left"
      >
        <span>
          <span className="block text-lg">
            {L.emoji} {L.title}
          </span>
          <span className="block text-xs text-muted-foreground">{L.short}</span>
        </span>
        <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[11px] font-semibold">
          {stage.emoji} {stage.label}
        </span>
      </button>
      {open && (
        <>
          <ul className="mt-3 space-y-2">
            {L.lessons.map((l, i) => (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => onLesson(l.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl bg-muted px-3 py-2 text-left text-sm"
                >
                  <span>
                    {l.emoji} Les {i + 1}: {l.title}
                    <span className="block text-[11px] text-muted-foreground">
                      ± {l.minutes} minuten
                    </span>
                  </span>
                  <span>{done.includes(l.id) ? "✅" : "▶️"}</span>
                </button>
              </li>
            ))}
          </ul>
          {stage.id === "wacht" ? (
            <p className="mt-3 rounded-2xl bg-secondary p-3 text-sm text-secondary-foreground">
              ⏳ Je bent geslaagd! CeritaStudio kijkt nog even mee. Daarna ben je Salespartner en
              krijg je verkoopopdrachten.
            </p>
          ) : stage.id === "gecertificeerd" ? (
            <div className="mt-3 space-y-2">
              <p className="rounded-2xl bg-secondary p-3 text-sm text-secondary-foreground">
                🏅 Je bent Salespartner! Je krijgt verkoopopdrachten en kunt verkopen afronden.
              </p>
              <Button className="w-full" variant="outline" onClick={onCertificate}>
                📜 Bekijk je certificaat
              </Button>
            </div>
          ) : stage.id === "geslaagd" ? null : (
            <Button
              className="mt-3 w-full"
              disabled={!allLessonsDone(level, done)}
              onClick={onQuiz}
            >
              {allLessonsDone(level, done)
                ? `📝 Start de toets${row?.quiz_attempts ? ` (beste: ${row.quiz_best ?? 0}%)` : ""}`
                : "📝 De toets gaat open als alle lessen klaar zijn"}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function LessonView({
  level,
  lessonId,
  done,
  previewOnly,
  onBack,
  onDone,
}: {
  level: LevelId;
  lessonId: string;
  done: boolean;
  previewOnly?: boolean | undefined;
  onBack: () => void;
  onDone: () => void;
}) {
  const lesson = LEVELS[level].lessons.find((l) => l.id === lessonId)!;
  const [busy, setBusy] = useState(false);
  return (
    <section className="space-y-3">
      <Button variant="ghost" size="sm" onClick={onBack}>
        ← Terug naar de training
      </Button>
      <div className="rounded-3xl bg-warm p-5 text-blush shadow-soft">
        <p className="text-3xl">{lesson.emoji}</p>
        <h2 className="mt-1 text-xl">{lesson.title}</h2>
        <p className="mt-1 text-sm opacity-90">{lesson.intro}</p>
      </div>
      {lesson.sections.map((s) => (
        <div key={s.title} className="rounded-3xl bg-card p-4 shadow-soft">
          <h3 className="font-semibold">{s.title}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {s.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ))}
      <Button
        className="w-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await onDone();
          setBusy(false);
        }}
      >
        {done
          ? "✅ Al gedaan, terug"
          : previewOnly
            ? "Klaar (voorbeeld, niets opgeslagen)"
            : "✅ Les klaar"}
      </Button>
    </section>
  );
}

function QuizView({
  level,
  previewOnly,
  onBack,
  onFinished,
}: {
  level: LevelId;
  previewOnly?: boolean | undefined;
  onBack: () => void;
  onFinished: () => Promise<unknown>;
}) {
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{
    score: number;
    right: number;
    passed: boolean;
    certified: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setResult(null);
    setAnswers({});
    setStep(0);
    setQuestions(null);
    if (previewOnly) {
      const ids = [...LEVELS[level].bank]
        .sort(() => Math.random() - 0.5)
        .slice(0, 10)
        .map((x) => x.id);
      return setQuestions(quizFor(level, ids, String(Date.now())));
    }
    const { data, error } = await supabase.rpc("start_training_quiz", { _level: level });
    if (error || !data?.[0]) {
      toast.error(error?.message ?? "De toets kon niet starten.");
      return onBack();
    }
    setQuestions(quizFor(level, data[0].questions, data[0].started_at));
  };
  useEffect(() => {
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  const submit = async () => {
    if (previewOnly) {
      toast.info("Voorbeeld: in het echt kijkt de database je toets na.");
      return onBack();
    }
    setBusy(true);
    const { data, error } = await supabase.rpc("submit_training_quiz", {
      _level: level,
      _answers: answers,
    });
    setBusy(false);
    if (error || !data?.[0]) {
      toast.error(errText(error));
      return;
    }
    const r = data[0];
    setResult({ score: r.score, right: r.right_answers, passed: r.passed, certified: r.certified });
    await onFinished();
    window.scrollTo({ top: 0 });
  };

  if (result)
    return (
      <section className="space-y-3 text-center">
        <div className="rounded-3xl bg-card p-6 shadow-soft">
          <p className="text-5xl">{result.passed ? "🎉" : "💪"}</p>
          <h2 className="mt-2 text-2xl">{result.score}%</h2>
          <p className="text-sm text-muted-foreground">
            {result.right} van de {questions?.length ?? 10} goed
          </p>
          <p className="mt-3 text-sm">
            {!result.passed
              ? `Bijna! Je hebt ${PASS_PERCENT}% nodig. Lees de lessen nog eens en probeer het opnieuw. Je krijgt dan andere vragen.`
              : level === "basis"
                ? "Geslaagd! Je portaal is nu open. Je bent Leadpartner. 🎓"
                : result.certified
                  ? "Geslaagd! Je bent nu Salespartner en krijgt verkoopopdrachten. 🏅"
                  : "Geslaagd! CeritaStudio kijkt nog even mee, daarna ben je Salespartner. ⏳"}
          </p>
        </div>
        {!result.passed && (
          <Button className="w-full" onClick={start}>
            🔁 Nieuwe toets
          </Button>
        )}
        <Button className="w-full" variant="outline" onClick={onBack}>
          Terug naar de training
        </Button>
      </section>
    );
  if (!questions) return <p className="text-sm text-muted-foreground">Toets laden…</p>;
  const q = questions[step]!;
  const last = step === questions.length - 1;
  return (
    <section className="space-y-3">
      <Button variant="ghost" size="sm" onClick={onBack}>
        ← Stoppen
      </Button>
      <ProgressBar done={step + 1} total={questions.length} />
      <div className="rounded-3xl bg-card p-4 shadow-soft">
        <p className="text-xs font-semibold text-muted-foreground">
          Vraag {step + 1} van {questions.length}
        </p>
        <h2 className="mt-1 text-lg">{q.q}</h2>
        <div className="mt-3 space-y-2" role="radiogroup" aria-label={q.q}>
          {q.options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={answers[q.id] === o.id}
              onClick={() => setAnswers({ ...answers, [q.id]: o.id })}
              className={`w-full rounded-2xl border-2 px-3 py-2 text-left text-sm ${answers[q.id] === o.id ? "border-primary bg-primary/10" : "border-transparent bg-muted"}`}
            >
              {o.text}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        {step > 0 && (
          <Button variant="outline" className="flex-1" onClick={() => setStep(step - 1)}>
            ← Vorige
          </Button>
        )}
        <Button
          className="flex-1"
          disabled={!answers[q.id] || busy}
          onClick={() => (last ? submit() : setStep(step + 1))}
        >
          {last ? "Inleveren ✅" : "Volgende →"}
        </Button>
      </div>
    </section>
  );
}

function PracticeBanner() {
  return (
    <p className="rounded-2xl bg-[#fff4d6] p-3 text-xs font-semibold text-[#5c4300]">
      🧪 Oefenomgeving: alles hier is nep. Er gaat niets naar echte klanten en je verdient hier
      niets.
    </p>
  );
}

function PracticeView({
  task,
  done,
  onOpen,
  onBack,
  onDone,
}: {
  task?: PracticeId | undefined;
  done: string[];
  onOpen: (t: PracticeId) => void;
  onBack: () => void;
  onDone: (t: PracticeId) => Promise<void>;
}) {
  if (!task)
    return (
      <section className="space-y-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          ← Terug naar de training
        </Button>
        <PracticeBanner />
        <h2 className="text-xl">🧪 Oefenportaal</h2>
        {PRACTICE_TASKS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onOpen(t.id)}
            className="flex w-full items-center justify-between rounded-3xl bg-card p-4 text-left shadow-soft"
          >
            <span>
              <span className="block font-semibold">
                {t.emoji} {t.title}
              </span>
              <span className="block text-xs text-muted-foreground">{t.hint}</span>
            </span>
            <span>{done.includes(t.id) ? "✅" : "▶️"}</span>
          </button>
        ))}
      </section>
    );
  const finish = () => onDone(task);
  return (
    <section className="space-y-3">
      <Button variant="ghost" size="sm" onClick={onBack}>
        ← Terug naar het oefenportaal
      </Button>
      <PracticeBanner />
      {task === "klant" && <PracticeLead onDone={finish} />}
      {task === "opdracht" && <PracticeAssignment onDone={finish} />}
      {task === "gesprek" && <PracticeConversation onDone={finish} />}
      {task === "commissie" && <PracticeCommission onDone={finish} />}
    </section>
  );
}

function PracticeLead({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({
    organisation: "Oefenschool De Regenboog",
    city: "Oefenstad",
    contact: "",
    consent: false,
  });
  const [sent, setSent] = useState(false);
  const input = "w-full rounded-2xl border bg-background px-3 py-2 text-sm";
  if (sent)
    return (
      <div className="space-y-3 rounded-3xl bg-card p-5 text-center shadow-soft">
        <p className="text-4xl">🎉</p>
        <p className="font-semibold">Goed gedaan!</p>
        <p className="text-sm text-muted-foreground">
          In het echt staat {f.organisation} nu bij Resultaat met de status ‘Nieuw’. Dit was een
          oefening, dus er is niets verstuurd.
        </p>
        <Button className="w-full" onClick={onDone}>
          ✅ Oefening klaar
        </Button>
      </div>
    );
  return (
    <form
      className="space-y-3 rounded-3xl bg-card p-4 shadow-soft"
      onSubmit={(e) => {
        e.preventDefault();
        const p = practiceLeadProblem(f);
        if (p) {
          toast.error(p);
          return;
        }
        setSent(true);
      }}
    >
      <h2 className="text-lg">🧪 Meld een nepklant aan</h2>
      <label className="block text-sm">
        School of organisatie
        <input
          className={input}
          value={f.organisation}
          onChange={(e) => setF({ ...f, organisation: e.target.value })}
        />
      </label>
      <label className="block text-sm">
        Plaats
        <input
          className={input}
          value={f.city}
          onChange={(e) => setF({ ...f, city: e.target.value })}
        />
      </label>
      <label className="block text-sm">
        Contactpersoon (verzin een naam)
        <input
          className={input}
          value={f.contact}
          onChange={(e) => setF({ ...f, contact: e.target.value })}
        />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={f.consent}
          onChange={(e) => setF({ ...f, consent: e.target.checked })}
        />
        De contactpersoon weet dat CeritaStudio contact opneemt.
      </label>
      <Button type="submit" className="w-full">
        Oefen-doorgeven
      </Button>
    </form>
  );
}

function PracticeAssignment({ onDone }: { onDone: () => void }) {
  const a = EXAMPLE_ASSIGNMENT;
  const [taken, setTaken] = useState(false);
  return (
    <div className="space-y-3">
      <article className="rounded-3xl bg-card p-4 text-sm shadow-soft">
        <p className="text-xs font-semibold text-muted-foreground">
          Voorbeeldopdracht · nog 23 uur om te reageren
        </p>
        <h2 className="mt-1 text-lg">
          🏫 {a.orgType} in {a.city}
        </h2>
        <ul className="mt-2 space-y-1">
          <li>📦 Product: CeritaStudio-lespakket</li>
          <li>💶 Verwachte verkoopwaarde: {amountLabel(a.expectedValue)}</li>
          <li>📍 {a.province}</li>
          <li>📞 Contact: {a.ways.join(", ")}</li>
          <li>💬 “{a.question}”</li>
        </ul>
        {taken ? (
          <div className="mt-3 rounded-2xl bg-secondary p-3 text-secondary-foreground">
            <p className="font-semibold">Aangenomen! (oefening)</p>
            <p className="mt-1">
              In het echt zie je nu de naam en contactgegevens. Je hebt 3 dagen om contact op te
              nemen en tikt dan op ‘Ik heb contact opgenomen’. Bij de andere salespartners verdwijnt
              de opdracht.
            </p>
          </div>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">
            Je ziet de naam en contactgegevens pas als je aanneemt. Neem je niet binnen 24 uur aan,
            dan gaat de opdracht naar iemand anders.
          </p>
        )}
      </article>
      {taken ? (
        <Button className="w-full" onClick={onDone}>
          ✅ Oefening klaar
        </Button>
      ) : (
        <Button className="w-full" onClick={() => setTaken(true)}>
          Oefen-aannemen
        </Button>
      )}
    </div>
  );
}

function PracticeConversation({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [good, setGood] = useState(0);
  const s = PRACTICE_CONVERSATION[step];
  if (!s)
    return (
      <div className="space-y-3 rounded-3xl bg-card p-5 text-center shadow-soft">
        <p className="text-4xl">💬</p>
        <p className="font-semibold">
          {good} van {PRACTICE_CONVERSATION.length} in één keer goed
        </p>
        <p className="text-sm text-muted-foreground">
          Onthoud: vragen stellen, eerlijk zijn, nooit zelf een prijs.
        </p>
        <Button className="w-full" onClick={onDone}>
          ✅ Oefening klaar
        </Button>
      </div>
    );
  const choice = picked != null ? s.options[picked]! : null;
  return (
    <div className="space-y-3">
      <ProgressBar done={step + 1} total={PRACTICE_CONVERSATION.length} />
      <div className="rounded-3xl bg-muted p-4 text-sm">
        <p className="text-xs font-semibold text-muted-foreground">🏫 De school zegt:</p>
        <p className="mt-1">“{s.school}”</p>
      </div>
      <p className="text-sm font-semibold">Wat zeg jij?</p>
      {s.options.map((o, i) => (
        <button
          key={o.text}
          type="button"
          disabled={choice?.good}
          onClick={() => {
            if (picked == null && o.good) setGood(good + 1);
            setPicked(i);
          }}
          className={`w-full rounded-2xl border-2 p-3 text-left text-sm ${picked === i ? (o.good ? "border-green-600 bg-green-50" : "border-red-500 bg-red-50") : "border-transparent bg-card shadow-soft"}`}
        >
          {o.text}
        </button>
      ))}
      {choice && (
        <p
          className={`rounded-2xl p-3 text-sm ${choice.good ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}
        >
          {choice.good ? "👍 " : "🤔 "}
          {choice.feedback}
          {!choice.good && " Probeer het andere antwoord."}
        </p>
      )}
      {choice?.good && (
        <Button
          className="w-full"
          onClick={() => {
            setStep(step + 1);
            setPicked(null);
          }}
        >
          Verder →
        </Button>
      )}
    </div>
  );
}

function PracticeCommission({ onDone }: { onDone: () => void }) {
  const [text, setText] = useState("1000");
  const amount = parseAmount(text);
  const c = amount != null ? practiceCommission(amount) : null;
  return (
    <div className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <h2 className="text-lg">🧮 Commissie-rekenmachine</h2>
      <label className="block text-sm">
        Wat betaalt de school? (zonder btw)
        <input
          inputMode="decimal"
          className="mt-1 w-full rounded-2xl border bg-background px-3 py-2 text-sm"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      {c ? (
        <ul className="space-y-2 text-sm">
          <li className="rounded-2xl bg-muted p-3">
            🤝 <b>Samen</b>: leadpartner {amountLabel(c.together.lead)} + salespartner{" "}
            {amountLabel(c.together.sales)}
          </li>
          <li className="rounded-2xl bg-muted p-3">
            ⭐ <b>Eén persoon doet allebei</b>: {amountLabel(c.alone)}
          </li>
          <li className="rounded-2xl bg-muted p-3">
            🔎 <b>Alleen een lead, nog geen verkoop</b>: nog niets
          </li>
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Vul een bedrag in, bijvoorbeeld 1000.</p>
      )}
      <p className="text-xs text-muted-foreground">
        Commissie telt pas als de school echt heeft betaald. Krijgt de school geld terug, dan gaat
        de commissie omlaag.
      </p>
      <Button className="w-full" onClick={onDone}>
        ✅ Oefening klaar
      </Button>
    </div>
  );
}

function Certificate({
  name,
  date,
  onBack,
}: {
  name: string;
  date: string | null;
  onBack: () => void;
}) {
  return (
    <section className="space-y-3">
      <Button variant="ghost" size="sm" onClick={onBack} className="print:hidden">
        ← Terug naar de training
      </Button>
      <div className="rounded-3xl border-4 border-double border-primary bg-card p-6 text-center shadow-soft">
        <p className="text-5xl">🏅</p>
        <p className="mt-2 text-xs uppercase tracking-widest text-muted-foreground">CeritaStudio</p>
        <h2 className="mt-1 text-2xl">{CERTIFICATE.title}</h2>
        <p className="mt-4 text-sm">Uitgereikt aan</p>
        <p className="font-display text-2xl">{name}</p>
        {date && (
          <p className="mt-2 text-sm text-muted-foreground">
            {new Date(date).toLocaleDateString("nl-NL", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        )}
        <p className="mt-4 text-xs text-muted-foreground">{CERTIFICATE.note}</p>
      </div>
      <Button className="w-full print:hidden" onClick={() => window.print()}>
        🖨️ Printen of opslaan als pdf
      </Button>
    </section>
  );
}
