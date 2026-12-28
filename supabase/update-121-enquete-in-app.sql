-- update-121: the one-week survey, inside the app (replaces update-120; running 120 first is not
-- needed, and if you did run it this cleans up its mail parts).
-- Three short questions (stars, what do you think, what can be better) appear as a pop-up for every
-- CeritaProject account (young people, coaches, parents and teachers; never admins, klantenzoekers
-- or studio accounts) once an admin switches it on in Beheer → Enquête. Each account answers once
-- (and may change its answer). Admins read the answers only through admin_survey_stats(), with the
-- kind of account but never who.

CREATE TABLE IF NOT EXISTS public.survey_invites (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('jongere', 'coach', 'ouder', 'leraar')),
  mailed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.survey_responses (
  token uuid PRIMARY KEY REFERENCES public.survey_invites(token) ON DELETE CASCADE,
  kind text NOT NULL,
  stars integer NOT NULL CHECK (stars BETWEEN 1 AND 5),
  liked text CHECK (liked IS NULL OR char_length(liked) <= 1000),
  better text CHECK (better IS NULL OR char_length(better) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.survey_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  live boolean NOT NULL DEFAULT false,
  live_since timestamptz
);
INSERT INTO public.survey_settings (id) VALUES (true) ON CONFLICT DO NOTHING;
ALTER TABLE public.survey_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.survey_invites, public.survey_responses, public.survey_settings FROM anon, authenticated;

-- The mail parts of update-120 are no longer used.
DROP FUNCTION IF EXISTS public.survey_targets(integer);
DROP FUNCTION IF EXISTS public.survey_info(text);
DROP FUNCTION IF EXISTS public.submit_survey(text, integer, text, text);

-- Who gets the survey, and as what kind.
CREATE OR REPLACE FUNCTION public._survey_people()
RETURNS TABLE (user_id uuid, email text, kind text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT u.id, u.email::text,
         CASE WHEN p.is_parent THEN 'ouder'
              WHEN p.is_teacher THEN 'leraar'
              WHEN EXISTS (SELECT 1 FROM public.coaches c WHERE c.user_id = u.id AND c.active) THEN 'coach'
              ELSE 'jongere' END
  FROM auth.users u
  JOIN public.profiles p ON p.id = u.id
  WHERE NOT coalesce(p.is_partner, false)
    AND p.studio_role IS NULL
    AND (p.is_parent OR p.is_teacher OR p.birthdate IS NOT NULL)
    AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role::text IN ('admin', 'owner'))
$$;
REVOKE ALL ON FUNCTION public._survey_people() FROM PUBLIC, anon, authenticated;

-- For the pop-up: should I see it, as which kind (for "je" or "u"), and did I answer already?
CREATE OR REPLACE FUNCTION public.my_survey()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE k text; done boolean;
BEGIN
  IF NOT (SELECT live FROM public.survey_settings) THEN RETURN jsonb_build_object('show', false); END IF;
  SELECT s.kind INTO k FROM public._survey_people() s WHERE s.user_id = auth.uid();
  IF k IS NULL THEN RETURN jsonb_build_object('show', false); END IF;
  SELECT EXISTS (SELECT 1 FROM public.survey_invites i JOIN public.survey_responses r ON r.token = i.token
                 WHERE i.user_id = auth.uid()) INTO done;
  RETURN jsonb_build_object('show', NOT done, 'kind', k);
END $$;
REVOKE ALL ON FUNCTION public.my_survey() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_survey() TO authenticated;

-- Save (or change) my answer.
CREATE OR REPLACE FUNCTION public.submit_my_survey(_stars integer, _liked text, _better text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE k text; tok uuid;
BEGIN
  IF _stars IS NULL OR _stars < 1 OR _stars > 5 THEN RAISE EXCEPTION 'Kies eerst hoeveel sterren je geeft.'; END IF;
  IF NOT (SELECT live FROM public.survey_settings) THEN RAISE EXCEPTION 'De enquête is gesloten.'; END IF;
  SELECT s.kind INTO k FROM public._survey_people() s WHERE s.user_id = auth.uid();
  IF k IS NULL THEN RAISE EXCEPTION 'Deze enquête is niet voor jouw account.'; END IF;
  INSERT INTO public.survey_invites AS i (user_id, kind) VALUES (auth.uid(), k)
    ON CONFLICT ON CONSTRAINT survey_invites_pkey DO UPDATE SET kind = excluded.kind
    RETURNING i.token INTO tok;
  INSERT INTO public.survey_responses (token, kind, stars, liked, better)
  VALUES (tok, k, _stars, nullif(left(trim(coalesce(_liked, '')), 1000), ''),
          nullif(left(trim(coalesce(_better, '')), 1000), ''))
  ON CONFLICT (token) DO UPDATE
    SET stars = excluded.stars, liked = excluded.liked, better = excluded.better, updated_at = now();
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.submit_my_survey(integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_my_survey(integer, text, text) TO authenticated;

-- Admins switch the pop-up on or off.
CREATE OR REPLACE FUNCTION public.admin_set_survey_live(_live boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  UPDATE public.survey_settings
    SET live = coalesce(_live, false),
        live_since = CASE WHEN _live AND NOT live THEN now() ELSE live_since END
    WHERE id;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_survey_live(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_survey_live(boolean) TO authenticated;

-- Admins: on or off, how many could answer (per kind) and every answer without a name.
DROP FUNCTION IF EXISTS public.admin_survey_stats();
CREATE OR REPLACE FUNCTION public.admin_survey_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  RETURN jsonb_build_object(
    'live', (SELECT live FROM public.survey_settings),
    'live_since', (SELECT live_since FROM public.survey_settings),
    'people', (SELECT count(*) FROM public._survey_people()),
    'people_by_kind', coalesce((SELECT jsonb_object_agg(kind, n) FROM (
        SELECT kind, count(*) AS n FROM public._survey_people() GROUP BY kind) t), '{}'::jsonb),
    'rows', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'kind', kind, 'stars', stars, 'liked', liked, 'better', better, 'created_at', created_at)
        ORDER BY created_at DESC) FROM public.survey_responses), '[]'::jsonb)
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_survey_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_survey_stats() TO authenticated;
