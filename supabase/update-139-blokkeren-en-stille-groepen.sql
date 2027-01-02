-- Update 139: blocking a member while staff look into a serious report, and a report reason for
-- sexual messages and nude pictures.
-- - member_blocks: one row per blocked member. Written only by staff through staff_block_member and
--   staff_unblock_member; a member only reads their own row, staff read all.
-- - A block is a time-out without an end: the member cannot send anything in group chats or private
--   chats and cannot start a private chat (block_timed_out_chat); the app closes the chat pages
--   (TimeoutGate). The rest of the app stays open, until staff lift the block.
-- - Staff, owners and coaches cannot be blocked this way.
-- - sweep_quiet_groups(): groups members made disappear (archived, so reports keep their messages)
--   after 7 days without any message; the team's groups always stay. Run every 15 minutes by
--   /api/public/member-reminders.
-- Paste in Supabase → SQL Editor and click Run. Safe to run twice.

CREATE TABLE IF NOT EXISTS public.member_blocks (
  member_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.member_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_blocks FROM anon, authenticated;
GRANT SELECT ON public.member_blocks TO authenticated;
GRANT ALL ON public.member_blocks TO service_role;
DROP POLICY IF EXISTS "read own block or staff" ON public.member_blocks;
CREATE POLICY "read own block or staff" ON public.member_blocks
  FOR SELECT TO authenticated
  USING (member_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.is_blocked(_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.member_blocks WHERE member_id = _user)
$$;
REVOKE ALL ON FUNCTION public.is_blocked(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_blocked(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.staff_block_member(_member uuid, _reason text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Alleen voor beheerders en moderators.'; END IF;
  IF _member = auth.uid() THEN RAISE EXCEPTION 'Je kunt jezelf niet blokkeren.'; END IF;
  IF public.is_staff(_member) OR public.has_role(_member, 'admin') THEN
    RAISE EXCEPTION 'Iemand van het team kun je niet blokkeren.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.coaches WHERE user_id = _member AND active) THEN
    RAISE EXCEPTION 'Een coach kun je niet blokkeren. Zet de coach eerst uit in Beheer.';
  END IF;
  INSERT INTO public.member_blocks (member_id, staff_id, reason)
  VALUES (_member, auth.uid(), left(nullif(trim(_reason), ''), 300))
  ON CONFLICT (member_id) DO UPDATE SET staff_id = EXCLUDED.staff_id, reason = EXCLUDED.reason, created_at = now();
END $$;
REVOKE ALL ON FUNCTION public.staff_block_member(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_block_member(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.staff_unblock_member(_member uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Alleen voor beheerders en moderators.'; END IF;
  DELETE FROM public.member_blocks WHERE member_id = _member;
END $$;
REVOKE ALL ON FUNCTION public.staff_unblock_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_unblock_member(uuid) TO authenticated;

-- No chatting while blocked or on a time-out.
CREATE OR REPLACE FUNCTION public.block_timed_out_chat()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE till timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.member_blocks WHERE member_id = auth.uid()) THEN
    RAISE EXCEPTION 'Je account is tijdelijk geblokkeerd. Je kunt nu niet chatten.';
  END IF;
  SELECT max(until) INTO till FROM public.member_timeouts WHERE member_id = auth.uid() AND until > now();
  IF till IS NOT NULL THEN
    RAISE EXCEPTION 'Je hebt een time-out tot %. Tot die tijd kun je niet chatten.',
      to_char(till AT TIME ZONE 'Europe/Amsterdam', 'DD-MM HH24:MI');
  END IF;
  RETURN NEW;
END $$;

-- Quiet member groups go after 7 days without a message (QUIET_GROUP_DAYS, isQuietGroup).
CREATE OR REPLACE FUNCTION public.sweep_quiet_groups()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  UPDATE public.groups g SET is_archived = true
  WHERE NOT g.is_archived
    AND g.created_by IS NOT NULL
    AND NOT public.is_staff(g.created_by)
    AND NOT public.has_role(g.created_by, 'admin')
    AND greatest(g.created_at,
          coalesce((SELECT max(p.created_at) FROM public.posts p WHERE p.group_id = g.id), g.created_at))
        < now() - interval '7 days';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.sweep_quiet_groups() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sweep_quiet_groups() TO service_role;

-- Clean up straight away.
SELECT public.sweep_quiet_groups() AS stille_groepen_opgeruimd;

NOTIFY pgrst, 'reload schema';
