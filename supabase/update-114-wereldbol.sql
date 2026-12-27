-- Update 114: the globe in Beheer → Wereldbol: where people sign up and who is in the app right now.
-- Privacy: only a rough spot (rounded to about 10 km) and the province, taken from the network on
-- Vercel's side. No IP address, no street or city name, and never linked to an account: live dots
-- use a random number per app session, sign-ups are only counts per spot per day. Admins never count.
-- Paste in Supabase → SQL Editor and click Run. Safe to run twice.

CREATE TABLE IF NOT EXISTS public.geo_presence (
  session_id uuid PRIMARY KEY,
  country text NOT NULL,
  region text,
  lat numeric(4,1) NOT NULL,
  lng numeric(4,1) NOT NULL,
  last_seen timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.geo_signups (
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'Europe/Amsterdam')::date,
  kind text NOT NULL CHECK (kind IN ('account','wachtlijst')),
  country text NOT NULL,
  region text NOT NULL DEFAULT '',
  lat numeric(4,1) NOT NULL,
  lng numeric(4,1) NOT NULL,
  n integer NOT NULL DEFAULT 1,
  PRIMARY KEY (day, kind, country, region, lat, lng)
);
-- Which accounts were already looked at (so each new account counts once). No place in here.
CREATE TABLE IF NOT EXISTS public.geo_counted (user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE);
ALTER TABLE public.waitlist ADD COLUMN IF NOT EXISTS geo_counted boolean NOT NULL DEFAULT false;

ALTER TABLE public.geo_presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geo_signups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geo_counted ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.geo_presence, public.geo_signups, public.geo_counted FROM anon, authenticated;
GRANT ALL ON public.geo_presence, public.geo_signups, public.geo_counted TO service_role;

-- Called by the server (service role) about once a minute while a member has the app open.
CREATE OR REPLACE FUNCTION public.geo_record(_session uuid, _user uuid, _country text, _region text, _lat numeric, _lng numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE fresh boolean;
BEGIN
  IF _user IS NULL OR public.has_role(_user, 'admin') THEN RETURN; END IF;
  INSERT INTO public.geo_presence (session_id, country, region, lat, lng, last_seen)
  VALUES (_session, _country, _region, round(_lat, 1), round(_lng, 1), now())
  ON CONFLICT (session_id) DO UPDATE SET last_seen = now(), country = EXCLUDED.country,
    region = EXCLUDED.region, lat = EXCLUDED.lat, lng = EXCLUDED.lng;
  DELETE FROM public.geo_presence WHERE last_seen < now() - interval '1 day';
  -- A new account (made in the last 3 days) counts once as a sign-up on the map.
  INSERT INTO public.geo_counted (user_id) VALUES (_user) ON CONFLICT DO NOTHING;
  IF FOUND THEN
    SELECT created_at > now() - interval '3 days' INTO fresh FROM auth.users WHERE id = _user;
    IF coalesce(fresh, false) THEN
      INSERT INTO public.geo_signups (kind, country, region, lat, lng)
      VALUES ('account', _country, coalesce(_region, ''), round(_lat, 1), round(_lng, 1))
      ON CONFLICT (day, kind, country, region, lat, lng) DO UPDATE SET n = geo_signups.n + 1;
    END IF;
  END IF;
END $$;

-- Called by the server right after someone joined the waiting list (only once per new row).
CREATE OR REPLACE FUNCTION public.geo_record_waitlist(_email text, _country text, _region text, _lat numeric, _lng numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.waitlist SET geo_counted = true
  WHERE lower(email) = lower(trim(_email)) AND NOT geo_counted AND created_at > now() - interval '15 minutes';
  IF FOUND THEN
    INSERT INTO public.geo_signups (kind, country, region, lat, lng)
    VALUES ('wachtlijst', _country, coalesce(_region, ''), round(_lat, 1), round(_lng, 1))
    ON CONFLICT (day, kind, country, region, lat, lng) DO UPDATE SET n = geo_signups.n + 1;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.geo_record(uuid, uuid, text, text, numeric, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.geo_record_waitlist(text, text, text, numeric, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.geo_record(uuid, uuid, text, text, numeric, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.geo_record_waitlist(text, text, text, numeric, numeric) TO service_role;

-- Admins: the dots. Live = seen in the last 2 minutes; sign-ups over the chosen number of days.
CREATE OR REPLACE FUNCTION public.admin_geo_map(_days integer DEFAULT 30)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  RETURN jsonb_build_object(
    'live', coalesce((SELECT jsonb_agg(x) FROM (
      SELECT country, region, lat, lng, count(*)::int AS n FROM public.geo_presence
      WHERE last_seen > now() - interval '2 minutes' GROUP BY country, region, lat, lng) x), '[]'::jsonb),
    'signups', coalesce((SELECT jsonb_agg(x) FROM (
      SELECT kind, country, region, lat, lng, sum(n)::int AS n FROM public.geo_signups
      WHERE day > (now() AT TIME ZONE 'Europe/Amsterdam')::date - greatest(_days, 1)
      GROUP BY kind, country, region, lat, lng) x), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.admin_geo_map(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_geo_map(integer) TO authenticated;

NOTIFY pgrst, 'reload schema';
