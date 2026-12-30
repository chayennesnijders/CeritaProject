-- update-129: the App Store mail to the waiting list, "CeritaProject staat nu in de App Store".
-- Only for addresses that chose iPhone or 'weet ik niet' (or nothing) on the waiting list and have no
-- account yet, each at most once (appstore_mailed_at). You send it yourself from Beheer → Wachtlijst.
-- Its button goes through /m like the other mails, so Beheer counts clicks as totals (never who).
-- Paste in Supabase → SQL Editor and click Run. Safe to run twice.

ALTER TABLE public.waitlist ADD COLUMN IF NOT EXISTS appstore_mailed_at timestamptz;
ALTER TABLE public.waitlist ADD COLUMN IF NOT EXISTS appstore_clicked_at timestamptz;

-- Who gets it next (server only).
CREATE OR REPLACE FUNCTION public.waitlist_appstore_targets(_kind text, _limit int)
RETURNS TABLE (id uuid, email text, store text, feedback_token uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT w.id, w.email, w.store, w.feedback_token FROM public.waitlist w
  WHERE coalesce(w.kind, 'jongere') = _kind
    AND coalesce(w.store, 'beide') IN ('apple', 'beide')
    AND w.appstore_mailed_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email)))
  ORDER BY w.created_at
  LIMIT greatest(_limit, 0)
$$;
REVOKE ALL ON FUNCTION public.waitlist_appstore_targets(text, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.waitlist_appstore_targets(text, int) TO service_role;

-- How many still get it and how many got it (admins only).
CREATE OR REPLACE FUNCTION public.waitlist_appstore_open() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN (
    SELECT jsonb_build_object(
      'jongere', count(*) FILTER (WHERE k = 'jongere' AND iphone AND NOT has_account AND sent IS NULL),
      'ouder', count(*) FILTER (WHERE k = 'ouder' AND iphone AND NOT has_account AND sent IS NULL),
      'verstuurd', count(*) FILTER (WHERE sent IS NOT NULL),
      'account_na_mail', count(*) FILTER (WHERE sent IS NOT NULL AND has_account)
    )
    FROM (
      SELECT coalesce(w.kind, 'jongere') AS k, w.appstore_mailed_at AS sent,
             coalesce(w.store, 'beide') IN ('apple', 'beide') AS iphone,
             EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email))) AS has_account
      FROM public.waitlist w
    ) t
  );
END $$;
REVOKE ALL ON FUNCTION public.waitlist_appstore_open() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.waitlist_appstore_open() TO authenticated;

-- Clicks: now also for the App Store mail; only the first click per mail counts.
CREATE OR REPLACE FUNCTION public.mail_click(_token uuid, _mail text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _mail = 'lancering' THEN
    UPDATE public.waitlist SET launch_clicked_at = now()
    WHERE feedback_token = _token AND launch_clicked_at IS NULL AND mailed_at IS NOT NULL;
  ELSIF _mail = 'herinnering' THEN
    UPDATE public.waitlist SET reminder_clicked_at = now()
    WHERE feedback_token = _token AND reminder_clicked_at IS NULL AND reminded_at IS NOT NULL;
  ELSIF _mail = 'kijkje' THEN
    UPDATE public.waitlist SET peek_clicked_at = now()
    WHERE feedback_token = _token AND peek_clicked_at IS NULL AND peeked_at IS NOT NULL;
  ELSIF _mail = 'appstore' THEN
    UPDATE public.waitlist SET appstore_clicked_at = now()
    WHERE feedback_token = _token AND appstore_clicked_at IS NULL AND appstore_mailed_at IS NOT NULL;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.mail_click(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mail_click(uuid, text) TO anon, authenticated;

-- Totals per mail and group, now with the App Store mail. Never an address or a name.
CREATE OR REPLACE FUNCTION public.waitlist_mail_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE res jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Alleen voor beheerders.';
  END IF;
  WITH w AS (
    SELECT coalesce(w.kind, 'jongere') AS kind, w.mailed_at, w.reminded_at, w.peeked_at, w.appstore_mailed_at,
      w.launch_clicked_at, w.reminder_clicked_at, w.peek_clicked_at, w.appstore_clicked_at,
      EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email))) AS has_account
    FROM public.waitlist w
  ), m AS (
    SELECT kind, 'lancering' AS mail, mailed_at AS sent, launch_clicked_at AS clicked, has_account FROM w
    UNION ALL SELECT kind, 'herinnering', reminded_at, reminder_clicked_at, has_account FROM w
    UNION ALL SELECT kind, 'kijkje', peeked_at, peek_clicked_at, has_account FROM w
    UNION ALL SELECT kind, 'appstore', appstore_mailed_at, appstore_clicked_at, has_account FROM w
  )
  SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO res FROM (
    SELECT kind, mail,
      count(*) FILTER (WHERE sent IS NOT NULL) AS sent,
      count(*) FILTER (WHERE clicked IS NOT NULL) AS clicked,
      count(*) FILTER (WHERE sent IS NOT NULL AND has_account) AS account,
      count(*) FILTER (WHERE clicked IS NOT NULL AND NOT has_account) AS clicked_no_account
    FROM m WHERE kind IN ('jongere', 'ouder')
    GROUP BY kind, mail
  ) t;
  RETURN res;
END $$;
REVOKE ALL ON FUNCTION public.waitlist_mail_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.waitlist_mail_stats() TO authenticated;

NOTIFY pgrst, 'reload schema';

-- Controle: zoveel adressen krijgen de App Store-mail.
SELECT coalesce(kind, 'jongere') AS groep, count(*) AS krijgen_de_mail
FROM public.waitlist w
WHERE coalesce(w.store, 'beide') IN ('apple', 'beide') AND w.appstore_mailed_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email)))
GROUP BY 1;
