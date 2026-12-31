-- update-135: steun geven bij een verhaal. Jongeren kiezen een steunbericht uit een vaste lijst
-- (zoals bij complimenten, dus nooit iets kwetsends). Het blijft anoniem: iedereen ziet alleen hoe
-- vaak elk bericht is gegeven, nooit van wie. Alleen voor wie de community mag gebruiken en alleen
-- bij gepubliceerde verhalen. Leden lezen alleen hun eigen rijen; de tellingen gaan via
-- story_support_counts().

CREATE TABLE IF NOT EXISTS public.story_support (
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('niet_alleen', 'herken', 'sterk', 'trots', 'knuffel', 'dankjewel')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (article_id, user_id, kind)
);
ALTER TABLE public.story_support ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.story_support FROM anon;

DROP POLICY IF EXISTS "eigen steun lezen" ON public.story_support;
CREATE POLICY "eigen steun lezen" ON public.story_support FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "steun geven" ON public.story_support;
CREATE POLICY "steun geven" ON public.story_support FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.can_use_community()
    AND EXISTS (SELECT 1 FROM public.articles a
                WHERE a.id = article_id AND a.kind = 'verhaal' AND a.is_published)
  );

DROP POLICY IF EXISTS "eigen steun weghalen" ON public.story_support;
CREATE POLICY "eigen steun weghalen" ON public.story_support FOR DELETE TO authenticated
  USING (user_id = auth.uid());

GRANT SELECT, INSERT, DELETE ON public.story_support TO authenticated;

-- Hoe vaak elk steunbericht bij een verhaal is gegeven. Nooit wie.
CREATE OR REPLACE FUNCTION public.story_support_counts(_article uuid)
RETURNS TABLE (kind text, n int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.kind, count(*)::int FROM public.story_support s
  WHERE s.article_id = _article
  GROUP BY s.kind
$$;
REVOKE ALL ON FUNCTION public.story_support_counts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.story_support_counts(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- Controle: hoort 0 te geven (de tabel is nieuw).
SELECT count(*) AS steunberichten FROM public.story_support;
