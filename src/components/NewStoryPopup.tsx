import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useArticleImage } from "@/lib/articles";
import { showStoryPopup, STORY_SEEN_KEY } from "@/lib/story-push";

/**
 * When a young member opens the app and a new story went live in the last few days, a pop-up shows
 * it once. Row-level security already hides stories that are planned or not for their age.
 */
export function NewStoryPopup() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const { data: story } = useQuery({
    queryKey: ["newest-story"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("articles")
        .select("id, title, emoji, image_url, publish_at")
        .eq("kind", "verhaal")
        .eq("is_published", true)
        .lte("publish_at", new Date().toISOString())
        .order("publish_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });
  const { data: image } = useArticleImage(story?.image_url);

  useEffect(() => {
    if (!story || path.startsWith("/ontdekken/")) return;
    let seen: string | null = null;
    try {
      seen = localStorage.getItem(STORY_SEEN_KEY);
    } catch {
      return;
    }
    if (showStoryPopup(story.publish_at, seen, Date.now())) setOpen(true);
  }, [story, path]);

  function close(read: boolean) {
    setOpen(false);
    if (story)
      try {
        localStorage.setItem(STORY_SEEN_KEY, story.publish_at);
      } catch {
        /* then it may show once more */
      }
    if (read && story) navigate({ to: "/ontdekken/$articleId", params: { articleId: story.id } });
  }

  if (!story) return null;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close(false)}>
      <DialogContent className="max-w-sm rounded-3xl" onOpenAutoFocus={(e) => e.preventDefault()}>
        {image && (
          <img src={image} alt="" className="aspect-[3/2] w-full rounded-2xl object-cover" />
        )}
        <DialogHeader>
          <p className="text-center text-xs font-bold uppercase tracking-wider text-primary">
            📖 Nieuw verhaal
          </p>
          <DialogTitle className="text-center leading-snug">
            {story.emoji} {story.title}
          </DialogTitle>
          <DialogDescription className="text-center">
            Een jongere deelt een eigen ervaring. Lees het wanneer het voor jou goed voelt.
          </DialogDescription>
        </DialogHeader>
        <Button className="w-full rounded-full" onClick={() => close(true)}>
          Lees het verhaal
        </Button>
        <Button variant="ghost" className="w-full rounded-full" onClick={() => close(false)}>
          Later
        </Button>
      </DialogContent>
    </Dialog>
  );
}
