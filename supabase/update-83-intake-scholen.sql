-- Update 83 (na update 82): de intake voor scholen en organisaties.
-- Een school of organisatie doet op ceritaproject.nl/intake een korte test, krijgt een advies en kiest hoe
-- ze bericht wil: mail, WhatsApp of bellen. Alleen beheerders zien de intakes (Beheer → Intakes).
-- Kwam de school via de intakelink van een klantenzoeker (?via=…), dan komt hij vanzelf bij die
-- klantenzoeker te staan als doorgegeven klant.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.
BEGIN;

CREATE TABLE IF NOT EXISTS public.school_intakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation text NOT NULL CHECK (char_length(btrim(organisation)) BETWEEN 2 AND 120),
  org_type text NOT NULL CHECK (org_type IN ('po', 'vo', 'mbo', 'hbo', 'gemeente', 'jongerenwerk', 'zorg', 'anders')),
  city text NOT NULL CHECK (char_length(btrim(city)) BETWEEN 2 AND 80),
  contact_name text NOT NULL CHECK (char_length(btrim(contact_name)) BETWEEN 2 AND 80),
  contact_role text CHECK (char_length(contact_role) <= 80),
  email text NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND char_length(email) <= 200),
  phone text CHECK (char_length(phone) <= 30),
  preferred text NOT NULL CHECK (preferred IN ('mail', 'whatsapp', 'bellen')),
  answers jsonb CHECK (answers IS NULL OR (jsonb_typeof(answers) = 'object' AND octet_length(answers::text) <= 4000)),
  advice text CHECK (char_length(advice) <= 40),
  notes text CHECK (char_length(notes) <= 1000),
  via_partner uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES public.partner_leads(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'nieuw' CHECK (status IN ('nieuw', 'beantwoord', 'code_gestuurd', 'klant', 'geen_interesse')),
  admin_note text CHECK (char_length(admin_note) <= 500),
  license_code text CHECK (char_length(license_code) <= 20),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.school_intakes ADD COLUMN IF NOT EXISTS license_code text CHECK (char_length(license_code) <= 20);
CREATE INDEX IF NOT EXISTS school_intakes_created ON public.school_intakes (created_at DESC);
ALTER TABLE public.school_intakes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_intakes FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.school_intakes TO authenticated;
GRANT ALL ON public.school_intakes TO service_role;
DROP POLICY IF EXISTS "admins read intakes" ON public.school_intakes;
CREATE POLICY "admins read intakes" ON public.school_intakes FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins handle intakes" ON public.school_intakes;
CREATE POLICY "admins handle intakes" ON public.school_intakes FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- The website form (also without an account). At most 3 a day per e-mail address.
CREATE OR REPLACE FUNCTION public.submit_school_intake(
  _organisation text, _org_type text, _city text, _contact_name text, _contact_role text, _email text,
  _phone text, _preferred text, _answers jsonb, _advice text, _notes text, _via uuid, _privacy boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  intake uuid;
  lead uuid;
BEGIN
  IF NOT coalesce(_privacy, false) THEN RAISE EXCEPTION 'Vink aan dat u de privacyverklaring hebt gelezen.'; END IF;
  IF (SELECT count(*) FROM public.school_intakes
       WHERE lower(email) = lower(btrim(_email)) AND created_at > now() - interval '1 day') >= 3 THEN
    RAISE EXCEPTION 'Uw intake is al binnen. We nemen zo snel mogelijk contact met u op.';
  END IF;
  INSERT INTO public.school_intakes (organisation, org_type, city, contact_name, contact_role, email, phone,
                                     preferred, answers, advice, notes, via_partner)
  VALUES (btrim(_organisation), _org_type, btrim(_city), btrim(_contact_name), nullif(btrim(_contact_role), ''),
          lower(btrim(_email)), nullif(btrim(_phone), ''), _preferred, _answers, nullif(btrim(_advice), ''),
          nullif(btrim(_notes), ''),
          CASE WHEN _via IS NOT NULL AND public.is_active_partner(_via) THEN _via END)
  RETURNING id INTO intake;
  -- Via a klantenzoeker's link: it counts as their customer (the school filled it in itself, so it
  -- knows CeritaProject will get in touch). Already passed on by someone else? Then it stays theirs.
  IF _via IS NOT NULL AND public.is_active_partner(_via) THEN
    BEGIN
      INSERT INTO public.partner_leads (partner_id, brand, organisation, org_type, city, contact_name, contact_role,
                                        contact_email, contact_phone, notes)
      VALUES (_via, 'project', btrim(_organisation), _org_type, btrim(_city), btrim(_contact_name),
              nullif(btrim(_contact_role), ''), lower(btrim(_email)), nullif(btrim(_phone), ''), 'Via de intake op de website')
      RETURNING id INTO lead;
      UPDATE public.school_intakes SET lead_id = lead WHERE id = intake;
    EXCEPTION WHEN raise_exception THEN
      NULL;
    END;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.submit_school_intake(text, text, text, text, text, text, text, text, jsonb, text, text, uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_school_intake(text, text, text, text, text, text, text, text, jsonb, text, text, uuid, boolean) TO anon, authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';
