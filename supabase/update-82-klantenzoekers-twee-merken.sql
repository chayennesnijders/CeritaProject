-- Update 82 (na update 81): klantenzoekers voor CeritaProject én CeritaStudio, met een test.
-- 1. Een doorgegeven klant hoort bij CeritaProject (licenties: maand- en jaarabonnementen voor scholen en
--    organisaties) of bij CeritaStudio (deals zoals een website of app, en maandelijkse diensten).
-- 2. Uitbetalingen staan per klant in een eigen lijstje (partner_payouts), zodat een maandabonnement elke
--    maand een nieuwe regel kan krijgen. Alleen beheerders vullen ze in; klantenzoekers zien hun eigen.
-- 3. Bij de aanmelding doet iemand een korte, speelse test. De uitslag staat bij de aanmelding in Beheer.
-- 4. De bedragen zijn per merk een korte tekst (bijv. "10% van de eerste 12 maanden"), en er is plek voor
--    de link van de WhatsApp-groep en jouw eigen WhatsApp-nummer.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.
BEGIN;

-- ===== Applications: which brand(s), and the test =====
ALTER TABLE public.partner_applications ADD COLUMN IF NOT EXISTS brands text[] NOT NULL DEFAULT '{project}';
ALTER TABLE public.partner_applications ADD COLUMN IF NOT EXISTS quiz jsonb;
ALTER TABLE public.partner_applications ALTER COLUMN motivation DROP NOT NULL;
ALTER TABLE public.partner_applications DROP CONSTRAINT IF EXISTS partner_applications_motivation_check;
ALTER TABLE public.partner_applications ADD CONSTRAINT partner_applications_motivation_check
  CHECK (motivation IS NULL OR char_length(motivation) <= 1000);
ALTER TABLE public.partner_applications DROP CONSTRAINT IF EXISTS partner_applications_brands_check;
ALTER TABLE public.partner_applications ADD CONSTRAINT partner_applications_brands_check
  CHECK (cardinality(brands) BETWEEN 1 AND 2 AND brands <@ ARRAY['project', 'studio']);
ALTER TABLE public.partner_applications DROP CONSTRAINT IF EXISTS partner_applications_quiz_check;
ALTER TABLE public.partner_applications ADD CONSTRAINT partner_applications_quiz_check
  CHECK (quiz IS NULL OR (jsonb_typeof(quiz) = 'object' AND octet_length(quiz::text) <= 4000));

DROP FUNCTION IF EXISTS public.apply_partner(text, text, text, text, text, text, text, boolean, boolean);
CREATE OR REPLACE FUNCTION public.apply_partner(
  _name text, _email text, _phone text, _city text, _hours text, _motivation text,
  _brands text[], _quiz jsonb, _adult boolean, _privacy boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT coalesce(_adult, false) THEN RAISE EXCEPTION 'Je moet 18 jaar of ouder zijn om klantenzoeker te worden.'; END IF;
  IF NOT coalesce(_privacy, false) THEN RAISE EXCEPTION 'Vink aan dat je de privacyverklaring hebt gelezen.'; END IF;
  IF (SELECT count(*) FROM public.partner_applications
       WHERE lower(email) = lower(btrim(_email)) AND created_at > now() - interval '1 day') >= 3 THEN
    RAISE EXCEPTION 'Je aanmelding is al binnen. We nemen zo snel mogelijk contact met je op.';
  END IF;
  INSERT INTO public.partner_applications (name, email, phone, city, hours, motivation, brands, quiz)
  VALUES (btrim(_name), lower(btrim(_email)), nullif(btrim(_phone), ''), nullif(btrim(_city), ''),
          nullif(btrim(_hours), ''), nullif(btrim(_motivation), ''),
          coalesce(nullif(_brands, '{}'), '{project}'), _quiz);
END $$;
REVOKE ALL ON FUNCTION public.apply_partner(text, text, text, text, text, text, text[], jsonb, boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_partner(text, text, text, text, text, text, text[], jsonb, boolean, boolean) TO anon, authenticated;

-- ===== Leads: CeritaProject or CeritaStudio =====
ALTER TABLE public.partner_leads ADD COLUMN IF NOT EXISTS brand text NOT NULL DEFAULT 'project';
ALTER TABLE public.partner_leads DROP CONSTRAINT IF EXISTS partner_leads_brand_check;
ALTER TABLE public.partner_leads ADD CONSTRAINT partner_leads_brand_check CHECK (brand IN ('project', 'studio'));
ALTER TABLE public.partner_leads DROP CONSTRAINT IF EXISTS partner_leads_org_type_check;
ALTER TABLE public.partner_leads ADD CONSTRAINT partner_leads_org_type_check CHECK (org_type IN (
  'po', 'vo', 'mbo', 'hbo', 'gemeente', 'jongerenwerk', 'zorg', 'anders',
  'ondernemer', 'mkb', 'stichting', 'bedrijf'));
-- What was agreed (set by admins): a monthly or yearly licence, a project or a monthly service.
ALTER TABLE public.partner_leads ADD COLUMN IF NOT EXISTS deal text;
ALTER TABLE public.partner_leads DROP CONSTRAINT IF EXISTS partner_leads_deal_check;
ALTER TABLE public.partner_leads ADD CONSTRAINT partner_leads_deal_check
  CHECK (deal IS NULL OR deal IN ('maand', 'jaar', 'project', 'maandelijks', 'project_maandelijks'));

-- A new lead starts as 'nieuw' without money, and a customer counts once per brand.
CREATE OR REPLACE FUNCTION public.check_partner_lead()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'nieuw'; NEW.earned := NULL; NEW.paid_at := NULL; NEW.admin_note := NULL; NEW.deal := NULL;
    IF EXISTS (
      SELECT 1 FROM public.partner_leads l
       WHERE l.brand = NEW.brand
         AND lower(btrim(l.organisation)) = lower(btrim(NEW.organisation))
         AND lower(btrim(l.city)) = lower(btrim(NEW.city))
         AND l.status <> 'dubbel'
         AND NOT (l.status = 'geen_interesse' AND l.updated_at < now() - interval '6 months')) THEN
      RAISE EXCEPTION 'Deze klant is al doorgegeven. Kies een andere.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- ===== Payouts: one line per amount (a monthly subscription can get a line every month) =====
CREATE TABLE IF NOT EXISTS public.partner_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.partner_leads(id) ON DELETE CASCADE,
  partner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount numeric(10, 2) NOT NULL CHECK (amount >= 0),
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 2 AND 120),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS partner_payouts_partner ON public.partner_payouts (partner_id, created_at DESC);
ALTER TABLE public.partner_payouts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.partner_payouts FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partner_payouts TO authenticated;
GRANT ALL ON public.partner_payouts TO service_role;
DROP POLICY IF EXISTS "own payouts or admin" ON public.partner_payouts;
CREATE POLICY "own payouts or admin" ON public.partner_payouts FOR SELECT TO authenticated
  USING (partner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins write payouts" ON public.partner_payouts;
CREATE POLICY "admins write payouts" ON public.partner_payouts FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- The payout always belongs to whoever passed the lead on.
CREATE OR REPLACE FUNCTION public.payout_partner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT partner_id INTO NEW.partner_id FROM public.partner_leads WHERE id = NEW.lead_id;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS payout_partner ON public.partner_payouts;
CREATE TRIGGER payout_partner BEFORE INSERT OR UPDATE OF lead_id ON public.partner_payouts
  FOR EACH ROW EXECUTE FUNCTION public.payout_partner();

-- Amounts already filled in on a lead (update 81) become a payout line, once.
INSERT INTO public.partner_payouts (lead_id, partner_id, amount, label, paid_at, created_at)
SELECT l.id, l.partner_id, l.earned, 'Commissie', l.paid_at, l.updated_at
  FROM public.partner_leads l
 WHERE l.earned IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.partner_payouts p WHERE p.lead_id = l.id);

-- ===== Amounts per brand as short texts, and the WhatsApp links =====
ALTER TABLE public.partner_settings ADD COLUMN IF NOT EXISTS project_monthly text CHECK (char_length(project_monthly) <= 200);
ALTER TABLE public.partner_settings ADD COLUMN IF NOT EXISTS project_yearly text CHECK (char_length(project_yearly) <= 200);
ALTER TABLE public.partner_settings ADD COLUMN IF NOT EXISTS studio_deal text CHECK (char_length(studio_deal) <= 200);
ALTER TABLE public.partner_settings ADD COLUMN IF NOT EXISTS studio_monthly text CHECK (char_length(studio_monthly) <= 200);
ALTER TABLE public.partner_settings ADD COLUMN IF NOT EXISTS whatsapp_group text
  CHECK (whatsapp_group IS NULL OR whatsapp_group ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]+$');
ALTER TABLE public.partner_settings ADD COLUMN IF NOT EXISTS owner_whatsapp text
  CHECK (owner_whatsapp IS NULL OR owner_whatsapp ~ '^[0-9]{9,15}$');

COMMIT;
NOTIFY pgrst, 'reload schema';
