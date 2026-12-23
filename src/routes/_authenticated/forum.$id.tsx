import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Bell, BellOff, Flag, Heart, Trash2 } from "lucide-react";
import { looseDb } from "@/lib/loose-db";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { bandInfo } from "@/lib/child-age";
import {
  categoryInfo,
  FORUM_REPLY_MAX,
  FORUM_WARNING_TEXT,
  forumAuthor,
  forumWarnings,
  isForumAge,
  replyProblem,
} from "@/lib/parent-forum";
import { listStamp } from "@/lib/chat-dates";
import { notifyForumReply } from "@/lib/push.functions";

export const Route = createFileRoute("/_authenticated/forum/$id")({
  head: () => ({ meta: [{ title: "Ouderforum — CeritaProject" }] }),
  component: TopicPage,
});

type Reply = {
  id: string;
  body: string;
  author: string | null;
  mine: boolean;
  is_starter: boolean;
  created_at: string;
  hidden: boolean;
};
type Topic = {
  id: string;
  category: string;
  age: string | null;
  title: string;
  body: string;
  author: string | null;
  anonymous: boolean;
  mine: boolean;
  notify: boolean | null;
  created_at: string;
  hidden: boolean;
  hearts: number;
  hearted: boolean;
  replies: Reply[];
};

function TopicPage() {
  const { id } = Route.useParams();
  const { data: me } = useMe();
  const uid = me?.user.id;
  const isAdmin = !!me?.isAdmin;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const key = ["forum-topic", uid, id];

  const { data: topic, isLoading } = useQuery({
    queryKey: key,
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await looseDb.rpc("forum_topic", { _id: id });
      if (error) throw new Error(error.message);
      return (data as Topic | null) ?? null;
    },
  });
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: key }),
      qc.invalidateQueries({ queryKey: ["forum-topics"] }),
    ]);

  async function heart() {
    const { error } = await looseDb.rpc("forum_heart", { _topic: id });
    if (error) return void toast.error("Dat lukte niet.");
    await refresh();
  }
  async function setNotify(on: boolean) {
    const { error } = await looseDb.rpc("forum_set_notify", { _topic: id, _on: on });
    if (error) return void toast.error("Dat lukte niet.");
    toast.success(
      on ? "Je krijgt een melding bij nieuwe reacties." : "Meldingen voor dit bericht staan uit.",
    );
    await refresh();
  }
  async function remove(kind: "topic" | "reply", rid: string) {
    const { data, error } = await looseDb.rpc("forum_delete", { _kind: kind, _id: rid });
    if (error || !data) return void toast.error("Dat lukte niet.");
    toast.success(kind === "topic" ? "Je bericht is verwijderd." : "Reactie verwijderd.");
    if (kind === "topic") {
      await qc.invalidateQueries({ queryKey: ["forum-topics"] });
      navigate({ to: "/forum" });
    } else await refresh();
  }
  async function hide(kind: "topic" | "reply", rid: string, hidden: boolean) {
    const { error } = await looseDb.rpc("admin_forum_hide", {
      _kind: kind,
      _id: rid,
      _hidden: hidden,
    });
    if (error) return void toast.error("Dat lukte niet.");
    await refresh();
  }

  if (!uid || isLoading) return <p className="pt-6 text-sm text-muted-foreground">Laden…</p>;
  if (!topic)
    return (
      <div className="space-y-3 pt-4">
        <BackLink />
        <p className="rounded-3xl bg-card p-5 text-sm shadow-soft">
          Dit bericht bestaat niet meer.
        </p>
      </div>
    );

  const c = categoryInfo(topic.category);
  return (
    <div className="space-y-4 pb-6">
      <BackLink />
      <article className="space-y-3 rounded-3xl bg-card p-4 shadow-soft">
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold text-secondary-foreground">
            {c.emoji} {c.label}
          </span>
          {isForumAge(topic.age) && <span>{bandInfo(topic.age).label}</span>}
        </p>
        <h1 className="text-xl leading-snug">{topic.title}</h1>
        <p className="text-xs text-muted-foreground">
          {topic.mine
            ? `Jij${topic.anonymous ? " (anoniem geplaatst)" : ""}`
            : forumAuthor(topic.author)}{" "}
          · {listStamp(topic.created_at)}
        </p>
        {topic.hidden && (
          <p className="rounded-2xl bg-destructive/10 p-3 text-sm">
            Dit bericht is verborgen door het team. Andere ouders zien het niet.
          </p>
        )}
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{topic.body}</p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={heart}
            aria-pressed={topic.hearted}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${topic.hearted ? "bg-primary text-primary-foreground" : "bg-muted"}`}
          >
            <Heart className={`h-4 w-4 ${topic.hearted ? "fill-current" : ""}`} aria-hidden />{" "}
            Herkenbaar
            {topic.hearts > 0 && <span>· {topic.hearts}</span>}
          </button>
          {topic.mine && topic.notify !== null && (
            <button
              type="button"
              onClick={() => setNotify(!topic.notify)}
              className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-sm"
            >
              {topic.notify ? (
                <Bell className="h-4 w-4" aria-hidden />
              ) : (
                <BellOff className="h-4 w-4" aria-hidden />
              )}
              {topic.notify ? "Meldingen aan" : "Meldingen uit"}
            </button>
          )}
          <div className="ml-auto flex items-center gap-1">
            {!topic.mine && <ReportButton topicId={topic.id} />}
            {isAdmin && (
              <button
                type="button"
                onClick={() => hide("topic", topic.id, !topic.hidden)}
                className="rounded-full bg-muted px-3 py-1.5 text-xs font-semibold"
              >
                {topic.hidden ? "Weer tonen" : "Verbergen"}
              </button>
            )}
            {(topic.mine || isAdmin) && (
              <ConfirmDelete
                label="Bericht verwijderen?"
                onConfirm={() => remove("topic", topic.id)}
              />
            )}
          </div>
        </div>
      </article>

      <section className="space-y-2" aria-label="Reacties">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
          {topic.replies.length === 0
            ? "Nog geen reacties"
            : `${topic.replies.length} ${topic.replies.length === 1 ? "reactie" : "reacties"}`}
        </h2>
        {topic.replies.map((r) => (
          <div
            key={r.id}
            className={`space-y-1.5 rounded-3xl p-3.5 shadow-soft ${r.mine ? "bg-secondary/60" : "bg-card"}`}
          >
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">
                {r.mine ? "Jij" : forumAuthor(r.author)}
              </span>
              {r.is_starter && !r.mine && (
                <span className="rounded-full bg-muted px-1.5">plaatser</span>
              )}
              <span>· {listStamp(r.created_at)}</span>
              {r.hidden && <span className="font-semibold text-destructive">· verborgen</span>}
            </p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{r.body}</p>
            <div className="flex justify-end gap-1">
              {!r.mine && <ReportButton replyId={r.id} />}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => hide("reply", r.id, !r.hidden)}
                  className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold"
                >
                  {r.hidden ? "Weer tonen" : "Verbergen"}
                </button>
              )}
              {(r.mine || isAdmin) && (
                <ConfirmDelete
                  label="Reactie verwijderen?"
                  onConfirm={() => remove("reply", r.id)}
                />
              )}
            </div>
          </div>
        ))}
      </section>

      {!topic.hidden && <ReplyForm topicId={topic.id} onDone={refresh} />}
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/forum"
      className="inline-flex items-center gap-1 pt-2 text-sm font-semibold text-muted-foreground"
    >
      <ArrowLeft className="h-4 w-4" /> Ouderforum
    </Link>
  );
}

/** In-app confirmation (native confirms can be blocked in embedded previews). */
function ConfirmDelete({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        aria-label="Verwijderen"
        className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    );
  return (
    <span className="flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-1 text-xs">
      {label}
      <button
        type="button"
        onClick={onConfirm}
        className="rounded-full bg-destructive px-2 py-0.5 font-semibold text-destructive-foreground"
      >
        Ja
      </button>
      <button
        type="button"
        onClick={() => setAsking(false)}
        className="rounded-full bg-card px-2 py-0.5 font-semibold"
      >
        Nee
      </button>
    </span>
  );
}

function ReportButton({ topicId, replyId }: { topicId?: string; replyId?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);
  async function send() {
    const { error } = await looseDb.rpc("forum_report", {
      _topic: topicId ?? null,
      _reply: replyId ?? null,
      _reason: reason.trim(),
    });
    if (error) return void toast.error("Melden lukte niet. Probeer het nog eens.");
    setSent(true);
    setOpen(false);
    toast.success("Bedankt. Het team kijkt ernaar.");
  }
  if (sent) return <span className="px-2 py-1 text-xs text-muted-foreground">Gemeld</span>;
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Melden"
        className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
      >
        <Flag className="h-4 w-4" />
      </button>
    );
  return (
    <span className="flex w-full flex-wrap items-center gap-1.5 rounded-2xl bg-muted p-2 text-xs">
      <input
        value={reason}
        maxLength={300}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Wat is er mis? (mag leeg)"
        className="min-w-0 flex-1 rounded-full border bg-card px-3 py-1"
      />
      <button
        type="button"
        onClick={send}
        className="rounded-full bg-primary px-3 py-1 font-semibold text-primary-foreground"
      >
        Melden
      </button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="rounded-full bg-card px-3 py-1 font-semibold"
      >
        Annuleren
      </button>
    </span>
  );
}

function ReplyForm({ topicId, onDone }: { topicId: string; onDone: () => Promise<unknown> }) {
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const warnings = forumWarnings(body);

  async function send() {
    const problem = replyProblem(body);
    if (problem) return void toast.error(problem);
    if (warnings.length && !confirming) return void setConfirming(true);
    setBusy(true);
    const { data, error } = await looseDb.rpc("forum_reply", {
      _topic: topicId,
      _body: body.trim(),
      _anonymous: anonymous,
    });
    setBusy(false);
    if (error) return void toast.error(error.message || "Dat lukte niet. Probeer het nog eens.");
    setBody("");
    setConfirming(false);
    await onDone();
    void notifyForumReply({ data: { replyId: data as string } }).catch(() => {});
  }

  return (
    <section className="space-y-2 rounded-3xl bg-card p-4 shadow-soft">
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Reageer</span>
        <textarea
          value={body}
          rows={3}
          maxLength={FORUM_REPLY_MAX}
          onChange={(e) => {
            setBody(e.target.value);
            setConfirming(false);
          }}
          placeholder="Wat herken je, of wat heeft jou geholpen?"
          className="w-full rounded-2xl border bg-background px-3 py-2"
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={anonymous}
          onChange={(e) => setAnonymous(e.target.checked)}
        />
        Anoniem reageren
      </label>
      {confirming &&
        warnings.map((w) => (
          <p key={w} className="rounded-2xl bg-destructive/10 p-3 text-sm">
            {FORUM_WARNING_TEXT[w]}
          </p>
        ))}
      <Button className="w-full rounded-full" disabled={busy} onClick={send}>
        {confirming ? "Toch plaatsen" : "Plaatsen"}
      </Button>
    </section>
  );
}
