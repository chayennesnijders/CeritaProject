-- Update 141: keeping contact with young people inside the app, and acting at once on sexual reports.
-- - offapp_share(): a phone number, asking for one, a Snapchat/Instagram/TikTok/Telegram/Discord/Kik
--   name, or asking to go on in another app (the same words as offAppShare in
--   src/lib/contact-safety.ts).
-- - guard_offapp_dm refuses such a private message when the sender or the other person is under 18;
--   guard_offapp_post refuses it in junior and senior groups (16-25 includes 16 and 17);
--   guard_offapp_bio refuses it in the bio of junior and senior members. Coaches and the team are
--   exempt.
-- - A report with the reason 'Seksuele berichten of naaktfoto''s' blocks the reported person from the
--   chats at once (member_blocks, lifted by the team), never staff or coaches. The app then sends the
--   team one urgent push (notifySeriousReport, reports.urgent_pushed_at so it goes out once).
-- Paste in Supabase → SQL Editor and click Run. Safe to run twice. Run update-139 first.

CREATE OR REPLACE FUNCTION public.offapp_share(_text text) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $f$ SELECT coalesce(_text, '') ~* $re$(((^|[^0-9])(\+31|0031|0)6([ -]?[0-9]){8}|(stuur|geef|wat is|mag ik)\s+(\S+\s+){0,2}(je|jouw|ur)\s+(nummer|telefoonnummer|06))|((mijn|m'n|my)\s+(snap|snapchat|sc|insta|instagram|ig|tiktok|telegram|discord|kik)(\s+is|\s*:|\s*=)?\s+@?[a-z0-9._-]{3,}|(snap|snapchat|sc|insta|instagram|ig|tiktok|telegram|discord|kik)\s*:\s*@?[a-z0-9._-]{3,})|((add|voeg)\s+(\S+\s+){0,2}(me|mij)\s+(\S+\s+){0,2}(op|on|via)\s+(snap|snapchat|insta|instagram|whatsapp|telegram|discord|kik)|(wat is|geef|stuur)\s+(\S+\s+){0,2}(je|jouw|ur)\s+(snap|snapchat|insta|instagram|telegram|discord)|(praten|appen|chatten|verder)\s+(\S+\s+){0,3}(op|via)\s+(snap|snapchat|whatsapp|telegram|insta|instagram|discord|kik)))$re$ $f$;

CREATE OR REPLACE FUNCTION public._offapp_exempt(_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_coach(_user) OR public.is_staff(_user) OR public.has_role(_user, 'admin')
$$;

CREATE OR REPLACE FUNCTION public._is_minor(_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT date_part('year', age(p.birthdate)) < 18 FROM public.profiles p
                   WHERE p.id = _user AND p.birthdate IS NOT NULL), false)
$$;

CREATE OR REPLACE FUNCTION public.guard_offapp_dm() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE other uuid;
BEGIN
  IF NOT public.offapp_share(NEW.body) OR public._offapp_exempt(NEW.sender_id) THEN RETURN NEW; END IF;
  SELECT CASE WHEN c.user_a = NEW.sender_id THEN c.user_b ELSE c.user_a END INTO other
  FROM public.conversations c WHERE c.id = NEW.conversation_id;
  IF public._offapp_exempt(other) THEN RETURN NEW; END IF;
  IF public._is_minor(NEW.sender_id) OR public._is_minor(other) THEN
    RAISE EXCEPTION 'Telefoonnummers, namen van Snapchat, Instagram of TikTok en vragen om op een andere app verder te praten kunnen hier niet, omdat er jongeren onder de 18 meelezen. Praat gewoon hier verder: dat is veiliger voor iedereen.';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_offapp_dm ON public.direct_messages;
CREATE TRIGGER guard_offapp_dm BEFORE INSERT ON public.direct_messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_offapp_dm();

CREATE OR REPLACE FUNCTION public.guard_offapp_post() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.offapp_share(NEW.body) OR public._offapp_exempt(NEW.author_id) THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.groups g WHERE g.id = NEW.group_id AND g.age_group IN ('junior', 'senior')) THEN
    RAISE EXCEPTION 'Telefoonnummers, namen van Snapchat, Instagram of TikTok en vragen om op een andere app verder te praten kunnen hier niet, omdat er jongeren onder de 18 meelezen. Praat gewoon hier verder: dat is veiliger voor iedereen.';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_offapp_post ON public.posts;
CREATE TRIGGER guard_offapp_post BEFORE INSERT OR UPDATE OF body ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.guard_offapp_post();

CREATE OR REPLACE FUNCTION public.guard_offapp_bio() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.bio IS NULL OR (TG_OP = 'UPDATE' AND NEW.bio IS NOT DISTINCT FROM OLD.bio) THEN RETURN NEW; END IF;
  IF NOT public.offapp_share(NEW.bio) OR public._offapp_exempt(NEW.id) THEN RETURN NEW; END IF;
  IF NEW.age_group IN ('junior', 'senior') THEN
    RAISE EXCEPTION 'Zet geen telefoonnummer of naam van Snapchat, Instagram of TikTok in je profiel. Er kijken jongeren onder de 18 mee.';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_offapp_bio ON public.profiles;
CREATE TRIGGER guard_offapp_bio BEFORE INSERT OR UPDATE OF bio ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_offapp_bio();

-- Sexual reports: block the reported person from the chats at once.
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS urgent_pushed_at timestamptz;

CREATE OR REPLACE FUNCTION public.block_on_sexual_report() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target uuid;
BEGIN
  IF coalesce(NEW.reason, '') NOT LIKE '%Seksuele berichten of naaktfoto''s%' THEN RETURN NEW; END IF;
  target := coalesce(
    NEW.reported_user,
    (SELECT p.author_id FROM public.posts p WHERE p.id = NEW.post_id),
    (SELECT d.sender_id FROM public.direct_messages d WHERE d.id = NEW.message_id));
  IF target IS NULL OR target = NEW.reporter_id OR public._offapp_exempt(target) THEN RETURN NEW; END IF;
  INSERT INTO public.member_blocks (member_id, staff_id, reason)
  VALUES (target, NULL, 'Automatisch na een melding over seksuele berichten')
  ON CONFLICT (member_id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.block_on_sexual_report() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS block_on_sexual_report ON public.reports;
CREATE TRIGGER block_on_sexual_report AFTER INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.block_on_sexual_report();

NOTIFY pgrst, 'reload schema';
