-- Update na update-75: Riti gaat open bij de lancering, en wie nu al een account heeft telt mee.
-- De 500 plekken gaan op volgorde van wie er het eerst was: op de wachtlijst als jongere, of met een
-- jongerenaccount (dus niet als ouder, leraar, coach of beheerder). Wie allebei heeft, telt één keer, met
-- de vroegste datum. Vol is vol.
-- Riti kiezen kan pas als een beheerder in Beheer → Wachtlijst op "Riti openzetten" tikt (na de mail aan
-- iedereen dat de app online staat). Tot dan zien pioniers dat hun plek klaarstaat. Beheerders kunnen
-- Riti altijd uitproberen.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

CREATE TABLE IF NOT EXISTS public.pioneer_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  open boolean NOT NULL DEFAULT false,
  opened_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.pioneer_settings (id) VALUES (true) ON CONFLICT DO NOTHING;
ALTER TABLE public.pioneer_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pioneer_settings FROM anon, authenticated;
GRANT SELECT ON public.pioneer_settings TO authenticated;
DROP POLICY IF EXISTS "iedereen leest of Riti open is" ON public.pioneer_settings;
CREATE POLICY "iedereen leest of Riti open is" ON public.pioneer_settings FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.set_pioneers_open(_open boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  UPDATE public.pioneer_settings
     SET open = coalesce(_open, false),
         opened_at = CASE WHEN coalesce(_open, false) THEN coalesce(opened_at, now()) ELSE opened_at END,
         updated_at = now()
   WHERE id;
  RETURN coalesce(_open, false);
END $$;
REVOKE ALL ON FUNCTION public.set_pioneers_open(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_pioneers_open(boolean) TO authenticated;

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

-- Has this young account one of the 500 places (whether or not Riti is open yet)?
CREATE OR REPLACE FUNCTION public.is_pioneer(_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.pioneer_queue() q
      JOIN auth.users u ON lower(u.email) = q.email
      JOIN public.profiles p ON p.id = u.id
     WHERE u.id = _user AND q.place <= 500
       AND p.birthdate IS NOT NULL AND NOT p.is_parent AND NOT p.is_teacher)
$$;
REVOKE ALL ON FUNCTION public.is_pioneer(uuid) FROM PUBLIC, anon, authenticated;

-- How many of the 500 places are still free (shown on the waitlist page, no personal data).
CREATE OR REPLACE FUNCTION public.pioneer_places_left()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT greatest(0, 500 - (SELECT count(*) FROM public.pioneer_queue()))::int
$$;
REVOKE ALL ON FUNCTION public.pioneer_places_left() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pioneer_places_left() TO anon, authenticated;

-- 'pioneer': may pick Riti now (open, or admin). 'pioneer_waiting': has a place, Riti not open yet.
CREATE OR REPLACE FUNCTION public.exclusive_unlocks(_user uuid)
RETURNS json LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH s AS (SELECT coalesce((SELECT rewards_live FROM public.ambassador_settings WHERE id), false) AS live),
       o AS (SELECT coalesce((SELECT open FROM public.pioneer_settings WHERE id), false) AS open),
       a AS (SELECT public.ambassador_points(user_id) AS pts FROM public.ambassadors WHERE user_id = _user AND active),
       p AS (SELECT public.is_pioneer(_user) AS has)
  SELECT json_build_object(
    'live', (SELECT live FROM s),
    'ambassador', EXISTS (SELECT 1 FROM a),
    'outfit', public.has_role(_user, 'admin') OR ((SELECT live FROM s) AND coalesce((SELECT pts FROM a), 0) >= 30),
    'color',  public.has_role(_user, 'admin') OR ((SELECT live FROM s) AND coalesce((SELECT pts FROM a), 0) >= 60),
    'pioneer', public.has_role(_user, 'admin') OR ((SELECT open FROM o) AND (SELECT has FROM p)),
    'pioneer_waiting', NOT public.has_role(_user, 'admin') AND NOT (SELECT open FROM o) AND (SELECT has FROM p))
$$;
REVOKE ALL ON FUNCTION public.exclusive_unlocks(uuid) FROM PUBLIC, anon, authenticated;

-- The refusal text for Riti (the rest of guard_exclusive_pet_items stays as in update-75).
CREATE OR REPLACE FUNCTION public.guard_exclusive_pet_items()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE u json;
BEGIN
  IF current_user <> 'authenticated' THEN RETURN NEW; END IF;
  IF (NEW.outfit = 'ambassadeur' AND (TG_OP = 'INSERT' OR OLD.outfit IS DISTINCT FROM NEW.outfit))
     OR (NEW.color = 'cerita' AND (TG_OP = 'INSERT' OR OLD.color IS DISTINCT FROM NEW.color))
     OR (NEW.species = 'riti' AND (TG_OP = 'INSERT' OR OLD.species IS DISTINCT FROM NEW.species)) THEN
    u := public.my_exclusive_unlocks();
    IF NEW.outfit = 'ambassadeur' AND NOT (u->>'outfit')::boolean THEN RAISE EXCEPTION 'Deze outfit is voor ambassadeurs.'; END IF;
    IF NEW.color = 'cerita' AND NOT (u->>'color')::boolean THEN RAISE EXCEPTION 'Deze kleur is voor ambassadeurs.'; END IF;
    IF NEW.species = 'riti' AND NOT coalesce((u->>'pioneer')::boolean, false) THEN
      IF coalesce((u->>'pioneer_waiting')::boolean, false) THEN RAISE EXCEPTION 'Riti gaat binnenkort open. Jouw plek staat klaar!'; END IF;
      RAISE EXCEPTION 'Riti is voor de eerste 500 jongeren.';
    END IF;
  END IF;
  RETURN NEW;
END $$;

NOTIFY pgrst, 'reload schema';
