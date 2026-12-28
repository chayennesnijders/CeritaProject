-- update-120: the one-week survey. Three short questions (stars, what do you think, what can be
-- better) mailed by hand from Beheer → Enquête to every CeritaProject account: young people,
-- coaches, parents and teachers; never admins, klantenzoekers or studio accounts.
-- The link carries only a random code. The answer is saved only when the person taps "Verstuur"
-- on /enquete (mail scanners never answer). Both tables are closed; admins read the answers only
-- through admin_survey_stats(), which never says who wrote what.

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
ALTER TABLE public.survey_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.survey_invites, public.survey_responses FROM anon, authenticated;

-- Which accounts get the survey, and as what kind.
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
  WHERE u.email IS NOT NULL
    AND NOT coalesce(p.is_partner, false)
    AND p.studio_role IS NULL
    AND (p.is_parent OR p.is_teacher OR p.birthdate IS NOT NULL)
    AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role::text IN ('admin', 'owner'))
$$;
REVOKE ALL ON FUNCTION public._survey_people() FROM PUBLIC, anon, authenticated;

-- Server only: the next accounts that did not get the survey yet (each gets its own code once).
CREATE OR REPLACE FUNCTION public.survey_targets(_limit integer DEFAULT 80)
RETURNS TABLE (user_id uuid, email text, kind text, token uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  INSERT INTO public.survey_invites (user_id, kind)
  SELECT s.user_id, s.kind FROM public._survey_people() s
  ON CONFLICT ON CONSTRAINT survey_invites_pkey DO NOTHING;
  RETURN QUERY
    SELECT s.user_id, s.email, i.kind, i.token
    FROM public._survey_people() s
    JOIN public.survey_invites i ON i.user_id = s.user_id
    WHERE i.mailed_at IS NULL
    ORDER BY i.created_at, s.user_id
    LIMIT greatest(1, least(coalesce(_limit, 80), 10000));
END $$;
REVOKE ALL ON FUNCTION public.survey_targets(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.survey_targets(integer) TO service_role;

-- The answer page: is this code real, which kind of account (for "je" or "u"), already answered?
CREATE OR REPLACE FUNCTION public.survey_info(_token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE tok uuid; k text; done boolean;
BEGIN
  BEGIN tok := _token::uuid; EXCEPTION WHEN others THEN RETURN jsonb_build_object('ok', false); END;
  SELECT i.kind, EXISTS (SELECT 1 FROM public.survey_responses r WHERE r.token = i.token)
    INTO k, done FROM public.survey_invites i WHERE i.token = tok;
  IF k IS NULL THEN RETURN jsonb_build_object('ok', false); END IF;
  RETURN jsonb_build_object('ok', true, 'kind', k, 'done', done);
END $$;
GRANT EXECUTE ON FUNCTION public.survey_info(text) TO anon, authenticated;

-- Save (or change) the answer of one code.
CREATE OR REPLACE FUNCTION public.submit_survey(_token text, _stars integer, _liked text, _better text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tok uuid; k text;
BEGIN
  BEGIN tok := _token::uuid; EXCEPTION WHEN others THEN RETURN false; END;
  IF _stars IS NULL OR _stars < 1 OR _stars > 5 THEN RETURN false; END IF;
  SELECT kind INTO k FROM public.survey_invites WHERE token = tok;
  IF k IS NULL THEN RETURN false; END IF;
  INSERT INTO public.survey_responses (token, kind, stars, liked, better)
  VALUES (tok, k, _stars, nullif(left(trim(coalesce(_liked, '')), 1000), ''),
          nullif(left(trim(coalesce(_better, '')), 1000), ''))
  ON CONFLICT (token) DO UPDATE
    SET stars = excluded.stars, liked = excluded.liked, better = excluded.better, updated_at = now();
  RETURN true;
END $$;
GRANT EXECUTE ON FUNCTION public.submit_survey(text, integer, text, text) TO anon, authenticated;

-- Admins: how many can still get it, how many got it and every answer without a name.
CREATE OR REPLACE FUNCTION public.admin_survey_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  RETURN jsonb_build_object(
    'people', (SELECT count(*) FROM public._survey_people()),
    'mailed', (SELECT count(*) FROM public.survey_invites WHERE mailed_at IS NOT NULL),
    'to_send', (SELECT count(*) FROM public._survey_people() s
                WHERE NOT EXISTS (SELECT 1 FROM public.survey_invites i
                                  WHERE i.user_id = s.user_id AND i.mailed_at IS NOT NULL)),
    'mailed_by_kind', coalesce((SELECT jsonb_object_agg(kind, n) FROM (
        SELECT kind, count(*) AS n FROM public.survey_invites WHERE mailed_at IS NOT NULL GROUP BY kind) t), '{}'::jsonb),
    'rows', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'kind', kind, 'stars', stars, 'liked', liked, 'better', better, 'created_at', created_at)
        ORDER BY created_at DESC) FROM public.survey_responses), '[]'::jsonb)
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_survey_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_survey_stats() TO authenticated;
