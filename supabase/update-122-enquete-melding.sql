-- update-122: one push about the one-week survey, sent by hand from Beheer → Enquête, only to
-- accounts that can still answer it (switched on, not answered yet). It is sent once: pushed_at
-- remembers it. The push respects everyone's quiet hours and carries no names.
-- Needs update-121 first.

ALTER TABLE public.survey_settings ADD COLUMN IF NOT EXISTS pushed_at timestamptz;

-- Server only: who still can answer, and in "je" or "u".
CREATE OR REPLACE FUNCTION public.survey_push_targets()
RETURNS TABLE (user_id uuid, kind text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT s.user_id, s.kind FROM public._survey_people() s
  WHERE (SELECT live FROM public.survey_settings)
    AND NOT EXISTS (SELECT 1 FROM public.survey_invites i JOIN public.survey_responses r ON r.token = i.token
                    WHERE i.user_id = s.user_id)
$$;
REVOKE ALL ON FUNCTION public.survey_push_targets() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.survey_push_targets() TO service_role;

-- Server only: claim the one push (false when it was already sent), so it never goes out twice.
CREATE OR REPLACE FUNCTION public.survey_claim_push()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.survey_settings SET pushed_at = now() WHERE live AND pushed_at IS NULL;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.survey_claim_push() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.survey_claim_push() TO service_role;

-- The dashboard also shows whether the push went out.
CREATE OR REPLACE FUNCTION public.admin_survey_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  RETURN jsonb_build_object(
    'live', (SELECT live FROM public.survey_settings),
    'live_since', (SELECT live_since FROM public.survey_settings),
    'pushed_at', (SELECT pushed_at FROM public.survey_settings),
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
