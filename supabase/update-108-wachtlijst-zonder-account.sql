-- Update 108: in Beheer → Wachtlijst zien hoeveel e-mailadressen van de wachtlijst nog geen account hebben.
-- Telt elk adres één keer (ook als het twee keer op de lijst staat), per groep, los van de herinnering.
-- Alleen aantallen, geen adressen. Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

CREATE OR REPLACE FUNCTION public.waitlist_reminder_open() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN (
    WITH rows AS (
      SELECT coalesce(w.kind, 'jongere') AS k, w.reminded_at, lower(trim(w.email)) AS mail,
             EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email))) AS has_account
      FROM public.waitlist w
    ), mails AS (
      SELECT mail, bool_or(has_account) AS has_account,
             CASE WHEN bool_or(k = 'jongere') THEN 'jongere' ELSE 'ouder' END AS k
      FROM rows GROUP BY mail
    )
    SELECT jsonb_build_object(
      'jongere', (SELECT count(*) FROM rows WHERE k = 'jongere' AND NOT has_account AND reminded_at IS NULL),
      'ouder', (SELECT count(*) FROM rows WHERE k = 'ouder' AND NOT has_account AND reminded_at IS NULL),
      'met_account', (SELECT count(*) FROM rows WHERE has_account),
      'herinnerd', (SELECT count(*) FROM rows WHERE reminded_at IS NOT NULL),
      'adressen', (SELECT count(*) FROM mails),
      'adressen_met_account', (SELECT count(*) FROM mails WHERE has_account),
      'zonder_account_jongere', (SELECT count(*) FROM mails WHERE NOT has_account AND k = 'jongere'),
      'zonder_account_ouder', (SELECT count(*) FROM mails WHERE NOT has_account AND k = 'ouder')
    )
  );
END $$;
REVOKE ALL ON FUNCTION public.waitlist_reminder_open() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.waitlist_reminder_open() TO authenticated;

NOTIFY pgrst, 'reload schema';
