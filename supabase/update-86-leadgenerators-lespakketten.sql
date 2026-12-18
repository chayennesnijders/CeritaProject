-- Update 86 (na update 85): klantenzoekers alleen voor de lespakketten, met eigen code, omzet en
-- een strengere dubbel-check.
-- 1. Iedere klantenzoeker krijgt een korte eigen code (bijv. SARA-7K2P, partners.ref_code). Een school
--    kan die code invullen bij de intake (of komt via /intake?code=SARA-7K2P) en staat dan bij hem of haar.
-- 2. Omzet per klant (partner_leads.revenue): wat de school betaalt. Alleen beheerders vullen het in.
-- 3. Nieuwe klanten zijn alleen nog voor CeritaProject (de lespakketten), niet meer voor CeritaStudio.
--    Oude CeritaStudio-klanten blijven gewoon staan.
-- 4. Eén klant hoort bij één klantenzoeker. Dubbel is nu ook: dezelfde naam zonder plaats, "het/de" en
--    leestekens ("Het Lyceum" = "Lyceum Den Haag" in Den Haag), of hetzelfde e-maildomein in dezelfde plaats.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

-- ===== 1. Eigen code =====
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS ref_code text UNIQUE
  CHECK (ref_code ~ '^[A-Z0-9]{4}-[A-Z0-9]{4}$');

CREATE OR REPLACE FUNCTION public.make_partner_ref(_name text)
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path = public AS $$
DECLARE
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  head text := left(upper(regexp_replace(coalesce(_name, ''), '[^A-Za-z]', '', 'g')), 4);
  tail text;
  code text;
BEGIN
  FOR tries IN 1..20 LOOP
    tail := '';
    WHILE length(head || tail) < 8 LOOP
      tail := tail || substr(abc, 1 + floor(random() * length(abc))::int, 1);
    END LOOP;
    code := substr(head || tail, 1, 4) || '-' || substr(head || tail, 5, 4);
    IF NOT EXISTS (SELECT 1 FROM public.partners WHERE ref_code = code) THEN RETURN code; END IF;
  END LOOP;
  RAISE EXCEPTION 'Een code maken lukte niet. Probeer het nog eens.';
END $$;

CREATE OR REPLACE FUNCTION public.set_partner_ref()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.ref_code IS NULL THEN NEW.ref_code := public.make_partner_ref(NEW.name); END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS set_partner_ref ON public.partners;
CREATE TRIGGER set_partner_ref BEFORE INSERT ON public.partners
  FOR EACH ROW EXECUTE FUNCTION public.set_partner_ref();

DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT user_id, name FROM public.partners WHERE ref_code IS NULL LOOP
    UPDATE public.partners SET ref_code = public.make_partner_ref(p.name) WHERE user_id = p.user_id;
  END LOOP;
END $$;

-- ===== 2. Omzet =====
ALTER TABLE public.partner_leads ADD COLUMN IF NOT EXISTS revenue numeric(10, 2) CHECK (revenue >= 0);

-- ===== 3 en 4. Alleen lespakketten, en strenger dubbel =====
-- "Het Lyceum" in Den Haag en "Lyceum Den Haag" geven allebei "lyceum".
CREATE OR REPLACE FUNCTION public.org_key(_org text, _city text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT regexp_replace(
           regexp_replace(
             replace(lower(coalesce(_org, '')), lower(btrim(coalesce(_city, ''))), ' '),
             '\m(het|de|t|the)\M', ' ', 'g'),
           '[^a-z0-9]', '', 'g')
$$;

-- The part after @, but not for mail providers everyone uses (gmail, hotmail, ...).
CREATE OR REPLACE FUNCTION public.org_mail_domain(_email text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN d = '' OR d IN ('gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.nl', 'outlook.com',
    'outlook.nl', 'live.nl', 'live.com', 'msn.com', 'icloud.com', 'me.com', 'yahoo.com', 'yahoo.nl',
    'ziggo.nl', 'kpnmail.nl', 'kpnplanet.nl', 'planet.nl', 'home.nl', 'xs4all.nl', 'telfort.nl',
    'upcmail.nl', 'chello.nl', 'proton.me', 'protonmail.com') THEN NULL ELSE d END
  FROM (SELECT lower(btrim(split_part(coalesce(_email, ''), '@', 2))) AS d) x
$$;

CREATE OR REPLACE FUNCTION public.check_partner_lead()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'nieuw'; NEW.earned := NULL; NEW.paid_at := NULL; NEW.admin_note := NULL;
    NEW.deal := NULL; NEW.revenue := NULL;
    IF NEW.brand <> 'project' THEN
      RAISE EXCEPTION 'Klantenzoekers geven alleen scholen en organisaties door voor de lespakketten.';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.partner_leads l
       WHERE l.brand = NEW.brand
         AND l.status <> 'dubbel'
         AND NOT (l.status = 'geen_interesse' AND l.updated_at < now() - interval '6 months')
         AND (
           (public.org_key(l.organisation, l.city) = public.org_key(NEW.organisation, NEW.city)
            AND public.org_key(NEW.organisation, NEW.city) <> ''
            AND lower(btrim(l.city)) = lower(btrim(NEW.city)))
           OR (public.org_mail_domain(NEW.contact_email) IS NOT NULL
               AND public.org_mail_domain(l.contact_email) = public.org_mail_domain(NEW.contact_email)
               AND lower(btrim(l.city)) = lower(btrim(NEW.city))))) THEN
      RAISE EXCEPTION 'Deze klant is al doorgegeven. Kies een andere.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- ===== Intake: via de link (?via=) of de code (?code= of ingetypt) =====
DROP FUNCTION IF EXISTS public.submit_school_intake(text, text, text, text, text, text, text, text, jsonb, text, text, uuid, boolean);
CREATE OR REPLACE FUNCTION public.submit_school_intake(
  _organisation text, _org_type text, _city text, _contact_name text, _contact_role text, _email text,
  _phone text, _preferred text, _answers jsonb, _advice text, _notes text, _via uuid, _privacy boolean,
  _ref text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  intake uuid;
  lead uuid;
  plain text := upper(regexp_replace(coalesce(_ref, ''), '[^A-Za-z0-9]', '', 'g'));
  partner uuid;
BEGIN
  IF NOT coalesce(_privacy, false) THEN RAISE EXCEPTION 'Vink aan dat u de privacyverklaring hebt gelezen.'; END IF;
  IF (SELECT count(*) FROM public.school_intakes
       WHERE lower(email) = lower(btrim(_email)) AND created_at > now() - interval '1 day') >= 3 THEN
    RAISE EXCEPTION 'Uw intake is al binnen. We nemen zo snel mogelijk contact met u op.';
  END IF;
  IF _via IS NOT NULL AND public.is_active_partner(_via) THEN
    partner := _via;
  ELSIF length(plain) = 8 THEN
    SELECT user_id INTO partner FROM public.partners
     WHERE ref_code = substr(plain, 1, 4) || '-' || substr(plain, 5, 4) AND active;
  END IF;
  INSERT INTO public.school_intakes (organisation, org_type, city, contact_name, contact_role, email, phone,
                                     preferred, answers, advice, notes, via_partner)
  VALUES (btrim(_organisation), _org_type, btrim(_city), btrim(_contact_name), nullif(btrim(_contact_role), ''),
          lower(btrim(_email)), nullif(btrim(_phone), ''), _preferred, _answers, nullif(btrim(_advice), ''),
          nullif(btrim(_notes), ''), partner)
  RETURNING id INTO intake;
  -- Via a klantenzoeker: it counts as their customer. Already passed on by someone else? Then it stays theirs.
  IF partner IS NOT NULL THEN
    BEGIN
      INSERT INTO public.partner_leads (partner_id, brand, organisation, org_type, city, contact_name, contact_role,
                                        contact_email, contact_phone, notes)
      VALUES (partner, 'project', btrim(_organisation), _org_type, btrim(_city), btrim(_contact_name),
              nullif(btrim(_contact_role), ''), lower(btrim(_email)), nullif(btrim(_phone), ''), 'Via de intake op de website')
      RETURNING id INTO lead;
      UPDATE public.school_intakes SET lead_id = lead WHERE id = intake;
    EXCEPTION WHEN raise_exception THEN
      NULL;
    END;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.submit_school_intake(text, text, text, text, text, text, text, text, jsonb, text, text, uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_school_intake(text, text, text, text, text, text, text, text, jsonb, text, text, uuid, boolean, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
