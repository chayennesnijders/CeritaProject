-- update-127: hoe vaak komen leden? Beheer → Start telt per soort account (jongere, coach) hoeveel
-- mensen vast komen, een paar keer per week, één keer per week, twee keer per maand of één keer per
-- maand, gemeten over de laatste 28 dagen (active_days). Alleen totalen: geen namen of ids.
-- Accounts die nog geen 28 dagen bestaan worden gemeten over de dagen dat ze er zijn; de app deelt
-- in (src/lib/frequency.ts). Beheerders tellen niet mee, en niets van voor 'Cijfers op nul zetten'.

CREATE OR REPLACE FUNCTION public.admin_visit_frequency()
RETURNS TABLE (soort text, dagen int, gemeten int, mensen int)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  since_day date;
  today date := (now() AT TIME ZONE 'Europe/Amsterdam')::date;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  since_day := greatest(
    today - 27,
    coalesce((SELECT (counted_from AT TIME ZONE 'Europe/Amsterdam')::date
              FROM public.impact_settings WHERE id), '-infinity'::date)
  );
  RETURN QUERY
  WITH people AS (
    SELECT p.id,
      CASE WHEN EXISTS (SELECT 1 FROM public.coaches c WHERE c.user_id = p.id AND c.active) THEN 'coach'
           ELSE 'jongere' END AS soort,
      greatest(since_day, (p.created_at AT TIME ZONE 'Europe/Amsterdam')::date) AS van
    FROM public.profiles p
    WHERE NOT public.has_role(p.id, 'admin')
      AND NOT coalesce(p.is_parent, false) AND NOT coalesce(p.is_teacher, false)
      AND NOT coalesce(p.is_partner, false) AND p.studio_role IS NULL
      AND (p.birthdate IS NOT NULL OR EXISTS (SELECT 1 FROM public.coaches c WHERE c.user_id = p.id AND c.active))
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
