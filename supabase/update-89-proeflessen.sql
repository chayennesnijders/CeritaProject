-- Update 89 (na update 88): wie neemt de gratis proeflessen?
-- Wie op /lessen een gratis proefles wil downloaden, vult eerst zijn e-mailadres in (en mag naam en
-- organisatie erbij zetten). Daarna kan hij alle proeflessen downloaden. In Beheer → Proeflessen zie je
-- wie zich heeft aangemeld, welke proeflessen hij heeft gedownload en of je contact mag opnemen.
-- Alleen beheerders kunnen dit lezen. De download zelf controleert de server (lessonDownload).
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

CREATE TABLE IF NOT EXISTS public.trial_signups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND char_length(email) <= 200),
  name text CHECK (char_length(name) <= 80),
  organisation text CHECK (char_length(organisation) <= 120),
  org_type text CHECK (char_length(org_type) <= 30),
  contact_ok boolean NOT NULL DEFAULT false,
  ref_code text CHECK (char_length(ref_code) <= 20),
  status text NOT NULL DEFAULT 'nieuw' CHECK (status IN ('nieuw', 'benaderd', 'intake', 'klant', 'geen_interesse')),
  admin_note text CHECK (char_length(admin_note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS trial_signups_email ON public.trial_signups (lower(email));

CREATE TABLE IF NOT EXISTS public.trial_downloads (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  signup_id uuid NOT NULL REFERENCES public.trial_signups(id) ON DELETE CASCADE,
  lesson_id uuid REFERENCES public.lessons(id) ON DELETE CASCADE,
  file_id uuid REFERENCES public.lesson_files(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trial_downloads_signup ON public.trial_downloads (signup_id, created_at);

ALTER TABLE public.trial_signups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trial_downloads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trial_signups, public.trial_downloads FROM anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.trial_signups TO authenticated;
GRANT SELECT ON public.trial_downloads TO authenticated;
GRANT ALL ON public.trial_signups, public.trial_downloads TO service_role;
DROP POLICY IF EXISTS "admins read trial signups" ON public.trial_signups;
CREATE POLICY "admins read trial signups" ON public.trial_signups FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins handle trial signups" ON public.trial_signups;
CREATE POLICY "admins handle trial signups" ON public.trial_signups FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins delete trial signups" ON public.trial_signups;
CREATE POLICY "admins delete trial signups" ON public.trial_signups FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins read trial downloads" ON public.trial_downloads;
CREATE POLICY "admins read trial downloads" ON public.trial_downloads FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- The website form (also without an account). The same e-mail address gets the same sign-up back,
-- with newer details filled in. Returns the id the page keeps to download the free lessons.
CREATE OR REPLACE FUNCTION public.trial_signup(
  _email text, _name text, _organisation text, _org_type text, _contact_ok boolean, _ref text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  mail text := lower(btrim(coalesce(_email, '')));
  plain text := upper(regexp_replace(coalesce(_ref, ''), '[^A-Za-z0-9]', '', 'g'));
  sid uuid;
BEGIN
  IF mail !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR char_length(mail) > 200 THEN
    RAISE EXCEPTION 'Vul een geldig e-mailadres in.';
  END IF;
  INSERT INTO public.trial_signups (email, name, organisation, org_type, contact_ok, ref_code)
  VALUES (mail, nullif(left(btrim(coalesce(_name, '')), 80), ''),
          nullif(left(btrim(coalesce(_organisation, '')), 120), ''),
          nullif(left(btrim(coalesce(_org_type, '')), 30), ''), coalesce(_contact_ok, false),
          CASE WHEN length(plain) = 8 THEN substr(plain, 1, 4) || '-' || substr(plain, 5, 4) END)
  ON CONFLICT ((lower(email))) DO UPDATE SET
    name = coalesce(excluded.name, trial_signups.name),
    organisation = coalesce(excluded.organisation, trial_signups.organisation),
    org_type = coalesce(excluded.org_type, trial_signups.org_type),
    contact_ok = trial_signups.contact_ok OR excluded.contact_ok,
    ref_code = coalesce(trial_signups.ref_code, excluded.ref_code)
  RETURNING id INTO sid;
  RETURN sid;
END $$;
REVOKE ALL ON FUNCTION public.trial_signup(text, text, text, text, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trial_signup(text, text, text, text, boolean, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
