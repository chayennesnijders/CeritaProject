-- Update 94 (na update 93): CeritaStudio voor particulieren, vier manieren van vergoeden en eerlijke afspraken.
--
-- * Particulieren mogen ook opdrachtgever zijn (studio_orgs.kind 'particulier'), met de nieuwe soort
--   opdracht 'hulp' (Hulp & ondersteuning: hond uitlaten, boodschappen, kleine klusjes, digitale hulp).
-- * Vier manieren van vergoeden: 'geld' (vast bedrag), 'uur' (uurtarief), 'overleg' (samen afspreken) en
--   'product' / 'combinatie'. Een uurtarief is nooit lager dan het minimumuurloon voor de jongste leeftijd
--   van de opdracht (studio_settings.min_hourly, per 1 januari 2027; elk half jaar bijwerken in Beheer).
-- * De jongere reageert met: akkoord, een eigen voorstel (bedrag) of eerst een vraag. De opdrachtgever kan
--   die vraag één keer beantwoorden (er is geen chat).
-- * Een afspraak is pas definitief als beide partijen akkoord zijn met het bedrag, de werkzaamheden, wanneer
--   er betaald wordt en wat er gebeurt bij annuleren (studio_agree). Wie iets verandert, vraagt de ander
--   opnieuw om akkoord. Pas daarna bevestigt CeritaStudio de match en komen de contactgegevens vrij.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

-- ===== Particulieren en Hulp & ondersteuning =====
ALTER TABLE public.studio_orgs DROP CONSTRAINT IF EXISTS studio_orgs_kind_check;
ALTER TABLE public.studio_orgs ADD CONSTRAINT studio_orgs_kind_check
  CHECK (kind IN ('bedrijf', 'bureau', 'school', 'gemeente', 'maatschappelijk', 'sport', 'creator', 'particulier', 'anders'));

ALTER TABLE public.studio_settings DROP CONSTRAINT IF EXISTS studio_settings_open_categories_check;
ALTER TABLE public.studio_settings ADD CONSTRAINT studio_settings_open_categories_check
  CHECK (open_categories <@ ARRAY['creators', 'panel', 'werk', 'hulp', 'ambassadeurs', 'gastlessen', 'aanbod']);
UPDATE public.studio_settings SET open_categories = open_categories || ARRAY['hulp']
 WHERE NOT ('hulp' = ANY (open_categories));
ALTER TABLE public.studio_settings ALTER COLUMN open_categories
  SET DEFAULT ARRAY['creators', 'panel', 'werk', 'hulp', 'ambassadeurs', 'gastlessen', 'aanbod'];

ALTER TABLE public.studio_talents DROP CONSTRAINT IF EXISTS studio_talents_categories_check;
ALTER TABLE public.studio_talents ADD CONSTRAINT studio_talents_categories_check
  CHECK (categories <@ ARRAY['creators', 'panel', 'werk', 'hulp', 'ambassadeurs', 'gastlessen', 'aanbod']);

ALTER TABLE public.studio_listings DROP CONSTRAINT IF EXISTS studio_listings_category_check;
ALTER TABLE public.studio_listings ADD CONSTRAINT studio_listings_category_check
  CHECK (category IN ('creators', 'panel', 'werk', 'hulp', 'ambassadeurs', 'gastlessen'));

-- ===== Vier manieren van vergoeden =====
ALTER TABLE public.studio_listings DROP CONSTRAINT IF EXISTS studio_listings_pay_type_check;
ALTER TABLE public.studio_listings ADD CONSTRAINT studio_listings_pay_type_check
  CHECK (pay_type IN ('geld', 'uur', 'overleg', 'product', 'combinatie'));
-- About how many hours the work takes (optional; a fixed amount is then checked against the minimum too).
ALTER TABLE public.studio_listings ADD COLUMN IF NOT EXISTS pay_hours numeric(6, 2) CHECK (pay_hours > 0);
-- When the young person is paid, and what happens when it is cancelled.
ALTER TABLE public.studio_listings ADD COLUMN IF NOT EXISTS pay_when text NOT NULL DEFAULT 'na_afloop'
  CHECK (pay_when IN ('na_afloop', 'per_week', 'per_maand', 'vooraf'));
ALTER TABLE public.studio_listings ADD COLUMN IF NOT EXISTS cancel_terms text NOT NULL DEFAULT ''
  CHECK (length(cancel_terms) <= 500);

-- The lowest hourly amount per age (gross minimum hourly wage per 1 January 2027, rijksoverheid.nl).
ALTER TABLE public.studio_settings ADD COLUMN IF NOT EXISTS min_hourly jsonb NOT NULL
  DEFAULT '{"18": 9.56, "19": 11.47, "20": 13.38, "21": 15.29}'::jsonb;
ALTER TABLE public.studio_settings ADD COLUMN IF NOT EXISTS min_hourly_from date NOT NULL DEFAULT '2027-01-01';

CREATE OR REPLACE FUNCTION public.studio_min_hourly(_age int)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((min_hourly ->> least(greatest(_age, 18), 21)::text)::numeric, 0) FROM public.studio_settings LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.studio_min_hourly(int) TO authenticated, anon;

-- Sending in: also the new ways of paying, the payment moment and the hourly minimum.
CREATE OR REPLACE FUNCTION public.guard_studio_listing()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  cats text[];
  min_pay numeric;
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
            NEW.youth_goals, NEW.youth_link, NEW.where_mode, NEW.city, NEW.min_age, NEW.pay_when, NEW.cancel_terms)
           IS DISTINCT FROM (OLD.category, OLD.title, OLD.description, OLD.tasks, OLD.pay_type, OLD.pay_amount,
            OLD.pay_note, OLD.youth_goals, OLD.youth_link, OLD.where_mode, OLD.city, OLD.min_age, OLD.pay_when,
            OLD.cancel_terms) THEN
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
    IF NEW.pay_type IN ('geld', 'uur', 'combinatie') AND coalesce(NEW.pay_amount, 0) <= 0 THEN
      RAISE EXCEPTION 'Vul het bedrag in. Jongeren werken bij CeritaStudio nooit gratis.';
    END IF;
    IF NEW.pay_type IN ('product', 'combinatie') AND length(btrim(NEW.pay_note)) < 5 THEN
      RAISE EXCEPTION 'Schrijf op welk product of welke dienst je geeft.';
    END IF;
    min_pay := public.studio_min_hourly(NEW.min_age);
    IF NEW.pay_type = 'uur' AND NEW.pay_amount < min_pay THEN
      RAISE EXCEPTION 'Het uurtarief is minstens € % voor jongeren van % jaar (het minimumuurloon).', min_pay, NEW.min_age;
    END IF;
    IF NEW.pay_type = 'geld' AND NEW.pay_hours IS NOT NULL AND NEW.pay_amount / NEW.pay_hours < min_pay THEN
      RAISE EXCEPTION 'Per uur is dit minder dan € % (het minimumuurloon voor % jaar). Verhoog het bedrag.', min_pay, NEW.min_age;
    END IF;
    IF cardinality(NEW.youth_goals) = 0 THEN RAISE EXCEPTION 'Kies wat deze opdracht jongeren oplevert.'; END IF;
    IF length(btrim(NEW.youth_link)) < 40 THEN RAISE EXCEPTION 'Leg uit wat de link met jongeren is (minstens 40 tekens).'; END IF;
  END IF;
  IF NEW.pay_type = 'overleg' THEN NEW.pay_amount := NULL; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- ===== Reageren: akkoord, eigen voorstel of eerst een vraag =====
ALTER TABLE public.studio_applications ADD COLUMN IF NOT EXISTS pay_response text NOT NULL DEFAULT 'akkoord'
  CHECK (pay_response IN ('akkoord', 'voorstel', 'vraag'));
ALTER TABLE public.studio_applications ADD COLUMN IF NOT EXISTS proposed_amount numeric(10, 2) CHECK (proposed_amount > 0);
ALTER TABLE public.studio_applications ADD COLUMN IF NOT EXISTS question text CHECK (length(question) <= 500);
ALTER TABLE public.studio_applications ADD COLUMN IF NOT EXISTS org_reply text CHECK (length(org_reply) <= 500);

DROP FUNCTION IF EXISTS public.studio_apply(uuid, text, text[], boolean);
CREATE OR REPLACE FUNCTION public.studio_apply(
  _listing uuid, _motivation text, _examples text[], _share_ok boolean,
  _pay_response text DEFAULT 'akkoord', _proposed numeric DEFAULT NULL, _question text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  aid uuid;
  l public.studio_listings%ROWTYPE;
BEGIN
  IF NOT public.studio_ok(auth.uid(), 'talent') THEN
    RAISE EXCEPTION 'Je kunt reageren zodra CeritaStudio je profiel heeft goedgekeurd.';
  END IF;
  IF NOT coalesce(_share_ok, false) THEN RAISE EXCEPTION 'Vink aan dat je weet welke gegevens de organisatie ziet.'; END IF;
  IF length(btrim(coalesce(_motivation, ''))) < 20 THEN RAISE EXCEPTION 'Schrijf in een paar zinnen waarom je dit wilt doen.'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(coalesce(_examples, '{}')) u WHERE u !~ '^https://[^ ]+\.[^ ]+$') THEN
    RAISE EXCEPTION 'Voorbeelden moeten links zijn die beginnen met https://';
  END IF;
  SELECT * INTO l FROM public.studio_listings WHERE id = _listing AND status = 'open';
  IF NOT FOUND THEN RAISE EXCEPTION 'Deze opdracht staat niet (meer) open.'; END IF;
  IF NOT (public.studio_age(auth.uid()) BETWEEN l.min_age AND l.max_age) THEN
    RAISE EXCEPTION 'Deze opdracht is voor een andere leeftijd.';
  END IF;
  IF coalesce(_pay_response, '') NOT IN ('akkoord', 'voorstel', 'vraag') THEN RAISE EXCEPTION 'Kies hoe je op de vergoeding reageert.'; END IF;
  IF _pay_response = 'voorstel' AND coalesce(_proposed, 0) <= 0 THEN RAISE EXCEPTION 'Vul het bedrag in dat je voorstelt.'; END IF;
  IF l.pay_type = 'overleg' AND _pay_response = 'akkoord' THEN
    RAISE EXCEPTION 'Bij deze opdracht spreek je de vergoeding samen af: stel een bedrag voor of stel eerst een vraag.';
  END IF;
  IF _pay_response = 'vraag' AND length(btrim(coalesce(_question, ''))) < 5 THEN RAISE EXCEPTION 'Schrijf je vraag op.'; END IF;
  INSERT INTO public.studio_applications (listing_id, talent_id, motivation, examples, share_ok, pay_response, proposed_amount, question)
  VALUES (_listing, auth.uid(), left(btrim(_motivation), 1500), coalesce(_examples[1:5], '{}'), true, _pay_response,
          CASE WHEN _pay_response = 'voorstel' THEN round(_proposed, 2) END,
          CASE WHEN _pay_response = 'vraag' THEN left(btrim(_question), 500) END)
  ON CONFLICT (listing_id, talent_id) DO UPDATE SET
    motivation = EXCLUDED.motivation, examples = EXCLUDED.examples, pay_response = EXCLUDED.pay_response,
    proposed_amount = EXCLUDED.proposed_amount, question = EXCLUDED.question, org_reply = NULL,
    status = 'nieuw', updated_at = now()
    WHERE studio_applications.status = 'ingetrokken'
  RETURNING id INTO aid;
  IF aid IS NULL THEN RAISE EXCEPTION 'Je hebt al op deze opdracht gereageerd.'; END IF;
  UPDATE public.studio_invites SET status = 'gereageerd' WHERE listing_id = _listing AND talent_id = auth.uid();
  RETURN aid;
END $$;
REVOKE ALL ON FUNCTION public.studio_apply(uuid, text, text[], boolean, text, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_apply(uuid, text, text[], boolean, text, numeric, text) TO authenticated;

-- The opdrachtgever answers a young person's question once (no chat).
CREATE OR REPLACE FUNCTION public.studio_reply(_application uuid, _reply text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF length(btrim(coalesce(_reply, ''))) < 2 THEN RAISE EXCEPTION 'Schrijf je antwoord.'; END IF;
  UPDATE public.studio_applications a SET org_reply = left(btrim(_reply), 500), updated_at = now()
    FROM public.studio_listings l
   WHERE a.id = _application AND l.id = a.listing_id AND l.org_id = auth.uid()
     AND a.question IS NOT NULL AND a.org_reply IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deze vraag kun je niet (meer) beantwoorden.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.studio_reply(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_reply(uuid, text) TO authenticated;

-- ===== De afspraak: allebei akkoord =====
ALTER TABLE public.studio_matches ADD COLUMN IF NOT EXISTS pay_type text;
ALTER TABLE public.studio_matches ADD COLUMN IF NOT EXISTS pay_when text;
ALTER TABLE public.studio_matches ADD COLUMN IF NOT EXISTS work_terms text NOT NULL DEFAULT '' CHECK (length(work_terms) <= 1000);
ALTER TABLE public.studio_matches ADD COLUMN IF NOT EXISTS cancel_terms text NOT NULL DEFAULT '' CHECK (length(cancel_terms) <= 500);
ALTER TABLE public.studio_matches ADD COLUMN IF NOT EXISTS org_ok_at timestamptz;
ALTER TABLE public.studio_matches ADD COLUMN IF NOT EXISTS talent_ok_at timestamptz;

-- Choosing someone starts the afspraak from the opdracht and the young person's reaction: their
-- proposal, or the opdracht's amount. A young person who proposed an amount has agreed to it; when they
-- accepted the offered amount, the opdrachtgever's choice completes the afspraak.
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
    INSERT INTO public.studio_matches (application_id, listing_id, org_id, talent_id, agreed_amount, pay_type, pay_when,
                                       work_terms, cancel_terms, org_ok_at, talent_ok_at)
    VALUES (_application, l.id, l.org_id, a.talent_id,
            CASE WHEN a.pay_response = 'voorstel' THEN a.proposed_amount
                 WHEN l.pay_type IN ('geld', 'uur', 'combinatie') THEN l.pay_amount END,
            CASE WHEN l.pay_type = 'overleg' THEN CASE WHEN a.pay_response = 'voorstel' THEN 'geld' ELSE 'overleg' END
                 ELSE l.pay_type END,
            l.pay_when, left(l.tasks, 1000), l.cancel_terms,
            CASE WHEN a.pay_response = 'akkoord' AND l.pay_type <> 'overleg' THEN now() END,
            CASE WHEN a.pay_response = 'voorstel' OR (a.pay_response = 'akkoord' AND l.pay_type <> 'overleg') THEN now() END);
  ELSE
    UPDATE public.studio_applications SET status = 'afgewezen', org_note = left(btrim(coalesce(_note, '')), 500), updated_at = now()
     WHERE id = _application;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.studio_decide(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_decide(uuid, boolean, text) TO authenticated;

-- Agree to the afspraak, or change it. Whoever changes something agrees to the new version and asks the
-- other side to agree again. Once CeritaStudio confirmed the match, the afspraak is fixed.
CREATE OR REPLACE FUNCTION public.studio_agree(
  _match uuid, _amount numeric, _pay_type text, _pay_when text, _work_terms text, _cancel_terms text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m public.studio_matches%ROWTYPE;
  side text;
  changed boolean;
  min_pay numeric;
  minage int;
BEGIN
  SELECT * INTO m FROM public.studio_matches WHERE id = _match FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Niet gevonden.'; END IF;
  side := CASE WHEN m.org_id = auth.uid() THEN 'org' WHEN m.talent_id = auth.uid() THEN 'talent' END;
  IF side IS NULL THEN RAISE EXCEPTION 'Deze afspraak is niet van jou.'; END IF;
  IF m.status <> 'voorgesteld' THEN RAISE EXCEPTION 'Deze afspraak staat al vast. Wil je iets veranderen? Neem contact op met CeritaStudio.'; END IF;
  IF coalesce(_pay_type, '') NOT IN ('geld', 'uur', 'product', 'combinatie') THEN
    RAISE EXCEPTION 'Kies hoe er betaald wordt: vast bedrag, per uur of product.';
  END IF;
  IF _pay_type <> 'product' AND coalesce(_amount, 0) <= 0 THEN RAISE EXCEPTION 'Vul het bedrag in.'; END IF;
  IF coalesce(_pay_when, '') NOT IN ('na_afloop', 'per_week', 'per_maand', 'vooraf') THEN RAISE EXCEPTION 'Kies wanneer er betaald wordt.'; END IF;
  IF length(btrim(coalesce(_work_terms, ''))) < 10 THEN RAISE EXCEPTION 'Schrijf kort op wat er gedaan wordt.'; END IF;
  IF length(btrim(coalesce(_cancel_terms, ''))) < 5 THEN RAISE EXCEPTION 'Schrijf op wat er gebeurt als iemand afzegt.'; END IF;
  minage := public.studio_age(m.talent_id);
  min_pay := public.studio_min_hourly(minage);
  IF _pay_type = 'uur' AND _amount < min_pay THEN
    RAISE EXCEPTION 'Het uurtarief is minstens € % (het minimumuurloon voor deze leeftijd).', min_pay;
  END IF;
  changed := (CASE WHEN _pay_type = 'product' THEN NULL ELSE round(_amount, 2) END, _pay_type, _pay_when,
              btrim(_work_terms), btrim(_cancel_terms))
             IS DISTINCT FROM (m.agreed_amount, m.pay_type, m.pay_when, m.work_terms, m.cancel_terms);
  UPDATE public.studio_matches SET
    agreed_amount = CASE WHEN _pay_type = 'product' THEN NULL ELSE round(_amount, 2) END,
    pay_type = _pay_type,
    pay_when = _pay_when,
    work_terms = left(btrim(_work_terms), 1000),
    cancel_terms = left(btrim(_cancel_terms), 500),
    org_ok_at = CASE WHEN side = 'org' THEN now() WHEN changed THEN NULL ELSE org_ok_at END,
    talent_ok_at = CASE WHEN side = 'talent' THEN now() WHEN changed THEN NULL ELSE talent_ok_at END
   WHERE id = _match;
  RETURN CASE WHEN changed THEN 'voorstel' ELSE 'akkoord' END;
END $$;
REVOKE ALL ON FUNCTION public.studio_agree(uuid, numeric, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_agree(uuid, numeric, text, text, text, text) TO authenticated;

-- My matches, now with the afspraak and who already agreed.
DROP FUNCTION IF EXISTS public.my_studio_matches();
CREATE OR REPLACE FUNCTION public.my_studio_matches()
RETURNS TABLE (
  id uuid, status text, listing_id uuid, listing_title text, category text, created_at timestamptz,
  other_name text, other_email text, other_phone text, agreed_amount numeric, admin_note text,
  pay_type text, pay_when text, work_terms text, cancel_terms text, i_agreed boolean, other_agreed boolean,
  talent_age int)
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
         m.agreed_amount, m.admin_note, m.pay_type, m.pay_when, m.work_terms, m.cancel_terms,
         CASE WHEN m.org_id = auth.uid() THEN m.org_ok_at ELSE m.talent_ok_at END IS NOT NULL,
         CASE WHEN m.org_id = auth.uid() THEN m.talent_ok_at ELSE m.org_ok_at END IS NOT NULL,
         extract(year FROM age(current_date, t.birthdate))::int
    FROM public.studio_matches m
    JOIN public.studio_listings l ON l.id = m.listing_id
    JOIN public.studio_orgs o ON o.user_id = m.org_id
    JOIN public.studio_talents t ON t.user_id = m.talent_id
   WHERE m.org_id = auth.uid() OR m.talent_id = auth.uid()
   ORDER BY m.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.my_studio_matches() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_studio_matches() TO authenticated;

-- What the opdrachtgever sees of a reaction: now with the answer about the money and the question.
DROP FUNCTION IF EXISTS public.studio_applicants(uuid);
CREATE OR REPLACE FUNCTION public.studio_applicants(_listing uuid)
RETURNS TABLE (
  id uuid, status text, motivation text, examples text[], created_at timestamptz,
  talent_id uuid, display_name text, age int, city text, province text, travel text, categories text[],
  skills text[], about text, experience text, availability text, rate_wish text, portfolio text[],
  pay_response text, proposed_amount numeric, question text, org_reply text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.studio_listings WHERE id = _listing AND org_id = auth.uid()) THEN RETURN; END IF;
  RETURN QUERY
  SELECT a.id, a.status, a.motivation, a.examples, a.created_at, t.user_id, t.display_name,
         extract(year FROM age(current_date, t.birthdate))::int, t.city, t.province, t.travel, t.categories,
         t.skills, t.about, t.experience, t.availability, t.rate_wish, t.portfolio,
         a.pay_response, a.proposed_amount, a.question, a.org_reply
    FROM public.studio_applications a
    JOIN public.studio_talents t ON t.user_id = a.talent_id
   WHERE a.listing_id = _listing AND a.status <> 'ingetrokken'
   ORDER BY a.created_at;
END $$;
REVOKE ALL ON FUNCTION public.studio_applicants(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_applicants(uuid) TO authenticated;

-- My reactions, now with the answer to my question.
DROP FUNCTION IF EXISTS public.my_studio_applications();
CREATE OR REPLACE FUNCTION public.my_studio_applications()
RETURNS TABLE (id uuid, status text, created_at timestamptz, listing_id uuid, listing_title text,
               listing_status text, category text, org_name text, pay_response text, proposed_amount numeric,
               question text, org_reply text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  SELECT a.id, a.status, a.created_at, l.id, l.title, l.status, l.category, o.name,
         a.pay_response, a.proposed_amount, a.question, a.org_reply
    FROM public.studio_applications a
    JOIN public.studio_listings l ON l.id = a.listing_id
    JOIN public.studio_orgs o ON o.user_id = l.org_id
   WHERE a.talent_id = auth.uid()
   ORDER BY a.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.my_studio_applications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_studio_applications() TO authenticated;

-- Open opdrachten: now with how many hours, when paid and the cancellation terms.
DROP FUNCTION IF EXISTS public.studio_open_listings();
CREATE OR REPLACE FUNCTION public.studio_open_listings()
RETURNS TABLE (
  id uuid, category text, title text, description text, tasks text, for_whom text, where_mode text,
  city text, province text, starts_on date, ends_on date, spots int, pay_type text, pay_amount numeric,
  pay_note text, skills text[], youth_goals text[], youth_link text, created_at timestamptz,
  min_age int, max_age int, org_name text, org_kind text, org_city text, org_website text,
  my_status text, invited boolean, invite_id uuid, invite_message text,
  pay_hours numeric, pay_when text, cancel_terms text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  IF NOT public.studio_ok(auth.uid(), 'talent') THEN RETURN; END IF;
  RETURN QUERY
  SELECT l.id, l.category, l.title, l.description, l.tasks, l.for_whom, l.where_mode, l.city, l.province,
         l.starts_on, l.ends_on, l.spots, l.pay_type, l.pay_amount, l.pay_note, l.skills, l.youth_goals,
         l.youth_link, l.created_at, l.min_age, l.max_age, o.name, o.kind, o.city, o.website,
         a.status, i.id IS NOT NULL AND i.status = 'nieuw', i.id, i.message,
         l.pay_hours, l.pay_when, l.cancel_terms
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

-- CeritaStudio confirms only an afspraak both sides agreed to.
CREATE OR REPLACE FUNCTION public.studio_admin_match(_id uuid, _status text, _amount numeric, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m public.studio_matches%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  IF _status NOT IN ('voorgesteld', 'bevestigd', 'afgerond', 'geannuleerd') THEN RAISE EXCEPTION 'Onbekende status.'; END IF;
  SELECT * INTO m FROM public.studio_matches WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Niet gevonden.'; END IF;
  IF _status = 'bevestigd' AND m.status = 'voorgesteld' AND (m.org_ok_at IS NULL OR m.talent_ok_at IS NULL) THEN
    RAISE EXCEPTION 'Nog niet allebei akkoord met de afspraak. Wacht tot beide partijen akkoord zijn.';
  END IF;
  UPDATE public.studio_matches SET
    status = _status,
    -- The afspraak itself belongs to both sides; CeritaStudio only fills in the amount afterwards.
    agreed_amount = CASE WHEN m.status = 'voorgesteld' THEN agreed_amount ELSE coalesce(_amount, agreed_amount) END,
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

NOTIFY pgrst, 'reload schema';
