-- Update 111, 112 en 113 in één keer. Plak alles in Supabase → SQL Editor en klik Run.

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

-- Update 112: the third mail to the waiting list, "Er gebeurt van alles op CeritaProject".
-- Not a reminder but a look at what is happening, with real numbers from the app, and one short
-- question: "Wat houdt je tegen?". Only for waitlist addresses without an account, each at most once
-- (peeked_at). You send it yourself from Beheer → Wachtlijst; nothing goes out by itself.
-- The answer link carries a random code per address (no e-mail address in the link), and an answer
-- is only saved when the person taps "Verstuur" on the page, so mail scanners never answer.
-- Paste in Supabase → SQL Editor and click Run. Safe to run twice.

ALTER TABLE public.waitlist ADD COLUMN IF NOT EXISTS peeked_at timestamptz;
ALTER TABLE public.waitlist ADD COLUMN IF NOT EXISTS feedback_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS waitlist_feedback_token_key ON public.waitlist (feedback_token);

CREATE TABLE IF NOT EXISTS public.waitlist_feedback (
  waitlist_id uuid PRIMARY KEY REFERENCES public.waitlist(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN ('vergeten', 'onduidelijk', 'geen-tijd', 'twijfel', 'anders')),
  note text CHECK (note IS NULL OR char_length(note) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.waitlist_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.waitlist_feedback FROM anon, authenticated;

-- Who gets the mail next: no account with that address and not sent yet (server only).
CREATE OR REPLACE FUNCTION public.waitlist_peek_targets(_kind text, _limit int)
RETURNS TABLE (id uuid, email text, store text, feedback_token uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT w.id, w.email, w.store, w.feedback_token FROM public.waitlist w
  WHERE coalesce(w.kind, 'jongere') = _kind
    AND w.peeked_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email)))
  ORDER BY w.created_at
  LIMIT greatest(_limit, 0)
$$;
REVOKE ALL ON FUNCTION public.waitlist_peek_targets(text, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.waitlist_peek_targets(text, int) TO service_role;

-- The numbers in the mail, counted the same way as Beheer → Start (admins never count).
CREATE OR REPLACE FUNCTION public.app_peek_numbers()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'reads', (SELECT count(*) FROM public.article_reads r WHERE NOT public.has_role(r.user_id, 'admin')),
    'posts', (SELECT count(*) FROM public.posts p WHERE NOT public.has_role(p.author_id, 'admin')),
    'moods', (SELECT count(*) FROM public.mood_entries m WHERE NOT public.has_role(m.user_id, 'admin')),
    'mood_people_week', (SELECT count(DISTINCT m.user_id) FROM public.mood_entries m
                         WHERE m.created_at > now() - interval '7 days' AND NOT public.has_role(m.user_id, 'admin'))
  )
$$;
REVOKE ALL ON FUNCTION public.app_peek_numbers() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_peek_numbers() TO service_role;

-- How many still get it and how many got it (admins only).
CREATE OR REPLACE FUNCTION public.waitlist_peek_open() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN (
    SELECT jsonb_build_object(
      'jongere', count(*) FILTER (WHERE k = 'jongere' AND NOT has_account AND peeked_at IS NULL),
      'ouder', count(*) FILTER (WHERE k = 'ouder' AND NOT has_account AND peeked_at IS NULL),
      'verstuurd', count(*) FILTER (WHERE peeked_at IS NOT NULL),
      'account_na_mail', count(*) FILTER (WHERE peeked_at IS NOT NULL AND has_account)
    )
    FROM (
      SELECT coalesce(w.kind, 'jongere') AS k, w.peeked_at,
             EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(trim(w.email))) AS has_account
      FROM public.waitlist w
    ) t
  );
END $$;
REVOKE ALL ON FUNCTION public.waitlist_peek_open() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.waitlist_peek_open() TO authenticated;

-- The answer from the page /waarom: one per address, changing it overwrites.
CREATE OR REPLACE FUNCTION public.submit_waitlist_feedback(_token uuid, _reason text, _note text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE wid uuid;
BEGIN
  SELECT id INTO wid FROM public.waitlist WHERE feedback_token = _token;
  IF wid IS NULL THEN RETURN false; END IF;
  INSERT INTO public.waitlist_feedback (waitlist_id, reason, note)
  VALUES (wid, _reason, nullif(left(btrim(coalesce(_note, '')), 300), ''))
  ON CONFLICT (waitlist_id) DO UPDATE
    SET reason = excluded.reason, note = excluded.note, updated_at = now();
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.submit_waitlist_feedback(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_waitlist_feedback(uuid, text, text) TO anon, authenticated;

-- The answers for Beheer: totals per reason and the notes, never with an e-mail address.
CREATE OR REPLACE FUNCTION public.waitlist_feedback_stats() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN jsonb_build_object(
    'reasons', coalesce((SELECT jsonb_object_agg(reason, n) FROM (
        SELECT reason, count(*) AS n FROM public.waitlist_feedback GROUP BY reason) x), '{}'::jsonb),
    'notes', coalesce((SELECT jsonb_agg(jsonb_build_object('reason', f.reason, 'note', f.note,
          'kind', coalesce(w.kind, 'jongere'), 'at', f.updated_at) ORDER BY f.updated_at DESC)
        FROM public.waitlist_feedback f JOIN public.waitlist w ON w.id = f.waitlist_id
        WHERE f.note IS NOT NULL), '[]'::jsonb)
  );
END $$;
REVOKE ALL ON FUNCTION public.waitlist_feedback_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.waitlist_feedback_stats() TO authenticated;

NOTIFY pgrst, 'reload schema';

-- Update 113: a time-out now closes all chats, and the Inbox shows who sent a reported private message.
-- - During a time-out a member cannot send anything in group chats or private chats, cannot react
--   underneath and cannot start a new private chat. The rest of the app keeps working.
-- - report_message_info(): staff see who sent a reported private message (and whether that is a
--   coach), so they can message or warn that person from the report.
-- Paste in Supabase → SQL Editor and click Run. Safe to run twice.

CREATE OR REPLACE FUNCTION public.block_timed_out_chat()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE till timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  SELECT max(until) INTO till FROM public.member_timeouts WHERE member_id = auth.uid() AND until > now();
  IF till IS NOT NULL THEN
    RAISE EXCEPTION 'Je hebt een time-out tot %. Tot die tijd kun je niet chatten.',
      to_char(till AT TIME ZONE 'Europe/Amsterdam', 'DD-MM HH24:MI');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS block_timed_out_chat ON public.direct_messages;
CREATE TRIGGER block_timed_out_chat BEFORE INSERT ON public.direct_messages
  FOR EACH ROW EXECUTE FUNCTION public.block_timed_out_chat();
DROP TRIGGER IF EXISTS block_timed_out_chat ON public.posts;
CREATE TRIGGER block_timed_out_chat BEFORE INSERT ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.block_timed_out_chat();
DROP TRIGGER IF EXISTS block_timed_out_chat ON public.post_comments;
CREATE TRIGGER block_timed_out_chat BEFORE INSERT ON public.post_comments
  FOR EACH ROW EXECUTE FUNCTION public.block_timed_out_chat();
DROP TRIGGER IF EXISTS block_timed_out_chat ON public.conversations;
CREATE TRIGGER block_timed_out_chat BEFORE INSERT ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.block_timed_out_chat();

-- Staff: who sent the private message behind each report.
CREATE OR REPLACE FUNCTION public.report_message_info(_reports uuid[])
RETURNS TABLE (report_id uuid, sender_id uuid, sender_name text, sender_is_coach boolean,
               has_attachment boolean, attachment_type text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Alleen voor beheerders en moderators.'; END IF;
  RETURN QUERY
  SELECT r.id, m.sender_id, p.display_name, public.is_coach(m.sender_id),
         m.attachment_path IS NOT NULL, m.attachment_type
  FROM public.reports r
  JOIN public.direct_messages m ON m.id = r.message_id
  LEFT JOIN public.profiles p ON p.id = m.sender_id
  WHERE r.id = ANY(_reports);
END $$;
REVOKE ALL ON FUNCTION public.report_message_info(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_message_info(uuid[]) TO authenticated;

NOTIFY pgrst, 'reload schema';
