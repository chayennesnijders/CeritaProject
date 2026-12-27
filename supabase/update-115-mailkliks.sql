-- update-115: clicks in the waitlist mails, only as totals for admins.
-- The buttons in the mails go through /m. That page notes once per mail that this address tapped a
-- link, and then sends the person on. Opens are never tracked. Admins only see totals per mail.

ALTER TABLE public.waitlist ADD COLUMN IF NOT EXISTS launch_clicked_at timestamptz;
ALTER TABLE public.waitlist ADD COLUMN IF NOT EXISTS reminder_clicked_at timestamptz;
ALTER TABLE public.waitlist ADD COLUMN IF NOT EXISTS peek_clicked_at timestamptz;

-- Called by /m with the random code from the mail; only the first click per mail counts.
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
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.mail_click(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mail_click(uuid, text) TO anon, authenticated;

-- The reminder now also needs the code, for its counted links.
DROP FUNCTION IF EXISTS public.waitlist_reminder_targets(text, int);
CREATE FUNCTION public.waitlist_reminder_targets(_kind text, _limit int)
RETURNS TABLE (id uuid, email text, store text, feedback_token uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT w.id, w.email, w.store, w.feedback_token FROM public.waitlist w
  WHERE coalesce(w.kind, 'jongere') = _kind
    AND w.reminded_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email)))
  ORDER BY w.created_at
  LIMIT greatest(_limit, 0)
$$;
REVOKE ALL ON FUNCTION public.waitlist_reminder_targets(text, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.waitlist_reminder_targets(text, int) TO service_role;

-- Totals per mail and per group (jongere, ouder): mailed, clicked, how many of them have an account now.
-- Never an address or a name.
CREATE OR REPLACE FUNCTION public.waitlist_mail_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE res jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Alleen voor beheerders.';
  END IF;
  WITH w AS (
    SELECT coalesce(w.kind, 'jongere') AS kind, w.mailed_at, w.reminded_at, w.peeked_at,
      w.launch_clicked_at, w.reminder_clicked_at, w.peek_clicked_at,
      EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email))) AS has_account
    FROM public.waitlist w
  ), m AS (
    SELECT kind, 'lancering' AS mail, mailed_at AS sent, launch_clicked_at AS clicked, has_account FROM w
    UNION ALL SELECT kind, 'herinnering', reminded_at, reminder_clicked_at, has_account FROM w
    UNION ALL SELECT kind, 'kijkje', peeked_at, peek_clicked_at, has_account FROM w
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
