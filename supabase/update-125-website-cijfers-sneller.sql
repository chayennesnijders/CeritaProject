-- update-125: Beheer → Websitebezoekers kept showing "Even laden…". Since the launch site_views grew
-- a lot and the numbers were counted over all rows several times. Now the rows are grouped once
-- (per day, page, source, device and first page or not) and everything is counted from that small
-- set; a covering index lets Postgres read only the index. Rows older than 400 days are cleaned up.
-- Also creates the table and the counter of update-110, for when that update never ran.

CREATE TABLE IF NOT EXISTS public.site_views (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  site text NOT NULL DEFAULT 'project' CHECK (site IN ('project', 'studio')),
  path text NOT NULL CHECK (char_length(path) BETWEEN 1 AND 80),
  visit boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'direct' CHECK (char_length(source) BETWEEN 1 AND 40),
  device text NOT NULL DEFAULT 'computer' CHECK (char_length(device) BETWEEN 1 AND 24)
);
CREATE INDEX IF NOT EXISTS site_views_at ON public.site_views (at);
ALTER TABLE public.site_views ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_views FROM anon, authenticated;

-- Called by every public page; anyone may count, at most 300 per minute in total to stop floods.
CREATE OR REPLACE FUNCTION public.log_site_view(_path text, _visit boolean, _source text, _device text, _site text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.site_views WHERE at > now() - interval '1 minute') >= 300 THEN
    RETURN;
  END IF;
  INSERT INTO public.site_views (site, path, visit, source, device)
  VALUES (
    CASE WHEN _site = 'studio' THEN 'studio' ELSE 'project' END,
    left(coalesce(nullif(btrim(_path), ''), '/'), 80),
    coalesce(_visit, false),
    left(coalesce(nullif(lower(btrim(_source)), ''), 'direct'), 40),
    left(coalesce(nullif(btrim(_device), ''), 'computer'), 24)
  );
END $$;
REVOKE ALL ON FUNCTION public.log_site_view(text, boolean, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_site_view(text, boolean, text, text, text) TO anon, authenticated;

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

NOTIFY pgrst, 'reload schema';
