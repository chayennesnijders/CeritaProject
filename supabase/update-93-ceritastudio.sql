-- Update 93 (na update 92): CeritaStudio, het platform waar jongeren en kansen samenkomen.
--
-- Een gecontroleerde marktplaats (model C): organisaties plaatsen opdrachten, jongeren van 18 tot en met
-- 27 maken een profiel met hun aanbod, en CeritaStudio controleert alles eerst.
-- De gouden regel: zonder duidelijke link met jongeren komt niets op het platform (youth_goals + youth_link).
-- Studio-accounts zijn een eigen soort account (profiles.studio_role): geen geboortedatum in profiles, dus
-- nooit in de groepen, chats of profielen van de jongeren-app. Organisaties en jongeren chatten niet met
-- elkaar; contactgegevens komen pas vrij als CeritaStudio een match heeft bevestigd.
-- Regels en teksten: src/lib/studio.ts. Plak dit in Supabase → SQL Editor en klik Run. Je kunt het
-- veilig vaker draaien.

-- ===== Accounts =====
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS studio_role text CHECK (studio_role IN ('org', 'talent'));

-- Members cannot make themselves a studio account; only become_studio does. Must stay SECURITY INVOKER.
CREATE OR REPLACE FUNCTION public.guard_studio_profile()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon')
     AND coalesce(current_setting('cerita.become_studio', true), '') <> 'on' THEN
    IF TG_OP = 'INSERT' THEN NEW.studio_role := NULL; ELSE NEW.studio_role := OLD.studio_role; END IF;
  END IF;
  IF NEW.studio_role IS NOT NULL THEN
    NEW.birthdate := NULL;
    IF NEW.is_parent OR NEW.is_teacher OR NEW.is_partner THEN
      RAISE EXCEPTION 'Een CeritaStudio-account is geen ouder-, leraar- of klantenzoeker-account. Maak een apart account aan.';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_studio_profile ON public.profiles;
CREATE TRIGGER guard_studio_profile BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_studio_profile();

CREATE TABLE IF NOT EXISTS public.studio_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  open_categories text[] NOT NULL DEFAULT ARRAY['creators', 'panel', 'werk', 'ambassadeurs', 'gastlessen', 'aanbod']
    CHECK (open_categories <@ ARRAY['creators', 'panel', 'werk', 'ambassadeurs', 'gastlessen', 'aanbod']),
  fee_percent numeric(5, 2) NOT NULL DEFAULT 15 CHECK (fee_percent BETWEEN 0 AND 50),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.studio_settings (id) VALUES (true) ON CONFLICT DO NOTHING;
ALTER TABLE public.studio_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.studio_settings TO authenticated;
GRANT SELECT ON public.studio_settings TO anon;
DROP POLICY IF EXISTS "everyone reads studio settings" ON public.studio_settings;
CREATE POLICY "everyone reads studio settings" ON public.studio_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "admins change studio settings" ON public.studio_settings;
CREATE POLICY "admins change studio settings" ON public.studio_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE IF NOT EXISTS public.studio_orgs (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 120),
  kind text NOT NULL DEFAULT 'bedrijf'
    CHECK (kind IN ('bedrijf', 'bureau', 'school', 'gemeente', 'maatschappelijk', 'sport', 'creator', 'anders')),
  city text NOT NULL DEFAULT '' CHECK (length(city) <= 80),
  province text CHECK (length(province) <= 40),
  website text CHECK (website IS NULL OR website ~ '^https://[^ ]+\.[^ ]+$'),
  about text NOT NULL DEFAULT '' CHECK (length(about) <= 2000),
  youth_goals text[] NOT NULL DEFAULT '{}'
    CHECK (youth_goals <@ ARRAY['kansen', 'ontwikkelen', 'stem', 'zichtbaar', 'leefwereld', 'anders']),
  youth_link text NOT NULL DEFAULT '' CHECK (length(youth_link) <= 1500),
  phone text CHECK (length(phone) <= 30),
  rules_ok boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'concept'
    CHECK (status IN ('concept', 'wacht', 'info', 'goedgekeurd', 'afgekeurd', 'geblokkeerd')),
  admin_note text CHECK (length(admin_note) <= 1000),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.studio_talents (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 2 AND 60),
  birthdate date NOT NULL,
  city text NOT NULL DEFAULT '' CHECK (length(city) <= 80),
  province text CHECK (length(province) <= 40),
  travel text NOT NULL DEFAULT 'online' CHECK (travel IN ('online', 'regio', 'nl')),
  categories text[] NOT NULL DEFAULT '{}'
    CHECK (categories <@ ARRAY['creators', 'panel', 'werk', 'ambassadeurs', 'gastlessen', 'aanbod']),
  skills text[] NOT NULL DEFAULT '{}' CHECK (cardinality(skills) <= 15),
  about text NOT NULL DEFAULT '' CHECK (length(about) <= 1500),
  experience text NOT NULL DEFAULT '' CHECK (length(experience) <= 1500),
  availability text NOT NULL DEFAULT '' CHECK (length(availability) <= 200),
  rate_wish text NOT NULL DEFAULT '' CHECK (length(rate_wish) <= 120),
  portfolio text[] NOT NULL DEFAULT '{}' CHECK (cardinality(portfolio) <= 5),
  phone text CHECK (length(phone) <= 30),
  visible boolean NOT NULL DEFAULT true,
  rules_ok boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'concept'
    CHECK (status IN ('concept', 'wacht', 'info', 'goedgekeurd', 'afgekeurd', 'geblokkeerd')),
  admin_note text CHECK (length(admin_note) <= 1000),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Turn this new, birthdate-less account into an organisation or a young person (18 to 27) on CeritaStudio.
CREATE OR REPLACE FUNCTION public.become_studio(_role text, _name text, _birthdate date DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  age int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
  IF _role NOT IN ('org', 'talent') THEN RAISE EXCEPTION 'Kies: organisatie of jongere.'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid()
              AND (birthdate IS NOT NULL OR is_parent OR is_teacher OR is_partner
                   OR (studio_role IS NOT NULL AND studio_role <> _role))) THEN
    RAISE EXCEPTION 'Dit account is al een ander soort account. Maak voor CeritaStudio een apart account aan.';
  END IF;
  IF length(btrim(coalesce(_name, ''))) < 2 THEN RAISE EXCEPTION 'Vul een naam in.'; END IF;
  IF _role = 'talent' THEN
    IF _birthdate IS NULL THEN RAISE EXCEPTION 'Vul je geboortedatum in.'; END IF;
    age := extract(year FROM age(current_date, _birthdate))::int;
    IF age < 18 THEN RAISE EXCEPTION 'CeritaStudio is nu nog voor jongeren van 18 jaar en ouder.'; END IF;
    IF age > 27 THEN RAISE EXCEPTION 'CeritaStudio is voor jongeren tot en met 27 jaar.'; END IF;
    INSERT INTO public.studio_talents (user_id, display_name, birthdate) VALUES (auth.uid(), left(btrim(_name), 60), _birthdate)
      ON CONFLICT (user_id) DO NOTHING;
  ELSE
    INSERT INTO public.studio_orgs (user_id, name) VALUES (auth.uid(), left(btrim(_name), 120))
      ON CONFLICT (user_id) DO NOTHING;
  END IF;
  PERFORM set_config('cerita.become_studio', 'on', true);
  UPDATE public.profiles SET studio_role = _role WHERE id = auth.uid();
  PERFORM set_config('cerita.become_studio', '', true);
  RETURN _role;
END $$;
REVOKE ALL ON FUNCTION public.become_studio(text, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.become_studio(text, text, date) TO authenticated;

-- An approved organisation or young person (blocked or waiting ones can do nothing on the market yet).
CREATE OR REPLACE FUNCTION public.studio_ok(_user uuid, _role text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE _role
    WHEN 'org' THEN EXISTS (SELECT 1 FROM public.studio_orgs WHERE user_id = _user AND status = 'goedgekeurd')
    WHEN 'talent' THEN EXISTS (SELECT 1 FROM public.studio_talents WHERE user_id = _user AND status = 'goedgekeurd')
    ELSE false END
$$;
GRANT EXECUTE ON FUNCTION public.studio_ok(uuid, text) TO authenticated;

-- Owners edit their own profile; status and the review stay with CeritaStudio. Sending in checks the
-- golden rule; changing an approved profile sends it back for a check. SECURITY INVOKER on purpose.
CREATE OR REPLACE FUNCTION public.guard_studio_org()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') OR public.has_role(auth.uid(), 'admin') THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;
  IF OLD.status = 'geblokkeerd' THEN RAISE EXCEPTION 'Je account is geblokkeerd. Neem contact op met CeritaStudio.'; END IF;
  NEW.admin_note := OLD.admin_note;
  NEW.reviewed_at := OLD.reviewed_at;
  NEW.user_id := OLD.user_id;
  IF NEW.status NOT IN (OLD.status, 'wacht') THEN NEW.status := OLD.status; END IF;
  IF OLD.status = 'goedgekeurd' AND NEW.status = 'goedgekeurd'
     AND (NEW.name, NEW.kind, NEW.about, NEW.youth_goals, NEW.youth_link, NEW.website)
         IS DISTINCT FROM (OLD.name, OLD.kind, OLD.about, OLD.youth_goals, OLD.youth_link, OLD.website) THEN
    NEW.status := 'wacht';
  END IF;
  IF NEW.status = 'wacht' THEN
    IF length(btrim(NEW.city)) < 2 THEN RAISE EXCEPTION 'Vul je plaats in.'; END IF;
    IF length(btrim(NEW.about)) < 20 THEN RAISE EXCEPTION 'Vertel in een paar zinnen wat je organisatie doet.'; END IF;
    IF cardinality(NEW.youth_goals) = 0 THEN RAISE EXCEPTION 'Kies wat je met jongeren wilt bereiken.'; END IF;
    IF length(btrim(NEW.youth_link)) < 40 THEN RAISE EXCEPTION 'Leg uit hoe je jongeren betrekt (minstens 40 tekens).'; END IF;
    IF NOT NEW.rules_ok THEN RAISE EXCEPTION 'Lees de regels en vink aan dat je ze volgt.'; END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_studio_org ON public.studio_orgs;
CREATE TRIGGER guard_studio_org BEFORE UPDATE ON public.studio_orgs
  FOR EACH ROW EXECUTE FUNCTION public.guard_studio_org();

CREATE OR REPLACE FUNCTION public.guard_studio_talent()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') OR public.has_role(auth.uid(), 'admin') THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;
  IF OLD.status = 'geblokkeerd' THEN RAISE EXCEPTION 'Je account is geblokkeerd. Neem contact op met CeritaStudio.'; END IF;
  NEW.admin_note := OLD.admin_note;
  NEW.reviewed_at := OLD.reviewed_at;
  NEW.user_id := OLD.user_id;
  NEW.birthdate := OLD.birthdate;
  IF NEW.status NOT IN (OLD.status, 'wacht') THEN NEW.status := OLD.status; END IF;
  IF OLD.status = 'goedgekeurd' AND NEW.status = 'goedgekeurd'
     AND (NEW.display_name, NEW.about, NEW.experience, NEW.skills, NEW.portfolio, NEW.categories)
         IS DISTINCT FROM (OLD.display_name, OLD.about, OLD.experience, OLD.skills, OLD.portfolio, OLD.categories) THEN
    NEW.status := 'wacht';
  END IF;
  IF NEW.status = 'wacht' THEN
    IF length(btrim(NEW.city)) < 2 THEN RAISE EXCEPTION 'Vul je woonplaats in.'; END IF;
    IF NEW.travel <> 'online' AND NEW.province IS NULL THEN RAISE EXCEPTION 'Kies je provincie.'; END IF;
    IF cardinality(NEW.categories) = 0 THEN RAISE EXCEPTION 'Kies minstens één soort opdracht.'; END IF;
    IF cardinality(NEW.skills) = 0 THEN RAISE EXCEPTION 'Noem minstens één ding dat je kunt.'; END IF;
    IF length(btrim(NEW.about)) < 20 THEN RAISE EXCEPTION 'Vertel in een paar zinnen wie je bent en wat je zoekt.'; END IF;
    IF length(btrim(NEW.availability)) < 3 THEN RAISE EXCEPTION 'Vul je beschikbaarheid in.'; END IF;
    IF EXISTS (SELECT 1 FROM unnest(NEW.portfolio) u WHERE u !~ '^https://[^ ]+\.[^ ]+$') THEN
      RAISE EXCEPTION 'Voorbeelden van je werk moeten links zijn die beginnen met https://';
    END IF;
    IF NOT NEW.rules_ok THEN RAISE EXCEPTION 'Lees de regels en vink aan dat je ze volgt.'; END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_studio_talent ON public.studio_talents;
CREATE TRIGGER guard_studio_talent BEFORE UPDATE ON public.studio_talents
  FOR EACH ROW EXECUTE FUNCTION public.guard_studio_talent();

ALTER TABLE public.studio_orgs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_talents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.studio_orgs, public.studio_talents FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.studio_orgs, public.studio_talents TO authenticated;
GRANT ALL ON public.studio_orgs, public.studio_talents TO service_role;
DROP POLICY IF EXISTS "own studio org or admin" ON public.studio_orgs;
CREATE POLICY "own studio org or admin" ON public.studio_orgs FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "own studio org edits" ON public.studio_orgs;
CREATE POLICY "own studio org edits" ON public.studio_orgs FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "own studio talent or admin" ON public.studio_talents;
CREATE POLICY "own studio talent or admin" ON public.studio_talents FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "own studio talent edits" ON public.studio_talents;
CREATE POLICY "own studio talent edits" ON public.studio_talents FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- ===== Opdrachten =====
CREATE TABLE IF NOT EXISTS public.studio_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.studio_orgs(user_id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('creators', 'panel', 'werk', 'ambassadeurs', 'gastlessen')),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 5 AND 120),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 3000),
  tasks text NOT NULL DEFAULT '' CHECK (length(tasks) <= 2000),
  for_whom text NOT NULL DEFAULT '' CHECK (length(for_whom) <= 500),
  where_mode text NOT NULL DEFAULT 'online' CHECK (where_mode IN ('online', 'locatie', 'beide')),
  city text NOT NULL DEFAULT '' CHECK (length(city) <= 80),
  province text CHECK (length(province) <= 40),
  starts_on date,
  ends_on date CHECK (ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on),
  spots int NOT NULL DEFAULT 1 CHECK (spots BETWEEN 1 AND 50),
  -- The organisation chooses which ages it needs, within what CeritaStudio allows (18 to 27 for now).
  min_age int NOT NULL DEFAULT 18 CHECK (min_age BETWEEN 18 AND 27),
  max_age int NOT NULL DEFAULT 27 CHECK (max_age BETWEEN 18 AND 27),
  pay_type text NOT NULL DEFAULT 'geld' CHECK (pay_type IN ('geld', 'product', 'combinatie')),
  pay_amount numeric(10, 2) CHECK (pay_amount >= 0),
  pay_note text NOT NULL DEFAULT '' CHECK (length(pay_note) <= 300),
  skills text[] NOT NULL DEFAULT '{}' CHECK (cardinality(skills) <= 15),
  youth_goals text[] NOT NULL DEFAULT '{}'
    CHECK (youth_goals <@ ARRAY['kansen', 'ontwikkelen', 'stem', 'zichtbaar', 'leefwereld', 'anders']),
  youth_link text NOT NULL DEFAULT '' CHECK (length(youth_link) <= 1500),
  status text NOT NULL DEFAULT 'concept' CHECK (status IN ('concept', 'wacht', 'info', 'open', 'afgekeurd', 'gesloten')),
  admin_note text CHECK (length(admin_note) <= 1000),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.studio_listings ADD COLUMN IF NOT EXISTS min_age int NOT NULL DEFAULT 18 CHECK (min_age BETWEEN 18 AND 27);
ALTER TABLE public.studio_listings ADD COLUMN IF NOT EXISTS max_age int NOT NULL DEFAULT 27 CHECK (max_age BETWEEN 18 AND 27);
ALTER TABLE public.studio_listings DROP CONSTRAINT IF EXISTS studio_listings_age_order;
ALTER TABLE public.studio_listings ADD CONSTRAINT studio_listings_age_order CHECK (min_age <= max_age);
CREATE INDEX IF NOT EXISTS studio_listings_org ON public.studio_listings (org_id);
CREATE INDEX IF NOT EXISTS studio_listings_status ON public.studio_listings (status);

-- Only an approved organisation posts. Sending in checks the opdracht (paid, golden rule, open category);
-- changing an open opdracht sends it back for a check; the organisation may close it. SECURITY INVOKER.
CREATE OR REPLACE FUNCTION public.guard_studio_listing()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  cats text[];
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') OR public.has_role(auth.uid(), 'admin') THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;
  IF NOT public.studio_ok(auth.uid(), 'org') THEN
    RAISE EXCEPTION 'Je kunt opdrachten plaatsen zodra CeritaStudio je organisatie heeft goedgekeurd.';
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.org_id := auth.uid();
    NEW.admin_note := NULL; NEW.reviewed_at := NULL;
    IF NEW.status NOT IN ('concept', 'wacht') THEN NEW.status := 'concept'; END IF;
  ELSE
    NEW.org_id := OLD.org_id; NEW.admin_note := OLD.admin_note; NEW.reviewed_at := OLD.reviewed_at;
    IF OLD.status = 'gesloten' AND NEW.status <> 'gesloten' THEN NEW.status := 'gesloten'; END IF;
    IF NEW.status NOT IN (OLD.status, 'wacht', 'gesloten', 'concept') THEN NEW.status := OLD.status; END IF;
    IF OLD.status = 'open' AND NEW.status = 'open'
       AND (NEW.category, NEW.title, NEW.description, NEW.tasks, NEW.pay_type, NEW.pay_amount, NEW.pay_note,
            NEW.youth_goals, NEW.youth_link, NEW.where_mode, NEW.city)
           IS DISTINCT FROM (OLD.category, OLD.title, OLD.description, OLD.tasks, OLD.pay_type, OLD.pay_amount,
            OLD.pay_note, OLD.youth_goals, OLD.youth_link, OLD.where_mode, OLD.city) THEN
      NEW.status := 'wacht';
    END IF;
  END IF;
  IF NEW.status = 'wacht' THEN
    SELECT open_categories INTO cats FROM public.studio_settings LIMIT 1;
    IF NOT (NEW.category = ANY (coalesce(cats, '{}'))) THEN RAISE EXCEPTION 'Deze soort opdracht staat nu niet open.'; END IF;
    IF length(btrim(NEW.description)) < 30 THEN RAISE EXCEPTION 'Beschrijf wat je zoekt (minstens een paar zinnen).'; END IF;
    IF length(btrim(NEW.tasks)) < 10 THEN RAISE EXCEPTION 'Schrijf op wat iemand gaat doen.'; END IF;
    IF NEW.where_mode <> 'online' AND (length(btrim(NEW.city)) < 2 OR NEW.province IS NULL) THEN
      RAISE EXCEPTION 'Vul de plaats en provincie in.';
    END IF;
    IF NEW.pay_type <> 'product' AND coalesce(NEW.pay_amount, 0) <= 0 THEN
      RAISE EXCEPTION 'Vul het bedrag in. Jongeren werken bij CeritaStudio nooit gratis.';
    END IF;
    IF NEW.pay_type <> 'geld' AND length(btrim(NEW.pay_note)) < 5 THEN
      RAISE EXCEPTION 'Schrijf op welk product of welke dienst je geeft.';
    END IF;
    IF cardinality(NEW.youth_goals) = 0 THEN RAISE EXCEPTION 'Kies wat deze opdracht jongeren oplevert.'; END IF;
    IF length(btrim(NEW.youth_link)) < 40 THEN RAISE EXCEPTION 'Leg uit wat de link met jongeren is (minstens 40 tekens).'; END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_studio_listing ON public.studio_listings;
CREATE TRIGGER guard_studio_listing BEFORE INSERT OR UPDATE ON public.studio_listings
  FOR EACH ROW EXECUTE FUNCTION public.guard_studio_listing();

ALTER TABLE public.studio_listings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.studio_listings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.studio_listings TO authenticated;
GRANT ALL ON public.studio_listings TO service_role;
DROP POLICY IF EXISTS "own studio listings or admin" ON public.studio_listings;
CREATE POLICY "own studio listings or admin" ON public.studio_listings FOR SELECT TO authenticated
  USING (org_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "approved orgs add listings" ON public.studio_listings;
CREATE POLICY "approved orgs add listings" ON public.studio_listings FOR INSERT TO authenticated
  WITH CHECK ((org_id = auth.uid() AND public.studio_ok(auth.uid(), 'org')) OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "own studio listings edit" ON public.studio_listings;
CREATE POLICY "own studio listings edit" ON public.studio_listings FOR UPDATE TO authenticated
  USING (org_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (org_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- ===== Reacties, uitnodigingen en matches =====
CREATE TABLE IF NOT EXISTS public.studio_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.studio_listings(id) ON DELETE CASCADE,
  talent_id uuid NOT NULL REFERENCES public.studio_talents(user_id) ON DELETE CASCADE,
  motivation text NOT NULL CHECK (length(btrim(motivation)) BETWEEN 20 AND 1500),
  examples text[] NOT NULL DEFAULT '{}' CHECK (cardinality(examples) <= 5),
  share_ok boolean NOT NULL CHECK (share_ok),
  status text NOT NULL DEFAULT 'nieuw' CHECK (status IN ('nieuw', 'gekozen', 'afgewezen', 'ingetrokken')),
  org_note text CHECK (length(org_note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, talent_id)
);
CREATE TABLE IF NOT EXISTS public.studio_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.studio_listings(id) ON DELETE CASCADE,
  talent_id uuid NOT NULL REFERENCES public.studio_talents(user_id) ON DELETE CASCADE,
  message text NOT NULL DEFAULT '' CHECK (length(message) <= 500),
  status text NOT NULL DEFAULT 'nieuw' CHECK (status IN ('nieuw', 'gereageerd', 'nee')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, talent_id)
);
CREATE TABLE IF NOT EXISTS public.studio_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL UNIQUE REFERENCES public.studio_applications(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.studio_listings(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES public.studio_orgs(user_id) ON DELETE CASCADE,
  talent_id uuid NOT NULL REFERENCES public.studio_talents(user_id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'voorgesteld' CHECK (status IN ('voorgesteld', 'bevestigd', 'afgerond', 'geannuleerd')),
  agreed_amount numeric(10, 2) CHECK (agreed_amount >= 0),
  fee_percent numeric(5, 2),
  fee_amount numeric(10, 2),
  org_paid_at timestamptz,
  talent_paid_at timestamptz,
  admin_note text CHECK (length(admin_note) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.studio_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('listing', 'org', 'talent', 'match')),
  target_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('geen_jongerenlink', 'oneerlijk', 'onveilig', 'privacy', 'anders')),
  details text NOT NULL DEFAULT '' CHECK (length(details) <= 1000),
  status text NOT NULL DEFAULT 'nieuw' CHECK (status IN ('nieuw', 'afgehandeld')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- The fee follows the agreed amount and the fee percentage (set when CeritaStudio confirms).
CREATE OR REPLACE FUNCTION public.studio_match_fee()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.fee_amount := CASE WHEN NEW.agreed_amount IS NOT NULL AND NEW.fee_percent IS NOT NULL
                         THEN round(NEW.agreed_amount * NEW.fee_percent / 100, 2) END;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS studio_match_fee ON public.studio_matches;
CREATE TRIGGER studio_match_fee BEFORE INSERT OR UPDATE ON public.studio_matches
  FOR EACH ROW EXECUTE FUNCTION public.studio_match_fee();

ALTER TABLE public.studio_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.studio_applications, public.studio_invites, public.studio_matches, public.studio_reports FROM anon, authenticated;
GRANT SELECT ON public.studio_applications, public.studio_invites, public.studio_matches, public.studio_reports TO authenticated;
GRANT UPDATE ON public.studio_matches, public.studio_reports TO authenticated;
GRANT ALL ON public.studio_applications, public.studio_invites, public.studio_matches, public.studio_reports TO service_role;
DROP POLICY IF EXISTS "own studio applications or admin" ON public.studio_applications;
CREATE POLICY "own studio applications or admin" ON public.studio_applications FOR SELECT TO authenticated
  USING (talent_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "own studio invites or admin" ON public.studio_invites;
CREATE POLICY "own studio invites or admin" ON public.studio_invites FOR SELECT TO authenticated
  USING (talent_id = auth.uid() OR public.has_role(auth.uid(), 'admin')
         OR EXISTS (SELECT 1 FROM public.studio_listings l WHERE l.id = listing_id AND l.org_id = auth.uid()));
DROP POLICY IF EXISTS "admins see studio matches" ON public.studio_matches;
CREATE POLICY "admins see studio matches" ON public.studio_matches FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins change studio matches" ON public.studio_matches;
CREATE POLICY "admins change studio matches" ON public.studio_matches FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins see studio reports" ON public.studio_reports;
CREATE POLICY "admins see studio reports" ON public.studio_reports FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins change studio reports" ON public.studio_reports;
CREATE POLICY "admins change studio reports" ON public.studio_reports FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ===== Wat jongeren zien =====
CREATE OR REPLACE FUNCTION public.studio_age(_user uuid)
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT extract(year FROM age(current_date, birthdate))::int FROM public.studio_talents WHERE user_id = _user
$$;
REVOKE ALL ON FUNCTION public.studio_age(uuid) FROM PUBLIC, anon, authenticated;

-- Open opdrachten for an approved young person, with who posts them (transparency) and their own reaction.
DROP FUNCTION IF EXISTS public.studio_open_listings();
CREATE OR REPLACE FUNCTION public.studio_open_listings()
RETURNS TABLE (
  id uuid, category text, title text, description text, tasks text, for_whom text, where_mode text,
  city text, province text, starts_on date, ends_on date, spots int, pay_type text, pay_amount numeric,
  pay_note text, skills text[], youth_goals text[], youth_link text, created_at timestamptz,
  min_age int, max_age int, org_name text, org_kind text, org_city text, org_website text,
  my_status text, invited boolean, invite_id uuid, invite_message text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  IF NOT public.studio_ok(auth.uid(), 'talent') THEN RETURN; END IF;
  RETURN QUERY
  SELECT l.id, l.category, l.title, l.description, l.tasks, l.for_whom, l.where_mode, l.city, l.province,
         l.starts_on, l.ends_on, l.spots, l.pay_type, l.pay_amount, l.pay_note, l.skills, l.youth_goals,
         l.youth_link, l.created_at, l.min_age, l.max_age, o.name, o.kind, o.city, o.website,
         a.status, i.id IS NOT NULL AND i.status = 'nieuw', i.id, i.message
    FROM public.studio_listings l
    JOIN public.studio_orgs o ON o.user_id = l.org_id AND o.status = 'goedgekeurd'
    LEFT JOIN public.studio_applications a ON a.listing_id = l.id AND a.talent_id = auth.uid()
    LEFT JOIN public.studio_invites i ON i.listing_id = l.id AND i.talent_id = auth.uid()
   WHERE l.status = 'open'
     AND public.studio_age(auth.uid()) BETWEEN l.min_age AND l.max_age
     AND (SELECT st.open_categories FROM public.studio_settings st LIMIT 1) @> ARRAY[l.category]
   ORDER BY (i.id IS NOT NULL AND i.status = 'nieuw') DESC, l.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.studio_open_listings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_open_listings() TO authenticated;

-- React to an open opdracht. The young person has seen what is shared and agreed (share_ok).
CREATE OR REPLACE FUNCTION public.studio_apply(_listing uuid, _motivation text, _examples text[], _share_ok boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  aid uuid;
BEGIN
  IF NOT public.studio_ok(auth.uid(), 'talent') THEN
    RAISE EXCEPTION 'Je kunt reageren zodra CeritaStudio je profiel heeft goedgekeurd.';
  END IF;
  IF NOT coalesce(_share_ok, false) THEN RAISE EXCEPTION 'Vink aan dat je weet welke gegevens de organisatie ziet.'; END IF;
  IF length(btrim(coalesce(_motivation, ''))) < 20 THEN RAISE EXCEPTION 'Schrijf in een paar zinnen waarom je dit wilt doen.'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(coalesce(_examples, '{}')) u WHERE u !~ '^https://[^ ]+\.[^ ]+$') THEN
    RAISE EXCEPTION 'Voorbeelden moeten links zijn die beginnen met https://';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.studio_listings WHERE id = _listing AND status = 'open') THEN
    RAISE EXCEPTION 'Deze opdracht staat niet (meer) open.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.studio_listings
                  WHERE id = _listing AND public.studio_age(auth.uid()) BETWEEN min_age AND max_age) THEN
    RAISE EXCEPTION 'Deze opdracht is voor een andere leeftijd.';
  END IF;
  INSERT INTO public.studio_applications (listing_id, talent_id, motivation, examples, share_ok)
  VALUES (_listing, auth.uid(), left(btrim(_motivation), 1500), coalesce(_examples[1:5], '{}'), true)
  ON CONFLICT (listing_id, talent_id) DO UPDATE SET
    motivation = EXCLUDED.motivation, examples = EXCLUDED.examples, status = 'nieuw', updated_at = now()
    WHERE studio_applications.status = 'ingetrokken'
  RETURNING id INTO aid;
  IF aid IS NULL THEN RAISE EXCEPTION 'Je hebt al op deze opdracht gereageerd.'; END IF;
  UPDATE public.studio_invites SET status = 'gereageerd' WHERE listing_id = _listing AND talent_id = auth.uid();
  RETURN aid;
END $$;
REVOKE ALL ON FUNCTION public.studio_apply(uuid, text, text[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_apply(uuid, text, text[], boolean) TO authenticated;

-- My reactions, with the opdracht's title and who posted it, also once it is closed.
CREATE OR REPLACE FUNCTION public.my_studio_applications()
RETURNS TABLE (id uuid, status text, created_at timestamptz, listing_id uuid, listing_title text,
               listing_status text, category text, org_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  SELECT a.id, a.status, a.created_at, l.id, l.title, l.status, l.category, o.name
    FROM public.studio_applications a
    JOIN public.studio_listings l ON l.id = a.listing_id
    JOIN public.studio_orgs o ON o.user_id = l.org_id
   WHERE a.talent_id = auth.uid()
   ORDER BY a.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.my_studio_applications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_studio_applications() TO authenticated;

CREATE OR REPLACE FUNCTION public.studio_withdraw(_application uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.studio_applications SET status = 'ingetrokken', updated_at = now()
   WHERE id = _application AND talent_id = auth.uid() AND status = 'nieuw';
  IF NOT FOUND THEN RAISE EXCEPTION 'Deze reactie kun je niet meer intrekken.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.studio_withdraw(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_withdraw(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.studio_decline_invite(_invite uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.studio_invites SET status = 'nee' WHERE id = _invite AND talent_id = auth.uid() AND status = 'nieuw';
END $$;
REVOKE ALL ON FUNCTION public.studio_decline_invite(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_decline_invite(uuid) TO authenticated;

-- ===== Wat organisaties zien =====
-- Approved, visible young people for an approved organisation: what they filled in for the market, their
-- age (never the birthdate) and never their contact details.
CREATE OR REPLACE FUNCTION public.studio_talent_cards()
RETURNS TABLE (
  user_id uuid, display_name text, age int, city text, province text, travel text, categories text[],
  skills text[], about text, experience text, availability text, rate_wish text, portfolio text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  IF NOT public.studio_ok(auth.uid(), 'org') THEN RETURN; END IF;
  RETURN QUERY
  SELECT t.user_id, t.display_name, extract(year FROM age(current_date, t.birthdate))::int, t.city, t.province,
         t.travel, t.categories, t.skills, t.about, t.experience, t.availability, t.rate_wish, t.portfolio
    FROM public.studio_talents t
   WHERE t.status = 'goedgekeurd' AND t.visible
   ORDER BY t.updated_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.studio_talent_cards() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_talent_cards() TO authenticated;

-- Invite a young person to react to one of your own open opdrachten.
CREATE OR REPLACE FUNCTION public.studio_invite(_listing uuid, _talent uuid, _message text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.studio_ok(auth.uid(), 'org') THEN RAISE EXCEPTION 'Je organisatie is nog niet goedgekeurd.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.studio_listings WHERE id = _listing AND org_id = auth.uid() AND status = 'open') THEN
    RAISE EXCEPTION 'Je kunt alleen uitnodigen voor je eigen opdracht die openstaat.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.studio_talents WHERE user_id = _talent AND status = 'goedgekeurd' AND visible) THEN
    RAISE EXCEPTION 'Deze jongere is niet (meer) te vinden.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.studio_listings
                  WHERE id = _listing AND public.studio_age(_talent) BETWEEN min_age AND max_age) THEN
    RAISE EXCEPTION 'Deze jongere past niet bij de leeftijd van je opdracht.';
  END IF;
  IF (SELECT count(*) FROM public.studio_invites i JOIN public.studio_listings l ON l.id = i.listing_id
       WHERE l.org_id = auth.uid() AND i.created_at > now() - interval '1 day') >= 20 THEN
    RAISE EXCEPTION 'Je hebt vandaag al 20 uitnodigingen gestuurd. Morgen kan het weer.';
  END IF;
  INSERT INTO public.studio_invites (listing_id, talent_id, message)
  VALUES (_listing, _talent, left(btrim(coalesce(_message, '')), 500))
  ON CONFLICT (listing_id, talent_id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.studio_invite(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_invite(uuid, uuid, text) TO authenticated;

-- Who reacted to one of your own opdrachten, with what they agreed to share.
CREATE OR REPLACE FUNCTION public.studio_applicants(_listing uuid)
RETURNS TABLE (
  id uuid, status text, motivation text, examples text[], created_at timestamptz,
  talent_id uuid, display_name text, age int, city text, province text, travel text, categories text[],
  skills text[], about text, experience text, availability text, rate_wish text, portfolio text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.studio_listings WHERE id = _listing AND org_id = auth.uid()) THEN RETURN; END IF;
  RETURN QUERY
  SELECT a.id, a.status, a.motivation, a.examples, a.created_at, t.user_id, t.display_name,
         extract(year FROM age(current_date, t.birthdate))::int, t.city, t.province, t.travel, t.categories,
         t.skills, t.about, t.experience, t.availability, t.rate_wish, t.portfolio
    FROM public.studio_applications a
    JOIN public.studio_talents t ON t.user_id = a.talent_id
   WHERE a.listing_id = _listing AND a.status <> 'ingetrokken'
   ORDER BY a.created_at;
END $$;
REVOKE ALL ON FUNCTION public.studio_applicants(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_applicants(uuid) TO authenticated;

-- The organisation chooses (or not). Choosing proposes a match that CeritaStudio confirms.
CREATE OR REPLACE FUNCTION public.studio_decide(_application uuid, _choose boolean, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a public.studio_applications%ROWTYPE;
  l public.studio_listings%ROWTYPE;
BEGIN
  SELECT * INTO a FROM public.studio_applications WHERE id = _application FOR UPDATE;
  SELECT * INTO l FROM public.studio_listings WHERE id = a.listing_id;
  IF NOT FOUND OR l.org_id IS DISTINCT FROM auth.uid() OR NOT public.studio_ok(auth.uid(), 'org') THEN
    RAISE EXCEPTION 'Deze reactie hoort niet bij jouw opdracht.';
  END IF;
  IF a.status <> 'nieuw' THEN RAISE EXCEPTION 'Je hebt over deze reactie al besloten.'; END IF;
  IF _choose THEN
    IF (SELECT count(*) FROM public.studio_matches WHERE listing_id = l.id AND status <> 'geannuleerd') >= l.spots THEN
      RAISE EXCEPTION 'Je hebt al % jongere(n) gekozen, zoveel plekken heeft deze opdracht.', l.spots;
    END IF;
    UPDATE public.studio_applications SET status = 'gekozen', org_note = left(btrim(coalesce(_note, '')), 500), updated_at = now()
     WHERE id = _application;
    INSERT INTO public.studio_matches (application_id, listing_id, org_id, talent_id, agreed_amount)
    VALUES (_application, l.id, l.org_id, a.talent_id, CASE WHEN l.pay_type <> 'product' THEN l.pay_amount END);
  ELSE
    UPDATE public.studio_applications SET status = 'afgewezen', org_note = left(btrim(coalesce(_note, '')), 500), updated_at = now()
     WHERE id = _application;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.studio_decide(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_decide(uuid, boolean, text) TO authenticated;

-- My matches, for both sides. The other side's e-mail and phone only once CeritaStudio confirmed it.
CREATE OR REPLACE FUNCTION public.my_studio_matches()
RETURNS TABLE (
  id uuid, status text, listing_id uuid, listing_title text, category text, created_at timestamptz,
  other_name text, other_email text, other_phone text, agreed_amount numeric, admin_note text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  SELECT m.id, m.status, m.listing_id, l.title, l.category, m.created_at,
         CASE WHEN m.org_id = auth.uid() THEN t.display_name ELSE o.name END,
         CASE WHEN m.status IN ('bevestigd', 'afgerond')
              THEN (SELECT u.email::text FROM auth.users u WHERE u.id = CASE WHEN m.org_id = auth.uid() THEN m.talent_id ELSE m.org_id END) END,
         CASE WHEN m.status IN ('bevestigd', 'afgerond')
              THEN CASE WHEN m.org_id = auth.uid() THEN t.phone ELSE o.phone END END,
         m.agreed_amount, m.admin_note
    FROM public.studio_matches m
    JOIN public.studio_listings l ON l.id = m.listing_id
    JOIN public.studio_orgs o ON o.user_id = m.org_id
    JOIN public.studio_talents t ON t.user_id = m.talent_id
   WHERE m.org_id = auth.uid() OR m.talent_id = auth.uid()
   ORDER BY m.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.my_studio_matches() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_studio_matches() TO authenticated;

-- Report a listing, organisation, young person or match. Always reaches CeritaStudio.
CREATE OR REPLACE FUNCTION public.studio_report(_type text, _target uuid, _reason text, _details text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
  IF (SELECT count(*) FROM public.studio_reports WHERE reporter = auth.uid() AND created_at > now() - interval '1 day') >= 10 THEN
    RAISE EXCEPTION 'Je hebt vandaag al veel gemeld. Neem contact op met CeritaStudio.';
  END IF;
  INSERT INTO public.studio_reports (reporter, target_type, target_id, reason, details)
  VALUES (auth.uid(), _type, _target, _reason, left(btrim(coalesce(_details, '')), 1000));
END $$;
REVOKE ALL ON FUNCTION public.studio_report(text, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_report(text, uuid, text, text) TO authenticated;

-- ===== Controlecentrum =====
-- Approve, reject with a reason, ask for more information, block or unblock. A reason is required for
-- everything but approving. An approved opdracht opens straight away.
CREATE OR REPLACE FUNCTION public.studio_admin_review(_kind text, _id uuid, _decision text, _note text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  new_status text;
  n int;
  note text := nullif(left(btrim(coalesce(_note, '')), 1000), '');
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  IF _decision NOT IN ('goedkeuren', 'afkeuren', 'info', 'blokkeren', 'deblokkeren') THEN
    RAISE EXCEPTION 'Onbekende keuze.';
  END IF;
  IF _decision IN ('afkeuren', 'info', 'blokkeren') AND note IS NULL THEN
    RAISE EXCEPTION 'Schrijf erbij waarom, dan weet de ander wat te doen.';
  END IF;
  new_status := CASE _decision
    WHEN 'goedkeuren' THEN CASE WHEN _kind = 'listing' THEN 'open' ELSE 'goedgekeurd' END
    WHEN 'afkeuren' THEN 'afgekeurd'
    WHEN 'info' THEN 'info'
    WHEN 'blokkeren' THEN CASE WHEN _kind = 'listing' THEN 'gesloten' ELSE 'geblokkeerd' END
    WHEN 'deblokkeren' THEN 'wacht' END;
  IF _kind = 'org' THEN
    UPDATE public.studio_orgs SET status = new_status, admin_note = note, reviewed_at = now() WHERE user_id = _id;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF _decision = 'blokkeren' THEN
      UPDATE public.studio_listings SET status = 'gesloten', admin_note = note WHERE org_id = _id AND status <> 'gesloten';
    END IF;
  ELSIF _kind = 'talent' THEN
    UPDATE public.studio_talents SET status = new_status, admin_note = note, reviewed_at = now() WHERE user_id = _id;
    GET DIAGNOSTICS n = ROW_COUNT;
  ELSIF _kind = 'listing' THEN
    IF _decision = 'goedkeuren' AND NOT EXISTS (
      SELECT 1 FROM public.studio_listings l JOIN public.studio_orgs o ON o.user_id = l.org_id
       WHERE l.id = _id AND o.status = 'goedgekeurd') THEN
      RAISE EXCEPTION 'Keur eerst de organisatie goed.';
    END IF;
    UPDATE public.studio_listings SET status = new_status, admin_note = note, reviewed_at = now() WHERE id = _id;
    GET DIAGNOSTICS n = ROW_COUNT;
  ELSE
    RAISE EXCEPTION 'Onbekend soort.';
  END IF;
  IF n = 0 THEN RAISE EXCEPTION 'Niet gevonden.'; END IF;
  RETURN new_status;
END $$;
REVOKE ALL ON FUNCTION public.studio_admin_review(text, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_admin_review(text, uuid, text, text) TO authenticated;

-- Confirm, finish or cancel a match, with the agreed amount. Confirming fixes the fee percentage.
CREATE OR REPLACE FUNCTION public.studio_admin_match(_id uuid, _status text, _amount numeric, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m public.studio_matches%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  IF _status NOT IN ('voorgesteld', 'bevestigd', 'afgerond', 'geannuleerd') THEN RAISE EXCEPTION 'Onbekende status.'; END IF;
  SELECT * INTO m FROM public.studio_matches WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Niet gevonden.'; END IF;
  UPDATE public.studio_matches SET
    status = _status,
    agreed_amount = coalesce(_amount, agreed_amount),
    fee_percent = CASE WHEN _status IN ('bevestigd', 'afgerond') AND fee_percent IS NULL
                       THEN (SELECT fee_percent FROM public.studio_settings LIMIT 1) ELSE fee_percent END,
    admin_note = coalesce(nullif(left(btrim(coalesce(_note, '')), 1000), ''), admin_note)
   WHERE id = _id;
  IF _status = 'geannuleerd' THEN
    UPDATE public.studio_applications SET status = 'afgewezen', updated_at = now() WHERE id = m.application_id;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.studio_admin_match(uuid, text, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_admin_match(uuid, text, numeric, text) TO authenticated;

-- The e-mail addresses of studio accounts, so CeritaStudio can reach them.
CREATE OR REPLACE FUNCTION public.studio_admin_emails()
RETURNS TABLE (user_id uuid, email text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN QUERY SELECT u.id, u.email::text FROM auth.users u
    JOIN public.profiles p ON p.id = u.id WHERE p.studio_role IS NOT NULL;
END $$;
REVOKE ALL ON FUNCTION public.studio_admin_emails() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_admin_emails() TO authenticated;

NOTIFY pgrst, 'reload schema';
