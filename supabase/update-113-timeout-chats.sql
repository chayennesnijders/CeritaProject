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
