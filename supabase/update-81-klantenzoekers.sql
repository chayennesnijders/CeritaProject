-- Update 81: klantenzoekers (thuiswerkers die scholen en organisaties aan CeritaProject koppelen).
-- 1. Iedereen van 18+ kan zich aanmelden op ceritaproject.nl/klantenzoeker (apply_partner). Alleen
--    beheerders zien de aanmeldingen.
-- 2. Een beheerder keurt goed in Beheer → Klantenzoekers. De klantenzoeker krijgt dan een mail met een
--    eigen code en de link om een account te maken (become_partner).
-- 3. Een klantenzoeker-account is een eigen soort account, zoals een leraar: geen geboortedatum, dus
--    nooit in groepen, chats of profielen van jongeren. Ze zien alleen hun eigen portaal.
-- 4. Klantenzoekers geven organisaties door (partner_leads) en zien alleen hun eigen doorgegeven
--    organisaties, de status en wat ze ermee verdiend hebben. Beheerders zetten de status en het bedrag.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.
BEGIN;

-- ===== Account type =====
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_partner boolean NOT NULL DEFAULT false;
REVOKE UPDATE (is_partner) ON public.profiles FROM anon, authenticated;

-- Members never switch is_partner themselves; a klantenzoeker never gets a birthdate and is never also
-- a parent or teacher. SECURITY INVOKER (the default), otherwise current_user is never 'authenticated'.
CREATE OR REPLACE FUNCTION public.guard_partner_profile()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon')
     AND coalesce(current_setting('cerita.become_partner', true), '') <> 'on' THEN
    IF TG_OP = 'INSERT' THEN NEW.is_partner := false; ELSE NEW.is_partner := OLD.is_partner; END IF;
  END IF;
  IF NEW.is_partner THEN
    NEW.birthdate := NULL;
    IF NEW.is_parent OR NEW.is_teacher THEN
      RAISE EXCEPTION 'Een klantenzoeker-account is geen ouder- of leraar-account. Maak een apart account aan.';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_partner_profile ON public.profiles;
CREATE TRIGGER guard_partner_profile BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_partner_profile();

-- ===== Applications (only admins read them) =====
CREATE TABLE IF NOT EXISTS public.partner_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  email text NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND char_length(email) <= 200),
  phone text CHECK (char_length(phone) <= 30),
  city text CHECK (char_length(city) <= 80),
  hours text CHECK (char_length(hours) <= 80),
  experience text CHECK (char_length(experience) <= 1000),
  motivation text NOT NULL CHECK (char_length(btrim(motivation)) BETWEEN 10 AND 1000),
  status text NOT NULL DEFAULT 'nieuw' CHECK (status IN ('nieuw', 'goedgekeurd', 'afgewezen')),
  code text UNIQUE,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS partner_applications_email ON public.partner_applications (lower(email));
ALTER TABLE public.partner_applications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.partner_applications FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.partner_applications TO authenticated;
GRANT ALL ON public.partner_applications TO service_role;
DROP POLICY IF EXISTS "admins read applications" ON public.partner_applications;
CREATE POLICY "admins read applications" ON public.partner_applications FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins decide applications" ON public.partner_applications;
CREATE POLICY "admins decide applications" ON public.partner_applications FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- The website's sign-up form (also without an account). At most 3 a day per e-mail address.
CREATE OR REPLACE FUNCTION public.apply_partner(
  _name text, _email text, _phone text, _city text, _hours text, _experience text, _motivation text,
  _adult boolean, _privacy boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT coalesce(_adult, false) THEN RAISE EXCEPTION 'Je moet 18 jaar of ouder zijn om klantenzoeker te worden.'; END IF;
  IF NOT coalesce(_privacy, false) THEN RAISE EXCEPTION 'Vink aan dat je de privacyverklaring hebt gelezen.'; END IF;
  IF (SELECT count(*) FROM public.partner_applications
       WHERE lower(email) = lower(btrim(_email)) AND created_at > now() - interval '1 day') >= 3 THEN
    RAISE EXCEPTION 'Je aanmelding is al binnen. We nemen zo snel mogelijk contact met je op.';
  END IF;
  INSERT INTO public.partner_applications (name, email, phone, city, hours, experience, motivation)
  VALUES (btrim(_name), lower(btrim(_email)), nullif(btrim(_phone), ''), nullif(btrim(_city), ''),
          nullif(btrim(_hours), ''), nullif(btrim(_experience), ''), btrim(_motivation));
END $$;
REVOKE ALL ON FUNCTION public.apply_partner(text, text, text, text, text, text, text, boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_partner(text, text, text, text, text, text, text, boolean, boolean) TO anon, authenticated;

-- ===== Klantenzoekers =====
CREATE TABLE IF NOT EXISTS public.partners (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  application_id uuid UNIQUE REFERENCES public.partner_applications(id) ON DELETE SET NULL,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.partners FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.partners TO authenticated;
GRANT ALL ON public.partners TO service_role;
DROP POLICY IF EXISTS "own partner row or admin" ON public.partners;
CREATE POLICY "own partner row or admin" ON public.partners FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins manage partners" ON public.partners;
CREATE POLICY "admins manage partners" ON public.partners FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.is_active_partner(_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.partners WHERE user_id = _user AND active)
$$;
REVOKE ALL ON FUNCTION public.is_active_partner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_partner(uuid) TO authenticated;

-- Turn this (new, birthdate-less) account into a klantenzoeker account with the code from the mail.
CREATE OR REPLACE FUNCTION public.become_partner(_code text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  plain text := upper(regexp_replace(coalesce(_code, ''), '[^A-Za-z0-9]', '', 'g'));
  app public.partner_applications%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND (birthdate IS NOT NULL OR is_parent OR is_teacher)) THEN
    RAISE EXCEPTION 'Dit account is al een jongeren-, ouder- of leraar-account. Maak voor het klantenzoeken een apart account aan.';
  END IF;
  IF length(plain) <> 8 THEN RAISE EXCEPTION 'Je code heeft 8 tekens, bijvoorbeeld KZ7P-2M9Q. Je vindt hem in de mail.'; END IF;
  SELECT * INTO app FROM public.partner_applications
   WHERE code = substr(plain, 1, 4) || '-' || substr(plain, 5, 4) AND status = 'goedgekeurd';
  IF NOT FOUND THEN RAISE EXCEPTION 'Deze code kennen we niet. Controleer hem nog eens in de mail.'; END IF;
  IF EXISTS (SELECT 1 FROM public.partners WHERE application_id = app.id AND user_id <> auth.uid()) THEN
    RAISE EXCEPTION 'Deze code is al gebruikt. Log in met het account waarmee je hem eerder invulde.';
  END IF;
  INSERT INTO public.partners (user_id, application_id, name) VALUES (auth.uid(), app.id, app.name)
    ON CONFLICT (user_id) DO NOTHING;
  PERFORM set_config('cerita.become_partner', 'on', true);
  UPDATE public.profiles SET is_partner = true WHERE id = auth.uid();
  PERFORM set_config('cerita.become_partner', '', true);
  RETURN app.name;
END $$;
REVOKE ALL ON FUNCTION public.become_partner(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.become_partner(text) TO authenticated;

-- ===== Organisations a klantenzoeker passes on =====
CREATE TABLE IF NOT EXISTS public.partner_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  organisation text NOT NULL CHECK (char_length(btrim(organisation)) BETWEEN 2 AND 120),
  org_type text NOT NULL CHECK (org_type IN ('po', 'vo', 'mbo', 'hbo', 'gemeente', 'jongerenwerk', 'zorg', 'anders')),
  city text NOT NULL CHECK (char_length(btrim(city)) BETWEEN 2 AND 80),
  contact_name text NOT NULL CHECK (char_length(btrim(contact_name)) BETWEEN 2 AND 80),
  contact_role text CHECK (char_length(contact_role) <= 80),
  contact_email text CHECK (char_length(contact_email) <= 200),
  contact_phone text CHECK (char_length(contact_phone) <= 30),
  appointment_at timestamptz,
  notes text CHECK (char_length(notes) <= 1000),
  status text NOT NULL DEFAULT 'nieuw'
    CHECK (status IN ('nieuw', 'afspraak', 'gesprek_gehad', 'licentie', 'geen_interesse', 'dubbel')),
  earned numeric(10, 2) CHECK (earned >= 0),
  paid_at timestamptz,
  admin_note text CHECK (char_length(admin_note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (contact_email IS NOT NULL OR contact_phone IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS partner_leads_partner ON public.partner_leads (partner_id, created_at DESC);
ALTER TABLE public.partner_leads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.partner_leads FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.partner_leads TO authenticated;
GRANT ALL ON public.partner_leads TO service_role;
DROP POLICY IF EXISTS "own leads or admin" ON public.partner_leads;
CREATE POLICY "own leads or admin" ON public.partner_leads FOR SELECT TO authenticated
  USING (partner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "active partners add leads" ON public.partner_leads;
CREATE POLICY "active partners add leads" ON public.partner_leads FOR INSERT TO authenticated
  WITH CHECK (partner_id = auth.uid() AND public.is_active_partner(auth.uid()));
DROP POLICY IF EXISTS "admins update leads" ON public.partner_leads;
CREATE POLICY "admins update leads" ON public.partner_leads FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- A new lead always starts as 'nieuw' without money, and an organisation is passed on only once
-- (unless it said no more than half a year ago), so nobody gets the commission for someone else's work.
CREATE OR REPLACE FUNCTION public.check_partner_lead()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'nieuw'; NEW.earned := NULL; NEW.paid_at := NULL; NEW.admin_note := NULL;
    IF EXISTS (
      SELECT 1 FROM public.partner_leads l
       WHERE lower(btrim(l.organisation)) = lower(btrim(NEW.organisation))
         AND lower(btrim(l.city)) = lower(btrim(NEW.city))
         AND NOT (l.status IN ('geen_interesse', 'dubbel') AND l.updated_at < now() - interval '6 months')
         AND l.status <> 'dubbel') THEN
      RAISE EXCEPTION 'Deze organisatie is al doorgegeven. Kies een andere organisatie.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS check_partner_lead ON public.partner_leads;
CREATE TRIGGER check_partner_lead BEFORE INSERT OR UPDATE ON public.partner_leads
  FOR EACH ROW EXECUTE FUNCTION public.check_partner_lead();

-- ===== Amounts (empty until the owner decides; then the portal shows them) =====
CREATE TABLE IF NOT EXISTS public.partner_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  per_appointment numeric(10, 2) CHECK (per_appointment >= 0),
  per_licence numeric(10, 2) CHECK (per_licence >= 0),
  licence_percent numeric(5, 2) CHECK (licence_percent BETWEEN 0 AND 100),
  payout_note text CHECK (char_length(payout_note) <= 1000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.partner_settings (id) VALUES (true) ON CONFLICT DO NOTHING;
ALTER TABLE public.partner_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.partner_settings FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.partner_settings TO authenticated;
DROP POLICY IF EXISTS "partners and admins read amounts" ON public.partner_settings;
CREATE POLICY "partners and admins read amounts" ON public.partner_settings FOR SELECT TO authenticated
  USING (public.is_active_partner(auth.uid()) OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins set amounts" ON public.partner_settings;
CREATE POLICY "admins set amounts" ON public.partner_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

COMMIT;
NOTIFY pgrst, 'reload schema';
