-- update-125: Beheer → Websitebezoekers kept showing "Even laden…". Since the launch site_views grew
-- a lot and the numbers were counted over all rows several times. Now the rows are grouped once
-- (per day, page, source, device and first page or not) and everything is counted from that small
-- set; a covering index lets Postgres read only the index. Rows older than 400 days are cleaned up.

CREATE INDEX IF NOT EXISTS site_views_at_cover
  ON public.site_views (at) INCLUDE (site, path, visit, source, device);

DELETE FROM public.site_views WHERE at < now() - interval '400 days';

CREATE OR REPLACE FUNCTION public.admin_site_stats(_days integer DEFAULT 30, _site text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  since timestamptz := (date_trunc('day', now() AT TIME ZONE 'Europe/Amsterdam') - make_interval(days => greatest(1, least(_days, 365)) - 1)) AT TIME ZONE 'Europe/Amsterdam';
  today date := (now() AT TIME ZONE 'Europe/Amsterdam')::date;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Alleen voor beheerders.';
  END IF;
  RETURN (
    WITH g AS MATERIALIZED (
      SELECT (at AT TIME ZONE 'Europe/Amsterdam')::date AS d, path, source, device, visit, count(*)::bigint AS n
      FROM public.site_views
      WHERE at >= since AND (_site IS NULL OR site = _site)
      GROUP BY 1, 2, 3, 4, 5
    )
    SELECT jsonb_build_object(
      'today', (SELECT jsonb_build_object('visits', coalesce(sum(n) FILTER (WHERE visit), 0), 'views', coalesce(sum(n), 0)) FROM g WHERE d = today),
      'total', (SELECT jsonb_build_object('visits', coalesce(sum(n) FILTER (WHERE visit), 0), 'views', coalesce(sum(n), 0)) FROM g),
      'days', coalesce((SELECT jsonb_agg(jsonb_build_object('day', d, 'visits', vi, 'views', vw) ORDER BY d) FROM (
          SELECT d, coalesce(sum(n) FILTER (WHERE visit), 0) AS vi, sum(n) AS vw FROM g GROUP BY d) x), '[]'::jsonb),
      'pages', coalesce((SELECT jsonb_agg(jsonb_build_object('name', path, 'views', vw, 'visits', vi) ORDER BY vw DESC) FROM (
          SELECT path, sum(n) AS vw, coalesce(sum(n) FILTER (WHERE visit), 0) AS vi FROM g GROUP BY path ORDER BY 2 DESC LIMIT 15) x), '[]'::jsonb),
      'sources', coalesce((SELECT jsonb_agg(jsonb_build_object('name', source, 'visits', vi) ORDER BY vi DESC) FROM (
          SELECT source, sum(n) AS vi FROM g WHERE visit GROUP BY source ORDER BY 2 DESC LIMIT 15) x), '[]'::jsonb),
      'devices', coalesce((SELECT jsonb_agg(jsonb_build_object('name', device, 'visits', vi) ORDER BY vi DESC) FROM (
          SELECT device, sum(n) AS vi FROM g WHERE visit GROUP BY device) x), '[]'::jsonb),
      'waitlist', (SELECT count(*) FROM public.waitlist WHERE created_at >= since)
    )
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_site_stats(integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_site_stats(integer, text) TO authenticated;

-- How big the table is (shown after Run, so you can see why it was slow).
SELECT count(*) AS bezoeken_bewaard, min(at)::date AS sinds FROM public.site_views;
