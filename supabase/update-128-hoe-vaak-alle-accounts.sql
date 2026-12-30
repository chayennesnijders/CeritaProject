-- update-128: 'Hoe vaak komen leden?' telt alle accounts die vanaf 21 december (het nul-moment,
-- 'Cijfers op nul zetten') zijn gemaakt, van elke soort: jongeren, coaches, ouders, leraren en de
-- rest. Zo klopt het totaal met 'accounts gemaakt' in Beheer → Start. Beheerders tellen nooit mee.
-- Alleen totalen per soort en aantal dagen, nooit namen of ids. Vervangt de functie uit update-127.

CREATE OR REPLACE FUNCTION public.admin_visit_frequency()
RETURNS TABLE (soort text, dagen int, gemeten int, mensen int)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  today date := (now() AT TIME ZONE 'Europe/Amsterdam')::date;
  start_at timestamptz := coalesce(
    (SELECT counted_from FROM public.impact_settings WHERE id),
    now() - interval '28 days');
  since_day date;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  since_day := greatest(today - 27, (start_at AT TIME ZONE 'Europe/Amsterdam')::date);
  RETURN QUERY
  WITH people AS (
    SELECT p.id,
      CASE WHEN EXISTS (SELECT 1 FROM public.coaches c WHERE c.user_id = p.id AND c.active) THEN 'coach'
           WHEN coalesce(p.is_parent, false) THEN 'ouder'
           WHEN coalesce(p.is_teacher, false) THEN 'leraar'
           WHEN coalesce(p.is_partner, false) OR p.studio_role IS NOT NULL THEN 'overig'
           ELSE 'jongere' END AS soort,
      greatest(since_day, (p.created_at AT TIME ZONE 'Europe/Amsterdam')::date) AS van
    FROM public.profiles p
    WHERE p.created_at >= start_at AND NOT public.has_role(p.id, 'admin')
  )
  SELECT x.soort, x.dagen, x.gemeten, count(*)::int
  FROM (
    SELECT pe.soort,
      (SELECT count(*)::int FROM public.active_days a WHERE a.user_id = pe.id AND a.day >= pe.van) AS dagen,
      greatest(1, today - pe.van + 1)::int AS gemeten
    FROM people pe
  ) x
  GROUP BY x.soort, x.dagen, x.gemeten;
END $$;
REVOKE ALL ON FUNCTION public.admin_visit_frequency() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_visit_frequency() TO authenticated;

NOTIFY pgrst, 'reload schema';

-- Controle: zoveel accounts telt het overzicht nu (hoort gelijk te zijn aan 'accounts gemaakt').
SELECT count(*) AS accounts_vanaf_21_december
FROM public.profiles p
WHERE p.created_at >= (SELECT counted_from FROM public.impact_settings WHERE id)
  AND NOT public.has_role(p.id, 'admin');
