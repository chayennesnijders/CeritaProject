-- Update 100: het dashboard telt alles vanaf 21 december 2026.
-- Het nul-moment ('Cijfers op nul zetten') wordt 21 december 00:00 (Nederlandse tijd). Daarna telt Beheer
-- (Start, Gebruik, Impact, Nieuws-tegels) alleen accounts die vanaf die dag zijn gemaakt of de app hebben
-- geopend. Oudere accounts blijven gewoon bestaan en kunnen inloggen; ze staan alleen niet in de cijfers
-- tot ze de app weer openen. Er wordt niets verwijderd.
-- Plak dit in Supabase → SQL Editor en klik Run. Eerst update-99.

UPDATE public.impact_settings
SET counted_from = timestamp '2026-12-21 00:00' AT TIME ZONE 'Europe/Amsterdam', updated_at = now()
WHERE id;

CREATE OR REPLACE FUNCTION public.impact_stats() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  result jsonb;
  f timestamptz := coalesce((SELECT counted_from FROM public.impact_settings WHERE id), '-infinity'::timestamptz);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  WITH members AS (
    SELECT p.* FROM public.profiles p WHERE NOT public.has_role(p.id, 'admin') AND (
      p.created_at >= f
      OR EXISTS (SELECT 1 FROM public.active_days d WHERE d.user_id = p.id AND d.day >= (f AT TIME ZONE 'Europe/Amsterdam')::date)
    )
  ),
  active AS (
    SELECT author_id AS u, created_at FROM public.posts
    UNION ALL SELECT author_id, created_at FROM public.post_comments
    UNION ALL SELECT sender_id, created_at FROM public.direct_messages
    UNION ALL SELECT user_id, created_at FROM public.diary_entries
    UNION ALL SELECT user_id, read_at FROM public.article_reads
    UNION ALL SELECT user_id, care_date::timestamptz FROM public.pet_care
    -- Opening the app counts as active too (only the date; end of that day, never later than now).
    UNION ALL SELECT user_id, least(now(), ((day + 1)::timestamp AT TIME ZONE 'Europe/Amsterdam') - interval '1 second') FROM public.active_days
  ),
  activity AS (
    SELECT a.u, a.created_at FROM active a
    WHERE a.created_at >= f AND NOT public.has_role(a.u, 'admin')
  ),
  s AS (SELECT CASE WHEN n < 5 THEN -1 ELSE n END AS v, k FROM (
    SELECT 'leden' AS k, count(*)::int AS n FROM members
    UNION ALL SELECT 'nieuw_30d', count(*)::int FROM members WHERE created_at > now() - interval '30 days' AND created_at >= f
    UNION ALL SELECT 'actief_7d', count(DISTINCT u)::int FROM activity WHERE created_at > now() - interval '7 days'
    UNION ALL SELECT 'actief_30d', count(DISTINCT u)::int FROM activity WHERE created_at > now() - interval '30 days'
    UNION ALL SELECT 'band_12_15', count(*)::int FROM members WHERE age_group = 'junior'
    UNION ALL SELECT 'band_16_25', count(*)::int FROM members WHERE age_group = 'senior'
    UNION ALL SELECT 'band_26_27', count(*)::int FROM members WHERE age_group = 'adult'
    UNION ALL SELECT 'gelezen_30d', count(*)::int FROM public.article_reads WHERE read_at > now() - interval '30 days' AND read_at >= f
    UNION ALL SELECT 'gelezen_totaal', count(*)::int FROM public.article_reads WHERE read_at >= f
    UNION ALL SELECT 'reacties_steun', count(*)::int FROM public.article_reactions WHERE created_at >= f
    UNION ALL SELECT 'dagboek_30d', count(*)::int FROM public.diary_entries WHERE created_at > now() - interval '30 days' AND created_at >= f
    UNION ALL SELECT 'groepsberichten_30d', count(*)::int FROM public.posts WHERE created_at > now() - interval '30 days' AND created_at >= f
    UNION ALL SELECT 'verhalen_ingestuurd', count(*)::int FROM public.story_submissions WHERE created_at >= f
    UNION ALL SELECT 'berichten_beheer', count(*)::int FROM public.admin_messages WHERE created_at >= f
    UNION ALL SELECT 'zorgsignalen_30d', count(*)::int FROM public.safety_alerts WHERE created_at > now() - interval '30 days' AND created_at >= f
  ) x)
  SELECT jsonb_build_object(
    'cijfers', (SELECT jsonb_object_agg(k, v) FROM s),
    'onderwerpen', coalesce((
      SELECT jsonb_agg(jsonb_build_object('category', category, 'n', CASE WHEN n < 5 THEN -1 ELSE n END) ORDER BY n DESC)
      FROM (SELECT a.category, count(*)::int AS n FROM public.article_reads r JOIN public.articles a ON a.id = r.article_id
            WHERE r.read_at > now() - interval '90 days' AND r.read_at >= f GROUP BY a.category) t), '[]'::jsonb),
    'gemaakt_op', now(),
    'geteld_vanaf', CASE WHEN f = '-infinity'::timestamptz THEN NULL ELSE f END
  ) INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.impact_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.impact_stats() TO authenticated;

NOTIFY pgrst, 'reload schema';
