-- update-132: 'Jouw verhaal van vandaag' telt verhalen als één getal: alle verhalen die in de app staan
-- plus alle verhalen die leden hebben ingestuurd. Verder gelijk aan update-131 (accounts vanaf de
-- lancering op 21 december 2026 om 17:00). Alleen totalen, nooit namen of ids.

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
    (SELECT count(*) FROM people pe WHERE
       EXISTS (SELECT 1 FROM auth.users u WHERE u.id = pe.id AND u.last_sign_in_at IS NOT NULL)
       OR EXISTS (SELECT 1 FROM public.active_days a WHERE a.user_id = pe.id))::int,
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

-- Controle: zoveel verhalen telt de kaart nu.
SELECT
  (SELECT count(*) FROM public.articles WHERE kind = 'verhaal' AND is_published) AS in_de_app,
  (SELECT count(*) FROM public.story_submissions) AS ingestuurd,
  (SELECT count(*) FROM public.articles WHERE kind = 'verhaal' AND is_published)
    + (SELECT count(*) FROM public.story_submissions) AS samen;
