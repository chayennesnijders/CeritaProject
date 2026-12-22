-- Update 101: herinnering aan de wachtlijst (Beheer → Wachtlijst).
-- Eén herinneringsmail naar wie op de wachtlijst staat maar met dat e-mailadres nog geen account heeft.
-- reminded_at zorgt dat niemand hem twee keer krijgt. Alleen de server (service_role) leest de adressen;
-- beheerders zien alleen hoeveel er nog openstaan.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

ALTER TABLE public.waitlist ADD COLUMN IF NOT EXISTS reminded_at timestamptz;

-- The next rows of one kind that get the reminder: not reminded yet and no account with that address.
CREATE OR REPLACE FUNCTION public.waitlist_reminder_targets(_kind text, _limit int)
RETURNS TABLE (id uuid, email text, store text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT w.id, w.email, w.store FROM public.waitlist w
  WHERE coalesce(w.kind, 'jongere') = _kind
    AND w.reminded_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email)))
  ORDER BY w.created_at
  LIMIT greatest(_limit, 0)
$$;
REVOKE ALL ON FUNCTION public.waitlist_reminder_targets(text, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.waitlist_reminder_targets(text, int) TO service_role;

-- How many still get the reminder, per kind, and how many already have an account (admins only).
CREATE OR REPLACE FUNCTION public.waitlist_reminder_open() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN (
    SELECT jsonb_build_object(
      'jongere', count(*) FILTER (WHERE k = 'jongere' AND NOT has_account AND reminded_at IS NULL),
      'ouder', count(*) FILTER (WHERE k = 'ouder' AND NOT has_account AND reminded_at IS NULL),
      'met_account', count(*) FILTER (WHERE has_account),
      'herinnerd', count(*) FILTER (WHERE reminded_at IS NOT NULL)
    )
    FROM (
      SELECT coalesce(w.kind, 'jongere') AS k, w.reminded_at,
             EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email))) AS has_account
      FROM public.waitlist w
    ) t
  );
END $$;
REVOKE ALL ON FUNCTION public.waitlist_reminder_open() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.waitlist_reminder_open() TO authenticated;

NOTIFY pgrst, 'reload schema';
