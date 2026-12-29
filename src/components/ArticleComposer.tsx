import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { shrinkImage } from "@/lib/shrink-image";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ARTICLE_CATEGORIES, categoryLabel, type ArticleCategory } from "@/lib/articles";
import { KINDS, kindInfo, type StoryKind } from "@/lib/discover";
import { PhotoBankPicker } from "@/components/StoryPhotoBank";
import { rememberInBank, useRefreshPhotoBank } from "@/lib/use-photo-bank";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** Beheerders schrijven hier verhalen en artikelen; die verschijnen meteen onder Ontdekken (elk in een eigen tabblad). */
export function ArticleComposer() {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [emoji, setEmoji] = useState("📖");
  const [category, setCategory] = useState<ArticleCategory>("in-je-hoofd");
  const [photo, setPhoto] = useState<File | null>(null);
  const [fromBank, setFromBank] = useState<{ path: string; src: string } | null>(null);
  const [picking, setPicking] = useState(false);
  const refreshBank = useRefreshPhotoBank();
  const [sixteen, setSixteen] = useState(false);
  const [kind, setKind] = useState<StoryKind>("verhaal");
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("alles");
  const [shown, setShown] = useState(25);

  const { data: articles } = useQuery({
    queryKey: ["admin-articles"],
    queryFn: async () =>
      (
        await supabase
          .from("articles")
          .select("id, title, emoji, category, is_published, created_at, publish_at, min_age, kind")
          .order("publish_at", { ascending: false })
      ).data ?? [],
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-articles"] });
    qc.invalidateQueries({ queryKey: ["articles"] });
  };

  async function save() {
    setBusy(true);
    let image_url: string | null = fromBank?.path ?? null;
    if (photo) {
      const small = await shrinkImage(photo, 1920);
      const ext = small.name.split(".").pop() || "jpg";
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("article-images")
        .upload(path, small, { contentType: small.type, cacheControl: "86400" });
      if (upErr) {
        toast.error("Foto uploaden mislukt: " + upErr.message);
        setBusy(false);
        return;
      }
      image_url = path;
      await rememberInBank(path, small);
      void refreshBank();
    }
    const { error } = await supabase.from("articles").insert({
      title,
      body,
      emoji: emoji || "📖",
      category,
      image_url,
      min_age: sixteen ? 16 : 12,
      kind,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(kind === "verhaal" ? "Verhaal geplaatst" : "Artikel geplaatst");
    setTitle("");
    setBody("");
    setPhoto(null);
    setFromBank(null);
    setSixteen(false);
    refresh();
  }

  async function toggle(id: string, isPublished: boolean) {
    const { error } = await supabase
      .from("articles")
      .update({ is_published: !isPublished })
      .eq("id", id);
    if (error) toast.error(error.message);
    refresh();
  }

  async function setAge(id: string, minAge: 12 | 16) {
    const { error } = await supabase.from("articles").update({ min_age: minAge }).eq("id", id);
    if (error) toast.error(error.message);
    refresh();
  }

  async function setArticleKind(id: string, next: StoryKind) {
    const { error } = await supabase.from("articles").update({ kind: next }).eq("id", id);
    if (error) toast.error(error.message);
    refresh();
  }

  async function confirmRemove() {
    if (!deleting) return;
    const { data, error } = await supabase
      .from("articles")
      .delete()
      .eq("id", deleting.id)
      .select("id");
    if (error || !data?.length) toast.error(error?.message ?? "Verwijderen lukte niet.");
    else toast.success("Verwijderd.");
    setDeleting(null);
    refresh();
  }

  const now = Date.now();
  const q = search.trim().toLowerCase();
  const filterTest = FILTERS.find((f) => f.id === filter)!.test;
  const list = (articles ?? []).filter(
    (a) => filterTest(a, now) && (!q || a.title.toLowerCase().includes(q)),
  );

  return (
    <section className="space-y-3 rounded-3xl bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg">
          Verhalen &amp; artikelen{" "}
          <span className="text-sm font-normal text-muted-foreground">
            ({articles?.length ?? 0})
          </span>
        </h2>
        <button
          type="button"
          onClick={() => setWriting(!writing)}
          className="shrink-0 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold"
        >
          {writing ? "Sluiten" : "✍️ Zelf schrijven"}
        </button>
      </div>
      {writing && (
        <div className="space-y-3 rounded-2xl border p-3">
          <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
            {KINDS.map((x) => (
              <button
                key={x.kind}
                onClick={() => setKind(x.kind)}
                className={`rounded-full py-1.5 text-sm font-semibold ${kind === x.kind ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                {x.emoji} {x.kind === "verhaal" ? "Verhaal" : "Artikel"}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {kind === "verhaal"
              ? "Een verhaal is een echte ervaring van een jongere."
              : "Een artikel geeft uitleg of tips, bijvoorbeeld over angst of slapen."}
          </p>
          <div className="flex gap-2">
            <Input
              placeholder="📖"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              maxLength={4}
              className="w-16 rounded-2xl text-center"
            />
            <Input
              placeholder="Titel"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-2xl"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {ARTICLE_CATEGORIES.map((c) => (
              <Button
                key={c}
                variant={category === c ? "default" : "outline"}
                size="sm"
                className="rounded-full"
                onClick={() => setCategory(c)}
              >
                {categoryLabel(c)}
              </Button>
            ))}
          </div>
          <Textarea
            placeholder={`${kind === "verhaal" ? "Het verhaal" : "Het artikel"}. Laat een regel over tussen de alinea's.`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            className="rounded-2xl"
          />
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-dashed border-muted-foreground/40 px-4 py-2.5 text-sm text-muted-foreground">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                setPhoto(e.target.files?.[0] ?? null);
                setFromBank(null);
              }}
            />
            {photo ? `📷 ${photo.name}` : "📷 Nieuwe foto (optioneel)"}
          </label>
          <button
            type="button"
            onClick={() => setPicking(!picking)}
            className="w-full rounded-full border border-dashed border-muted-foreground/40 px-4 py-2.5 text-sm text-muted-foreground"
          >
            📚{" "}
            {picking
              ? "Fotobank sluiten"
              : fromBank
                ? "Andere foto uit de fotobank"
                : "Of kies uit de fotobank"}
          </button>
          {fromBank && !picking && (
            <div className="relative">
              <img
                src={fromBank.src}
                alt=""
                className="aspect-[3/2] w-full rounded-2xl object-cover"
              />
              <button
                type="button"
                onClick={() => setFromBank(null)}
                aria-label="Foto niet gebruiken"
                className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-black/60 text-white"
              >
                ✕
              </button>
            </div>
          )}
          {picking && (
            <PhotoBankPicker
              chosen={fromBank?.path ?? null}
              onPick={(path, src) => {
                setFromBank({ path, src });
                setPhoto(null);
                setPicking(false);
              }}
            />
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={sixteen}
              onChange={(e) => setSixteen(e.target.checked)}
              className="size-4 accent-primary"
            />
            Alleen voor 16+ (gaat over heel zware dingen)
          </label>
          <Button disabled={!title || !body || busy} onClick={save} className="w-full rounded-full">
            {busy ? "Bezig…" : "Plaatsen"}
          </Button>
        </div>
      )}

      <Input
        type="search"
        placeholder="🔎 Zoek op titel"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setShown(25);
        }}
        className="rounded-full"
      />
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setFilter(f.id);
              setShown(25);
            }}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${filter === f.id ? "bg-primary text-primary-foreground" : "bg-muted"}`}
          >
            {f.label} {(articles ?? []).filter((a) => f.test(a, now)).length}
          </button>
        ))}
      </div>
      <ul className="space-y-2">
        {list.slice(0, shown).map((a) => {
          const st = statusOf(a, now);
          return (
            <li key={a.id} className="space-y-2 rounded-2xl bg-muted/50 p-3">
              <Link
                to="/ontdekken/$articleId"
                params={{ articleId: a.id }}
                className="flex items-start gap-2 font-semibold leading-snug"
              >
                <span className="text-lg leading-none">{a.emoji}</span>
                <span className="line-clamp-2">{a.title}</span>
              </Link>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold ${st.id === "live" ? "bg-emerald-500/15 text-emerald-600" : st.id === "gepland" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}
                >
                  {st.label}
                </span>
                <span>{categoryLabel(a.category as ArticleCategory)}</span>
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  className="rounded-full bg-card px-2.5 py-1 text-xs font-semibold"
                  onClick={() =>
                    setArticleKind(
                      a.id,
                      kindInfo(a.kind).kind === "verhaal" ? "artikel" : "verhaal",
                    )
                  }
                  title="Tik om te wisselen tussen verhaal en artikel"
                >
                  {kindInfo(a.kind).emoji}{" "}
                  {kindInfo(a.kind).kind === "verhaal" ? "Verhaal" : "Artikel"}
                </button>
                <button
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${a.min_age >= 16 ? "bg-primary text-primary-foreground" : "bg-card"}`}
                  onClick={() => setAge(a.id, a.min_age >= 16 ? 12 : 16)}
                  title="Tik om te wisselen tussen iedereen (13+) en 16+"
                >
                  {a.min_age >= 16 ? "16+" : "13+"}
                </button>
                <button
                  className="rounded-full bg-card px-2.5 py-1 text-xs font-semibold text-primary"
                  onClick={() => toggle(a.id, a.is_published)}
                >
                  {a.is_published ? "Verbergen" : "Tonen"}
                </button>
                <button
                  className="ml-auto rounded-full px-2.5 py-1 text-xs font-semibold text-destructive"
                  onClick={() => setDeleting({ id: a.id, title: a.title })}
                >
                  Verwijderen
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {list.length === 0 && (
        <p className="text-center text-sm text-muted-foreground">Niets gevonden.</p>
      )}
      {list.length > shown && (
        <Button
          variant="outline"
          className="w-full rounded-full"
          onClick={() => setShown(shown + 25)}
        >
          Meer tonen ({list.length - shown})
        </Button>
      )}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Verwijderen?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleting?.title}" verdwijnt voor altijd uit de app.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Nee, laat staan</AlertDialogCancel>
            <Button
              className="rounded-full bg-destructive text-white hover:bg-destructive/90"
              onClick={confirmRemove}
            >
              Ja, verwijder
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

type Row = { is_published: boolean; publish_at: string; min_age: number; kind: string };
type Filter = "alles" | "live" | "gepland" | "verborgen" | "verhalen" | "artikelen" | "16";

function statusOf(a: Row, now: number) {
  if (!a.is_published) return { id: "verborgen", label: "⏸ Verborgen" } as const;
  const at = new Date(a.publish_at);
  if (at.getTime() > now)
    return {
      id: "gepland",
      label: `📅 Gepland ${at.toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Amsterdam" })}`,
    } as const;
  return {
    id: "live",
    label: `🟢 Live sinds ${at.toLocaleDateString("nl-NL", { day: "numeric", month: "short", timeZone: "Europe/Amsterdam" })}`,
  } as const;
}

const FILTERS: { id: Filter; label: string; test: (a: Row, now: number) => boolean }[] = [
  { id: "alles", label: "Alles", test: () => true },
  { id: "live", label: "🟢 Live", test: (a, n) => statusOf(a, n).id === "live" },
  { id: "gepland", label: "📅 Gepland", test: (a, n) => statusOf(a, n).id === "gepland" },
  { id: "verborgen", label: "⏸ Verborgen", test: (a, n) => statusOf(a, n).id === "verborgen" },
  { id: "verhalen", label: "📖 Verhalen", test: (a) => kindInfo(a.kind).kind === "verhaal" },
  { id: "artikelen", label: "📰 Artikelen", test: (a) => kindInfo(a.kind).kind === "artikel" },
  { id: "16", label: "16+", test: (a) => a.min_age >= 16 },
];
