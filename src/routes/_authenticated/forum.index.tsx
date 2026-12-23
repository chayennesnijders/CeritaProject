import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Heart, MessageCircle, Plus, X } from "lucide-react";
import { looseDb } from "@/lib/loose-db";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { CHILD_BANDS, bandInfo } from "@/lib/child-age";
import {
  categoryInfo,
  FORUM_BODY_MAX,
  FORUM_CATEGORIES,
  FORUM_RULES,
  FORUM_TITLE_MAX,
  FORUM_WARNING_TEXT,
  forumAuthor,
  forumWarnings,
  isForumAge,
  isForumCategory,
  topicProblem,
  type ForumCategory,
} from "@/lib/parent-forum";
import { listStamp } from "@/lib/chat-dates";

type Search = { onderwerp?: ForumCategory; nieuw?: boolean };

export const Route = createFileRoute("/_authenticated/forum/")({
  head: () => ({ meta: [{ title: "Ouderforum — CeritaProject" }] }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(isForumCategory(s["onderwerp"]) ? { onderwerp: s["onderwerp"] } : {}),
    ...(s["nieuw"] === true || s["nieuw"] === "1" || s["nieuw"] === 1 ? { nieuw: true } : {}),
  }),
  component: ForumPage,
});

export type TopicRow = {
  id: string;
  category: string;
  age: string | null;
  title: string;
  excerpt: string;
  author: string | null;
  mine: boolean;
  created_at: string;
  last_activity_at: string;
  hidden: boolean;
  replies: number;
  hearts: number;
  hearted: boolean;
};

/** The parents' forum: post something, others reply underneath. No chat, no private messages. */
function ForumPage() {
  const { data: me } = useMe();
  const uid = me?.user.id;
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/forum/" });
  const [view, setView] = useState<"alles" | "mijn">("alles");
  const [age, setAge] = useState<string>("");
  const category = search.onderwerp ?? null;

  const { data, isLoading } = useQuery({
    queryKey: ["forum-topics", uid, category, age, view],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await looseDb.rpc("forum_topics", {
        _category: category,
        _age: age || null,
        _mine: view === "mijn",
      });
      if (error) return { error: error.message as string, rows: [] as TopicRow[] };
      return { error: null, rows: (data as TopicRow[] | null) ?? [] };
    },
  });

  const notInstalled = data?.error && /forum_topics|function/i.test(data.error);
  const noAccess = data?.error && !notInstalled;

  return (
    <div className="space-y-4 pb-6">
      <header className="space-y-1 pt-2">
        <p className="text-3xl">💬</p>
        <h1 className="text-2xl">Ouderforum</h1>
        <p className="text-sm text-muted-foreground">
          Vraag het andere ouders en verzorgers. Plaats iets en lees wat anderen herkennen. Jongeren
          kunnen hier niet bij.
        </p>
      </header>

      {notInstalled ? (
        <p className="rounded-3xl bg-card p-5 text-sm shadow-soft">
          Het forum is nog niet klaar. Probeer het later nog eens.
        </p>
      ) : noAccess ? (
        <p className="rounded-3xl bg-card p-5 text-sm shadow-soft">
          Het ouderforum is voor ouders en verzorgers van 18 jaar en ouder.
        </p>
      ) : (
        <>
          {search.nieuw ? (
            <NewTopic
              initialCategory={category}
              onClose={() => navigate({ search: ({ nieuw: _n, ...s }) => s })}
            />
          ) : (
            <Button
              className="w-full rounded-full"
              onClick={() => navigate({ search: (s) => ({ ...s, nieuw: true }) })}
            >
              <Plus className="mr-1 h-4 w-4" /> Plaats een bericht
            </Button>
          )}

          <div
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
            role="tablist"
            aria-label="Onderwerpen"
          >
            <CatChip
              active={!category}
              onClick={() => navigate({ search: ({ onderwerp: _o, ...s }) => s })}
            >
              Alles
            </CatChip>
            {FORUM_CATEGORIES.map((c) => (
              <CatChip
                key={c.id}
                active={category === c.id}
                onClick={() => navigate({ search: (s) => ({ ...s, onderwerp: c.id }) })}
              >
                {c.emoji} {c.label}
              </CatChip>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <div className="flex rounded-full bg-muted p-1">
              {(["alles", "mijn"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`rounded-full px-3 py-1 font-semibold ${view === v ? "bg-card shadow-soft" : "text-muted-foreground"}`}
                >
                  {v === "alles" ? "Alle berichten" : "Mijn berichten"}
                </button>
              ))}
            </div>
            <label className="ml-auto flex items-center gap-1 text-muted-foreground">
              <span className="sr-only">Leeftijd van het kind</span>
              <select
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="rounded-full border bg-card px-3 py-1.5 text-sm"
              >
                <option value="">Alle leeftijden</option>
                {CHILD_BANDS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.emoji} {b.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Laden…</p>
          ) : data?.rows.length ? (
            <ul className="space-y-3">
              {data.rows.map((t) => (
                <li key={t.id}>
                  <TopicCard t={t} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-3xl bg-card p-5 text-center text-sm text-muted-foreground shadow-soft">
              {view === "mijn"
                ? "Je hebt nog niets geplaatst of gereageerd."
                : "Hier staat nog niets. Jij mag de eerste zijn 💗"}
            </p>
          )}

          <details className="rounded-3xl bg-card p-4 text-sm shadow-soft">
            <summary className="cursor-pointer font-semibold">Zo houden we het forum fijn</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
              {FORUM_RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </details>
        </>
      )}
    </div>
  );
}

function CatChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${active ? "bg-primary text-primary-foreground" : "bg-card shadow-soft"}`}
    >
      {children}
    </button>
  );
}

function TopicCard({ t }: { t: TopicRow }) {
  const c = categoryInfo(t.category);
  return (
    <Link
      to="/forum/$id"
      params={{ id: t.id }}
      className="block space-y-1.5 rounded-3xl bg-card p-4 shadow-soft"
    >
      <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold text-secondary-foreground">
          {c.emoji} {c.label}
        </span>
        {isForumAge(t.age) && <span>{bandInfo(t.age).label}</span>}
        {t.hidden && <span className="font-semibold text-destructive">Verborgen</span>}
      </p>
      <p className="font-semibold leading-snug">{t.title}</p>
      <p className="line-clamp-2 text-sm text-muted-foreground">{t.excerpt}</p>
      <p className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="truncate">
          {t.mine ? "Jij" : forumAuthor(t.author)} · {listStamp(t.last_activity_at)}
        </span>
        <span className="ml-auto flex items-center gap-1">
          <MessageCircle className="h-3.5 w-3.5" aria-hidden /> {t.replies}
        </span>
        <span className="flex items-center gap-1">
          <Heart
            className={`h-3.5 w-3.5 ${t.hearted ? "fill-primary text-primary" : ""}`}
            aria-hidden
          />
          {t.hearts}
        </span>
      </p>
    </Link>
  );
}

function NewTopic({
  initialCategory,
  onClose,
}: {
  initialCategory: ForumCategory | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [category, setCategory] = useState<string>(initialCategory ?? "");
  const [age, setAge] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const warnings = forumWarnings(`${title}\n${body}`);

  async function post() {
    const problem = topicProblem({ category, title, body });
    if (problem) return void toast.error(problem);
    if (warnings.length && !confirming) return void setConfirming(true);
    setBusy(true);
    const { data, error } = await looseDb.rpc("forum_post", {
      _category: category,
      _age: age || null,
      _title: title.trim(),
      _body: body.trim(),
      _anonymous: anonymous,
    });
    setBusy(false);
    if (error) return void toast.error(error.message || "Dat lukte niet. Probeer het nog eens.");
    toast.success("Je bericht staat op het forum 💗");
    await qc.invalidateQueries({ queryKey: ["forum-topics"] });
    navigate({ to: "/forum/$id", params: { id: data as string } });
  }

  return (
    <section className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
      <div className="flex items-center justify-between">
        <h2 className="text-lg">Plaats een bericht</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Sluiten"
          className="rounded-full p-1 hover:bg-muted"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <p className="rounded-2xl bg-secondary p-3 text-xs text-secondary-foreground">
        Noem geen namen, school of woonplaats van je kind. Zo blijft je kind onherkenbaar.
      </p>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Onderwerp</span>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full rounded-2xl border bg-background px-3 py-2"
        >
          <option value="">Kies een onderwerp</option>
          {FORUM_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji} {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Leeftijd van je kind (mag leeg)</span>
        <select
          value={age}
          onChange={(e) => setAge(e.target.value)}
          className="w-full rounded-2xl border bg-background px-3 py-2"
        >
          <option value="">Zeg ik liever niet</option>
          {CHILD_BANDS.map((b) => (
            <option key={b.id} value={b.id}>
              {b.emoji} {b.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Titel</span>
        <input
          value={title}
          maxLength={FORUM_TITLE_MAX}
          onChange={(e) => {
            setTitle(e.target.value);
            setConfirming(false);
          }}
          placeholder="Bijvoorbeeld: Hoe krijgen jullie je puber aan tafel?"
          className="w-full rounded-2xl border bg-background px-3 py-2"
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Je bericht</span>
        <textarea
          value={body}
          maxLength={FORUM_BODY_MAX}
          rows={5}
          onChange={(e) => {
            setBody(e.target.value);
            setConfirming(false);
          }}
          placeholder="Vertel wat er speelt of wat je wilt vragen."
          className="w-full rounded-2xl border bg-background px-3 py-2"
        />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={anonymous}
          onChange={(e) => setAnonymous(e.target.checked)}
          className="mt-1"
        />
        <span>
          <b>Anoniem plaatsen.</b> Andere ouders zien dan geen naam. Bij een melding kan het team
          zien wie het plaatste.
        </span>
      </label>
      {confirming &&
        warnings.map((w) => (
          <p key={w} className="rounded-2xl bg-destructive/10 p-3 text-sm">
            {FORUM_WARNING_TEXT[w]}
          </p>
        ))}
      <Button className="w-full rounded-full" disabled={busy} onClick={post}>
        {confirming ? "Toch plaatsen" : "Plaatsen"}
      </Button>
    </section>
  );
}
