-- Update 110: website visitors in Beheer → Website.
-- The public pages count themselves without cookies, IP addresses or accounts: only the page,
-- whether it is the first page of a visit (sessionStorage), where the visitor came from
-- (?bron=, utm_source or the other website's name) and the kind of device. Nobody can be followed.
-- Paste in Supabase → SQL Editor and click Run. Safe to run twice.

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

-- Admins: the numbers for the last _days days (Dutch time).
CREATE OR REPLACE FUNCTION public.admin_site_stats(_days integer DEFAULT 30, _site text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  since timestamptz := (date_trunc('day', now() AT TIME ZONE 'Europe/Amsterdam') - make_interval(days => greatest(1, least(_days, 365)) - 1)) AT TIME ZONE 'Europe/Amsterdam';
  today timestamptz := date_trunc('day', now() AT TIME ZONE 'Europe/Amsterdam') AT TIME ZONE 'Europe/Amsterdam';
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Alleen voor beheerders.';
  END IF;
  RETURN (
    WITH v AS (
      SELECT * FROM public.site_views WHERE at >= since AND (_site IS NULL OR site = _site)
    )
    SELECT jsonb_build_object(
      'today', (SELECT jsonb_build_object('visits', count(*) FILTER (WHERE visit), 'views', count(*)) FROM v WHERE at >= today),
      'total', (SELECT jsonb_build_object('visits', count(*) FILTER (WHERE visit), 'views', count(*)) FROM v),
      'days', coalesce((SELECT jsonb_agg(jsonb_build_object('day', d, 'visits', vi, 'views', vw) ORDER BY d) FROM (
          SELECT (at AT TIME ZONE 'Europe/Amsterdam')::date AS d, count(*) FILTER (WHERE visit) AS vi, count(*) AS vw
          FROM v GROUP BY 1) x), '[]'::jsonb),
      'pages', coalesce((SELECT jsonb_agg(jsonb_build_object('name', path, 'views', n, 'visits', e) ORDER BY n DESC) FROM (
          SELECT path, count(*) AS n, count(*) FILTER (WHERE visit) AS e FROM v GROUP BY path ORDER BY n DESC LIMIT 15) x), '[]'::jsonb),
      'sources', coalesce((SELECT jsonb_agg(jsonb_build_object('name', source, 'visits', n) ORDER BY n DESC) FROM (
          SELECT source, count(*) AS n FROM v WHERE visit GROUP BY source ORDER BY n DESC LIMIT 15) x), '[]'::jsonb),
      'devices', coalesce((SELECT jsonb_agg(jsonb_build_object('name', device, 'visits', n) ORDER BY n DESC) FROM (
          SELECT device, count(*) AS n FROM v WHERE visit GROUP BY device) x), '[]'::jsonb),
      'waitlist', (SELECT count(*) FROM public.waitlist WHERE created_at >= since)
    )
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_site_stats(integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_site_stats(integer, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
