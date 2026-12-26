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
