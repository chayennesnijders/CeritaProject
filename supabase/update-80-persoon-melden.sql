-- Update 80: een persoon melden, en meldingen op een gedeelde telefoon.
-- 1. Een persoon melden (via ⋯ in een chat) laat altijd zien wie er gemeld is: meldingen krijgen een eigen
--    veld voor de gemelde persoon, zodat beheerders in de Inbox kunnen waarschuwen of een time-out geven.
-- 3. Riti-plekken (update 77): ouders, leraren, coaches en beheerders die ooit als jongere op de
--    wachtlijst kwamen, nemen geen plek meer in.
-- 2. Logt iemand anders in op dezelfde telefoon en zet die meldingen aan, dan gaat het apparaat over naar
--    die persoon. De vorige persoon krijgt dan geen meldingen meer op die telefoon.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS reported_user uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS reports_reported_user ON public.reports (reported_user);

-- This device's push token now belongs to the member who is logged in (a token is one device).
CREATE OR REPLACE FUNCTION public.claim_push_token(_token text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Log eerst in.'; END IF;
  IF coalesce(length(_token), 0) NOT BETWEEN 20 AND 4096 THEN RAISE EXCEPTION 'Ongeldige code.'; END IF;
  INSERT INTO public.push_tokens (token, user_id) VALUES (_token, auth.uid())
  ON CONFLICT (token) DO UPDATE SET user_id = excluded.user_id;
END $$;
REVOKE ALL ON FUNCTION public.claim_push_token(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_push_token(text) TO authenticated;

-- Everyone who claims a place, once per e-mail address, in order of arrival (never readable by members).
CREATE OR REPLACE FUNCTION public.pioneer_queue()
RETURNS TABLE (email text, claimed_at timestamptz, place bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH c AS (
    -- A waitlist entry as 'jongere' only counts when its e-mail is not a parent, teacher, coach or admin.
    SELECT lower(w.email) AS email, w.created_at AS t FROM public.waitlist w
     WHERE w.kind = 'jongere'
       AND NOT EXISTS (
         SELECT 1 FROM auth.users u JOIN public.profiles p ON p.id = u.id
          WHERE lower(u.email) = lower(w.email)
            AND (p.is_parent OR p.is_teacher OR public.has_role(u.id, 'admin')
                 OR EXISTS (SELECT 1 FROM public.coaches k WHERE k.user_id = u.id AND k.active)))
    UNION ALL
    SELECT lower(u.email), u.created_at
      FROM auth.users u JOIN public.profiles p ON p.id = u.id
     WHERE u.email IS NOT NULL AND p.birthdate IS NOT NULL AND NOT p.is_parent AND NOT p.is_teacher
       AND NOT public.has_role(u.id, 'admin')
       AND NOT EXISTS (SELECT 1 FROM public.coaches k WHERE k.user_id = u.id AND k.active)
  ), e AS (SELECT c.email, min(c.t) AS claimed_at FROM c GROUP BY c.email)
  SELECT e.email, e.claimed_at, row_number() OVER (ORDER BY e.claimed_at, e.email) FROM e
$$;
REVOKE ALL ON FUNCTION public.pioneer_queue() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
