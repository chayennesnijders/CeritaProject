-- update-123: switching the survey on gave "UPDATE requires a WHERE clause" (Supabase refuses an
-- UPDATE without WHERE). Same function, now with WHERE.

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
