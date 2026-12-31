-- update-133: 'ingelogd' in 'Jouw verhaal van vandaag' is nu precies hetzelfde getal als 'ingelogd' in
-- Beheer → Start (Vanaf 21 december): iedereen die sinds 21 december de app heeft geopend, ook wie zijn
-- account eerder maakte. Beheerders tellen nooit mee. Verder gelijk aan update-132.

CREATE OR REPLACE FUNCTION public.founder_numbers()
RETURNS TABLE (
  accounts int, ingelogd int, jongeren int, ouders int, coaches int,
  vandaag int, deze_week int, nieuw_week int,
  posts_week int, reacties_week int, berichten_week int, complimenten int, spelletjes int,
  diertjes int, verhalen int, groepen int
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  today date := (now() AT TIME ZONE 'Europe/Amsterdam')::date;
  launch timestamptz := timestamp '2026-12-21 17:00' AT TIME ZONE 'Europe/Amsterdam';
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  RETURN QUERY
  WITH people AS (
    SELECT p.id, p.created_at, coalesce(p.is_parent, false) AS ouder,
      EXISTS (SELECT 1 FROM public.coaches c WHERE c.user_id = p.id AND c.active) AS coach,
      p.birthdate IS NOT NULL AS jong
    FROM public.profiles p
    WHERE NOT public.has_role(p.id, 'admin') AND p.created_at >= launch
  )
  SELECT
    (SELECT count(*) FROM people)::int,
    (SELECT count(DISTINCT d.user_id) FROM public.active_days d
       WHERE d.day >= date '2026-12-21' AND NOT public.has_role(d.user_id, 'admin'))::int,
    (SELECT count(*) FROM people WHERE jong AND NOT coach)::int,
    (SELECT count(*) FROM people WHERE ouder)::int,
    (SELECT count(*) FROM public.coaches c WHERE c.active AND NOT public.has_role(c.user_id, 'admin'))::int,
    (SELECT count(DISTINCT a.user_id) FROM public.active_days a JOIN people pe ON pe.id = a.user_id
       WHERE a.day = today)::int,
    (SELECT count(DISTINCT a.user_id) FROM public.active_days a JOIN people pe ON pe.id = a.user_id
       WHERE a.day > today - 7)::int,
    (SELECT count(*) FROM people WHERE created_at > now() - interval '7 days')::int,
    (SELECT count(*) FROM public.posts WHERE created_at > now() - interval '7 days')::int,
    (SELECT count(*) FROM public.post_comments WHERE created_at > now() - interval '7 days')::int,
    (SELECT count(*) FROM public.direct_messages WHERE created_at > now() - interval '7 days')::int,
    (SELECT count(*) FROM public.compliments)::int,
    (SELECT count(*) FROM public.chat_games)::int,
    (SELECT count(*) FROM public.pets)::int,
    ((SELECT count(*) FROM public.articles WHERE kind = 'verhaal' AND is_published)
      + (SELECT count(*) FROM public.story_submissions))::int,
    (SELECT count(*) FROM public.groups WHERE NOT is_archived)::int;
END $$;
REVOKE ALL ON FUNCTION public.founder_numbers() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.founder_numbers() TO authenticated;

NOTIFY pgrst, 'reload schema';

-- Controle: hoort gelijk te zijn aan 'ingelogd' in Beheer → Start.
SELECT count(DISTINCT d.user_id) AS ingelogd_sinds_21_december
FROM public.active_days d
WHERE d.day >= date '2026-12-21' AND NOT public.has_role(d.user_id, 'admin');
