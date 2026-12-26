-- Update 111: coaches get care signals (zorgsignalen) too and can handle them.
-- - Coaches see only care signals (kind 'zorg'), never the contact or new-account safety signals.
-- - A coach taps "Ik pak dit op" (one coach per signal) and then "Afgehandeld" with a short note
--   of what they did. Admins get a push straight away at both steps.
-- - Nobody picked it up after 30 minutes? Admins get one extra push.
-- Paste in Supabase → SQL Editor and click Run. Safe to run twice.

ALTER TABLE public.safety_alerts ADD COLUMN IF NOT EXISTS claimed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.safety_alerts ADD COLUMN IF NOT EXISTS claimed_at timestamptz;
ALTER TABLE public.safety_alerts ADD COLUMN IF NOT EXISTS handled_note text;
ALTER TABLE public.safety_alerts ADD COLUMN IF NOT EXISTS escalated_at timestamptz;
ALTER TABLE public.safety_alerts DROP CONSTRAINT IF EXISTS safety_alerts_note_len;
ALTER TABLE public.safety_alerts ADD CONSTRAINT safety_alerts_note_len CHECK (handled_note IS NULL OR char_length(handled_note) <= 600);

-- Open care signals plus those handled in the last 14 days, for coaches and staff.
DROP FUNCTION IF EXISTS public.care_alerts();
CREATE FUNCTION public.care_alerts()
RETURNS TABLE (
  id uuid, created_at timestamptz, source text, excerpt text, status text,
  author_id uuid, author_name text, author_username text, author_age integer,
  claimed_by uuid, claimed_name text, claimed_at timestamptz,
  handled_name text, handled_at timestamptz, handled_note text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_coach(auth.uid()) OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Alleen voor coaches en beheerders.';
  END IF;
  RETURN QUERY
  SELECT a.id, a.created_at, a.source, a.excerpt, a.status,
         a.author_id, p.display_name, p.username,
         CASE WHEN p.birthdate IS NULL THEN NULL
              ELSE extract(year FROM age(current_date, p.birthdate))::int END,
         a.claimed_by, c.display_name, a.claimed_at,
         h.display_name, a.handled_at, a.handled_note
  FROM public.safety_alerts a
  LEFT JOIN public.profiles p ON p.id = a.author_id
  LEFT JOIN public.profiles c ON c.id = a.claimed_by
  LEFT JOIN public.profiles h ON h.id = a.handled_by
  WHERE a.kind = 'zorg'
    AND (a.status = 'open' OR a.handled_at > now() - interval '14 days')
  ORDER BY (a.status = 'open') DESC, a.created_at DESC
  LIMIT 100;
END $$;
REVOKE ALL ON FUNCTION public.care_alerts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.care_alerts() TO authenticated;

-- "Ik pak dit op": one person per signal; someone else's claim stays.
CREATE OR REPLACE FUNCTION public.claim_care_alert(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.safety_alerts;
BEGIN
  IF NOT (public.is_coach(auth.uid()) OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Alleen voor coaches en beheerders.';
  END IF;
  SELECT * INTO a FROM public.safety_alerts WHERE id = _id AND kind = 'zorg' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Dit signaal bestaat niet meer.'; END IF;
  IF a.status <> 'open' THEN RAISE EXCEPTION 'Dit signaal is al afgehandeld.'; END IF;
  IF a.claimed_by IS NOT NULL AND a.claimed_by <> auth.uid() THEN
    RAISE EXCEPTION 'Iemand anders heeft dit al opgepakt.';
  END IF;
  UPDATE public.safety_alerts SET claimed_by = auth.uid(), claimed_at = coalesce(claimed_at, now())
  WHERE id = _id;
END $$;

-- "Afgehandeld" with a short note of what was done (coaches must write one).
CREATE OR REPLACE FUNCTION public.handle_care_alert(_id uuid, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.safety_alerts; n text := btrim(coalesce(_note, ''));
BEGIN
  IF NOT (public.is_coach(auth.uid()) OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Alleen voor coaches en beheerders.';
  END IF;
  SELECT * INTO a FROM public.safety_alerts WHERE id = _id AND kind = 'zorg' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Dit signaal bestaat niet meer.'; END IF;
  IF a.status <> 'open' THEN RAISE EXCEPTION 'Dit signaal is al afgehandeld.'; END IF;
  IF a.claimed_by IS NOT NULL AND a.claimed_by <> auth.uid() AND NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Een andere coach heeft dit opgepakt.';
  END IF;
  IF char_length(n) < 5 AND NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Schrijf kort op wat je hebt gedaan.';
  END IF;
  UPDATE public.safety_alerts
  SET status = 'afgehandeld', handled_by = auth.uid(), handled_at = now(),
      handled_note = nullif(left(n, 600), ''),
      claimed_by = coalesce(claimed_by, auth.uid()), claimed_at = coalesce(claimed_at, now())
  WHERE id = _id;
END $$;

REVOKE ALL ON FUNCTION public.claim_care_alert(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.handle_care_alert(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_care_alert(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.handle_care_alert(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
