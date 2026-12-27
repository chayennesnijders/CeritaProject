-- Update 114: Ceritadorp in Beheer: every account is a little figure in a village, and the figures
-- of people who have the app open right now come outside to the square.
-- Privacy: no location at all. While the app is open it says "I'm here" about once a minute with a
-- random number per app session; only that number, the kind of account (jongere, ouder, coach, ...)
-- and the time are kept, never who it is. Admins never count. Admins read only totals per kind.
-- (If you ran the earlier globe version of update-114, this removes its tables.)
-- Paste in Supabase → SQL Editor and click Run. Safe to run twice.

DROP FUNCTION IF EXISTS public.geo_record(uuid, uuid, text, text, numeric, numeric);
DROP FUNCTION IF EXISTS public.geo_record_waitlist(text, text, text, numeric, numeric);
DROP FUNCTION IF EXISTS public.admin_geo_map(integer);
DROP TABLE IF EXISTS public.geo_presence, public.geo_signups, public.geo_counted;
ALTER TABLE public.waitlist DROP COLUMN IF EXISTS geo_counted;

CREATE TABLE IF NOT EXISTS public.live_presence (
  session_id uuid PRIMARY KEY,
  kind text NOT NULL,
  last_seen timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.live_presence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.live_presence FROM anon, authenticated;
GRANT ALL ON public.live_presence TO service_role;

-- The kind of account, the same way for the village and the live figures.
CREATE OR REPLACE FUNCTION public._village_kind(_user uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN public.is_coach(p.id) THEN 'coach'
    WHEN coalesce(p.is_parent, false) THEN 'ouder'
    WHEN coalesce(p.is_teacher, false) THEN 'leraar'
    WHEN p.birthdate IS NOT NULL THEN 'jongere'
    ELSE 'overig' END
  FROM public.profiles p WHERE p.id = _user
$$;
REVOKE ALL ON FUNCTION public._village_kind(uuid) FROM PUBLIC, anon, authenticated;

-- "I'm in the app": called about once a minute while the app is open and visible.
CREATE OR REPLACE FUNCTION public.i_am_live(_session uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE k text;
BEGIN
  IF auth.uid() IS NULL OR _session IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN; END IF;
  k := coalesce(public._village_kind(auth.uid()), 'overig');
  INSERT INTO public.live_presence (session_id, kind, last_seen) VALUES (_session, k, now())
  ON CONFLICT (session_id) DO UPDATE SET last_seen = now(), kind = EXCLUDED.kind;
  DELETE FROM public.live_presence WHERE last_seen < now() - interval '1 hour';
END $$;
REVOKE ALL ON FUNCTION public.i_am_live(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.i_am_live(uuid) TO authenticated;

-- Admins: how many residents per kind, how many joined today and how many are live (last 2 minutes).
CREATE OR REPLACE FUNCTION public.admin_village()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  RETURN jsonb_build_object(
    'residents', coalesce((SELECT jsonb_object_agg(kind, n) FROM (
      SELECT public._village_kind(p.id) AS kind, count(*)::int AS n FROM public.profiles p
      WHERE NOT public.has_role(p.id, 'admin') GROUP BY 1) x), '{}'::jsonb),
    'today', coalesce((SELECT jsonb_object_agg(kind, n) FROM (
      SELECT public._village_kind(p.id) AS kind, count(*)::int AS n FROM public.profiles p
      WHERE NOT public.has_role(p.id, 'admin')
        AND (p.created_at AT TIME ZONE 'Europe/Amsterdam')::date = (now() AT TIME ZONE 'Europe/Amsterdam')::date
      GROUP BY 1) x), '{}'::jsonb),
    'first_day', (SELECT min((p.created_at AT TIME ZONE 'Europe/Amsterdam')::date) FROM public.profiles p
      WHERE NOT public.has_role(p.id, 'admin')),
    -- Residents at the end of each week since the first one (only totals, for the growth line).
    'growth', coalesce((SELECT jsonb_agg(jsonb_build_object('week', w, 'n', n) ORDER BY w) FROM (
      SELECT w::date AS w, (SELECT count(*) FROM public.profiles p WHERE NOT public.has_role(p.id, 'admin')
        AND p.created_at < w + interval '7 days')::int AS n
      FROM generate_series(date_trunc('week', (SELECT min(created_at) FROM public.profiles)), now(), interval '7 days') w) x), '[]'::jsonb),
    'live', coalesce((SELECT jsonb_object_agg(kind, n) FROM (
      SELECT kind, count(*)::int AS n FROM public.live_presence
      WHERE last_seen > now() - interval '2 minutes' GROUP BY kind) x), '{}'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.admin_village() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_village() TO authenticated;

NOTIFY pgrst, 'reload schema';
