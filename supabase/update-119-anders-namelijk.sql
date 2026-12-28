-- update-119: who picks "Anders" at "Waar ken je CeritaProject van?" says where (a few words,
-- at most 60 characters). Stored in waitlist.heard_other or heard_other in the account's metadata.
-- Admins see each answer with how often it was given, never who gave it.
-- Needs update-116 first.

ALTER TABLE public.waitlist ADD COLUMN IF NOT EXISTS heard_other text
  CHECK (heard_other IS NULL OR char_length(heard_other) <= 60);

DROP FUNCTION IF EXISTS public.join_waitlist(text, integer, text, boolean, text, text);
DROP FUNCTION IF EXISTS public.join_waitlist(text, integer, text, boolean, text, text, text);
CREATE OR REPLACE FUNCTION public.join_waitlist(_email text, _age integer, _store text, _parent_ok boolean,
  _source text, _kind text, _heard text DEFAULT NULL, _heard_other text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  mail text := lower(trim(coalesce(_email, '')));
  heard text := CASE WHEN _heard IN ('tiktok', 'instagram', 'youtube', 'snapchat', 'facebook', 'anders')
                     THEN _heard END;
  other text := CASE WHEN _heard = 'anders'
                     THEN nullif(left(regexp_replace(trim(coalesce(_heard_other, '')), '\s+', ' ', 'g'), 60), '') END;
BEGIN
  IF mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' OR char_length(mail) > 254 THEN RAISE EXCEPTION 'Vul een goed e-mailadres in.'; END IF;
  IF _kind NOT IN ('jongere', 'ouder') THEN RAISE EXCEPTION 'Kies of je jongere of ouder bent.'; END IF;
  IF _store NOT IN ('play', 'apple', 'beide') THEN RAISE EXCEPTION 'Kies wat voor telefoon je hebt.'; END IF;
  IF _kind = 'jongere' THEN
    IF _age IS NULL OR _age < 13 THEN RAISE EXCEPTION 'De app is vanaf 13 jaar.'; END IF;
    IF _age > 120 THEN RAISE EXCEPTION 'Kies je leeftijd.'; END IF;
    IF _age < 16 AND NOT coalesce(_parent_ok, false) THEN RAISE EXCEPTION 'Vraag eerst je ouder of verzorger.'; END IF;
  END IF;
  INSERT INTO public.waitlist (email, age, store, parent_ok, source, kind, heard_from, heard_other)
  VALUES (mail, CASE WHEN _kind = 'ouder' THEN NULL ELSE _age END, _store,
          _kind = 'jongere' AND coalesce(_parent_ok, false),
          nullif(left(trim(coalesce(_source, '')), 40), ''), _kind, heard, other)
  ON CONFLICT ((lower(email))) DO UPDATE
    SET age = excluded.age, store = excluded.store, parent_ok = excluded.parent_ok, kind = excluded.kind,
        heard_from = coalesce(excluded.heard_from, public.waitlist.heard_from),
        heard_other = CASE WHEN excluded.heard_from IS NULL THEN public.waitlist.heard_other
                           ELSE excluded.heard_other END;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.join_waitlist(text, integer, text, boolean, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_waitlist(text, integer, text, boolean, text, text, text, text) TO anon, authenticated;

-- Totals per choice, plus the "Anders" answers with how often each was given. Never who.
CREATE OR REPLACE FUNCTION public.admin_heard_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Alleen voor beheerders.';
  END IF;
  RETURN jsonb_build_object(
    'waitlist', coalesce((SELECT jsonb_object_agg(h, n) FROM (
        SELECT heard_from AS h, count(*) AS n FROM public.waitlist
        WHERE heard_from IS NOT NULL GROUP BY heard_from) t), '{}'::jsonb),
    'accounts', coalesce((SELECT jsonb_object_agg(h, n) FROM (
        SELECT raw_user_meta_data->>'heard_from' AS h, count(*) AS n FROM auth.users
        WHERE raw_user_meta_data->>'heard_from' IN ('tiktok', 'instagram', 'youtube', 'snapchat', 'facebook', 'anders')
        GROUP BY 1) t), '{}'::jsonb),
    'other', coalesce((SELECT jsonb_agg(jsonb_build_object('text', x, 'n', n) ORDER BY n DESC, x) FROM (
        SELECT lower(o) AS x, count(*) AS n FROM (
          SELECT heard_other AS o FROM public.waitlist WHERE heard_from = 'anders' AND heard_other IS NOT NULL
          UNION ALL
          SELECT left(raw_user_meta_data->>'heard_other', 60) FROM auth.users
          WHERE raw_user_meta_data->>'heard_from' = 'anders' AND coalesce(raw_user_meta_data->>'heard_other', '') <> ''
        ) a GROUP BY lower(o) ORDER BY n DESC LIMIT 50) t), '[]'::jsonb)
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_heard_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_heard_stats() TO authenticated;
