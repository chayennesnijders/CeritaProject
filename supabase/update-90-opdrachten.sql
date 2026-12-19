-- Update 90 (na update 89): opdrachten voor klantenzoekers, op basis van voorkeuren.
-- Generiek: een opdracht hoort bij een merk (assignments.brand) en gaat alleen naar klantenzoekers die
-- dat merk in hun voorkeuren hebben. Nu is dat 'project' (de lespakketten van CeritaStudio).
-- 1. Klantenzoekers stellen hun verkoopvoorkeuren in (partner_prefs): contactvormen, regio, hoeveel
--    opdrachten tegelijk en welke merken.
-- 2. Een school kiest in de intake hoe ze kennis wil maken (een of meer contactvormen), in welke
--    provincie ze zit, en of we haar gegevens met een klantenzoeker mogen delen.
-- 3. Mag dat en kwam ze niet via de link van een klantenzoeker, dan wordt het een opdracht. Het systeem
--    nodigt hooguit 3 passende klantenzoekers uit: actief, zelfde merk, een contactvorm die past, de
--    juiste regio en nog plek. Wie het eerst accepteert, krijgt de opdracht en de school staat bij zijn
--    klanten. Pas dan ziet hij de naam en contactgegevens. Zegt iemand nee, dan gaat de uitnodiging naar
--    de volgende passende klantenzoeker.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

-- ===== Voorkeuren =====
CREATE TABLE IF NOT EXISTS public.partner_prefs (
  user_id uuid PRIMARY KEY REFERENCES public.partners(user_id) ON DELETE CASCADE,
  ways text[] NOT NULL DEFAULT '{}'
    CHECK (ways <@ ARRAY['chat', 'telefoon', 'video', 'bezoek', 'email']),
  reach text NOT NULL DEFAULT 'nl' CHECK (reach IN ('regio', 'nl', 'afstand')),
  province text CHECK (char_length(province) <= 40),
  capacity int CHECK (capacity IS NULL OR capacity BETWEEN 1 AND 100),
  brands text[] NOT NULL DEFAULT '{project}' CHECK (cardinality(brands) BETWEEN 1 AND 10),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.partner_prefs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.partner_prefs FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.partner_prefs TO authenticated;
GRANT ALL ON public.partner_prefs TO service_role;
DROP POLICY IF EXISTS "own prefs or admin" ON public.partner_prefs;
CREATE POLICY "own prefs or admin" ON public.partner_prefs FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "own prefs insert" ON public.partner_prefs;
CREATE POLICY "own prefs insert" ON public.partner_prefs FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "own prefs update" ON public.partner_prefs;
CREATE POLICY "own prefs update" ON public.partner_prefs FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ===== Opdrachten en uitnodigingen =====
CREATE TABLE IF NOT EXISTS public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand text NOT NULL DEFAULT 'project' CHECK (char_length(brand) <= 30),
  organisation text NOT NULL CHECK (char_length(btrim(organisation)) BETWEEN 2 AND 120),
  org_type text NOT NULL CHECK (char_length(org_type) <= 30),
  city text NOT NULL CHECK (char_length(btrim(city)) BETWEEN 2 AND 80),
  province text CHECK (char_length(province) <= 40),
  contact_ways text[] NOT NULL CHECK (cardinality(contact_ways) >= 1
    AND contact_ways <@ ARRAY['chat', 'telefoon', 'video', 'bezoek', 'email']),
  question text CHECK (char_length(question) <= 1000),
  contact_name text NOT NULL CHECK (char_length(btrim(contact_name)) BETWEEN 2 AND 80),
  contact_role text CHECK (char_length(contact_role) <= 80),
  email text CHECK (char_length(email) <= 200),
  phone text CHECK (char_length(phone) <= 30),
  intake_id uuid REFERENCES public.school_intakes(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'toegewezen', 'gesloten')),
  partner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES public.partner_leads(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  assigned_at timestamptz,
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS assignments_partner ON public.assignments (partner_id, status);

CREATE TABLE IF NOT EXISTS public.assignment_invites (
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  partner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'uitgenodigd'
    CHECK (status IN ('uitgenodigd', 'geaccepteerd', 'afgewezen', 'vervallen')),
  created_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  PRIMARY KEY (assignment_id, partner_id)
);
CREATE INDEX IF NOT EXISTS assignment_invites_partner ON public.assignment_invites (partner_id, status);

ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assignments, public.assignment_invites FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.assignments TO authenticated;
GRANT SELECT ON public.assignment_invites TO authenticated;
GRANT ALL ON public.assignments, public.assignment_invites TO service_role;
-- Only admins read and write these tables directly; klantenzoekers use my_assignments() and the RPCs,
-- so they never see contact details of an assignment that is not theirs.
DROP POLICY IF EXISTS "admins read assignments" ON public.assignments;
CREATE POLICY "admins read assignments" ON public.assignments FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins add assignments" ON public.assignments;
CREATE POLICY "admins add assignments" ON public.assignments FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins change assignments" ON public.assignments;
CREATE POLICY "admins change assignments" ON public.assignments FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins read invites" ON public.assignment_invites;
CREATE POLICY "admins read invites" ON public.assignment_invites FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ===== Matching =====
-- Invite passing klantenzoekers until 3 invitations are open: active, wants this brand, shares a contact
-- way (a remote-only partner never counts 'bezoek'), right region, and still room (accepted open
-- assignments below their maximum). Fewest open assignments first, then by chance.
CREATE OR REPLACE FUNCTION public._match_assignment(_id uuid)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a public.assignments%ROWTYPE;
  need int;
  added int;
BEGIN
  SELECT * INTO a FROM public.assignments WHERE id = _id;
  IF NOT FOUND OR a.status <> 'open' THEN RETURN 0; END IF;
  need := 3 - (SELECT count(*) FROM public.assignment_invites WHERE assignment_id = _id AND status = 'uitgenodigd');
  IF need <= 0 THEN RETURN 0; END IF;
  INSERT INTO public.assignment_invites (assignment_id, partner_id)
  SELECT _id, m.user_id FROM (
    SELECT p.user_id,
           (SELECT count(*) FROM public.assignments x WHERE x.partner_id = p.user_id AND x.status = 'toegewezen') AS busy,
           pr.capacity
      FROM public.partners p
      JOIN public.partner_prefs pr ON pr.user_id = p.user_id
     WHERE p.active
       AND a.brand = ANY (pr.brands)
       AND (CASE WHEN pr.reach = 'afstand' THEN array_remove(pr.ways, 'bezoek') ELSE pr.ways END) && a.contact_ways
       AND (pr.reach IN ('nl', 'afstand') OR (pr.reach = 'regio' AND pr.province IS NOT NULL AND pr.province = a.province))
       AND NOT EXISTS (SELECT 1 FROM public.assignment_invites i WHERE i.assignment_id = _id AND i.partner_id = p.user_id)
  ) m
  WHERE m.capacity IS NULL OR m.busy < m.capacity
  ORDER BY m.busy, random()
  LIMIT need;
  GET DIAGNOSTICS added = ROW_COUNT;
  RETURN added;
END $$;
REVOKE ALL ON FUNCTION public._match_assignment(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.assignment_after_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._match_assignment(NEW.id);
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS assignment_after_insert ON public.assignments;
CREATE TRIGGER assignment_after_insert AFTER INSERT ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.assignment_after_insert();

-- Admins: invitations that waited more than 2 days lapse, then look for new matches.
CREATE OR REPLACE FUNCTION public.admin_rematch_assignment(_id uuid)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  UPDATE public.assignment_invites SET status = 'vervallen', answered_at = now()
   WHERE assignment_id = _id AND status = 'uitgenodigd' AND created_at < now() - interval '2 days';
  RETURN public._match_assignment(_id);
END $$;
REVOKE ALL ON FUNCTION public.admin_rematch_assignment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_rematch_assignment(uuid) TO authenticated;

-- ===== Voor de klantenzoeker =====
-- My invitations and assignments. Name and contact details only once the assignment is mine.
CREATE OR REPLACE FUNCTION public.my_assignments()
RETURNS TABLE (
  id uuid, brand text, invite_status text, invited_at timestamptz, status text, mine boolean,
  org_type text, city text, province text, contact_ways text[], question text,
  organisation text, contact_name text, contact_role text, email text, phone text, lead_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.id, a.brand, i.status, i.created_at, a.status, a.partner_id = auth.uid(),
         a.org_type, a.city, a.province, a.contact_ways, a.question,
         CASE WHEN a.partner_id = auth.uid() THEN a.organisation END,
         CASE WHEN a.partner_id = auth.uid() THEN a.contact_name END,
         CASE WHEN a.partner_id = auth.uid() THEN a.contact_role END,
         CASE WHEN a.partner_id = auth.uid() THEN a.email END,
         CASE WHEN a.partner_id = auth.uid() THEN a.phone END,
         CASE WHEN a.partner_id = auth.uid() THEN a.lead_id END
    FROM public.assignment_invites i
    JOIN public.assignments a ON a.id = i.assignment_id
   WHERE i.partner_id = auth.uid()
     AND i.status IN ('uitgenodigd', 'geaccepteerd')
   ORDER BY i.created_at DESC
$$;
REVOKE ALL ON FUNCTION public.my_assignments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_assignments() TO authenticated;

-- Accept: the first one gets it, the customer lands among their klanten, the other invitations lapse.
CREATE OR REPLACE FUNCTION public.accept_assignment(_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a public.assignments%ROWTYPE;
  pr public.partner_prefs%ROWTYPE;
  busy int;
  lead uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_partner(auth.uid()) THEN
    RAISE EXCEPTION 'Alleen actieve klantenzoekers kunnen opdrachten aannemen.';
  END IF;
  SELECT * INTO a FROM public.assignments WHERE id = _id FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.assignment_invites
       WHERE assignment_id = _id AND partner_id = auth.uid() AND status = 'uitgenodigd') THEN
    RAISE EXCEPTION 'Deze opdracht staat niet (meer) voor je klaar.';
  END IF;
  IF a.status <> 'open' THEN
    UPDATE public.assignment_invites SET status = 'vervallen', answered_at = now()
     WHERE assignment_id = _id AND partner_id = auth.uid();
    RAISE EXCEPTION 'Iemand anders was je net voor. Er komen vast nieuwe opdrachten!';
  END IF;
  SELECT * INTO pr FROM public.partner_prefs WHERE user_id = auth.uid();
  SELECT count(*) INTO busy FROM public.assignments WHERE partner_id = auth.uid() AND status = 'toegewezen';
  IF pr.capacity IS NOT NULL AND busy >= pr.capacity THEN
    RAISE EXCEPTION 'Je zit vol (% opdrachten). Rond er eerst een af of zet je maximum hoger.', pr.capacity;
  END IF;
  BEGIN
    INSERT INTO public.partner_leads (partner_id, brand, organisation, org_type, city, contact_name, contact_role,
                                      contact_email, contact_phone, notes)
    VALUES (auth.uid(), a.brand, a.organisation, a.org_type, a.city, a.contact_name, a.contact_role,
            a.email, a.phone, left('Opdracht. ' || coalesce(a.question, ''), 1000))
    RETURNING id INTO lead;
  EXCEPTION WHEN raise_exception OR check_violation THEN
    UPDATE public.assignments SET status = 'gesloten' WHERE id = _id;
    UPDATE public.assignment_invites SET status = 'vervallen', answered_at = now()
     WHERE assignment_id = _id AND status = 'uitgenodigd';
    RAISE EXCEPTION 'Deze klant hoort al bij iemand anders. De opdracht is gesloten.';
  END;
  UPDATE public.assignments SET status = 'toegewezen', partner_id = auth.uid(), lead_id = lead, assigned_at = now()
   WHERE id = _id;
  UPDATE public.assignment_invites SET status = 'geaccepteerd', answered_at = now()
   WHERE assignment_id = _id AND partner_id = auth.uid();
  UPDATE public.assignment_invites SET status = 'vervallen', answered_at = now()
   WHERE assignment_id = _id AND status = 'uitgenodigd';
  IF a.intake_id IS NOT NULL THEN
    UPDATE public.school_intakes SET lead_id = lead WHERE id = a.intake_id AND lead_id IS NULL;
  END IF;
  RETURN lead;
END $$;
REVOKE ALL ON FUNCTION public.accept_assignment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_assignment(uuid) TO authenticated;

-- Decline: the invitation goes to the next passing klantenzoeker.
CREATE OR REPLACE FUNCTION public.decline_assignment(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.assignment_invites SET status = 'afgewezen', answered_at = now()
   WHERE assignment_id = _id AND partner_id = auth.uid() AND status = 'uitgenodigd';
  IF FOUND THEN PERFORM public._match_assignment(_id); END IF;
END $$;
REVOKE ALL ON FUNCTION public.decline_assignment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decline_assignment(uuid) TO authenticated;

-- A customer that already belongs to a klantenzoeker (same rules as check_partner_lead).
CREATE OR REPLACE FUNCTION public.lead_taken(_org text, _city text, _email text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.partner_leads l
     WHERE l.brand = 'project' AND l.status <> 'dubbel'
       AND NOT (l.status = 'geen_interesse' AND l.updated_at < now() - interval '6 months')
       AND lower(btrim(l.city)) = lower(btrim(_city))
       AND ((public.org_key(l.organisation, l.city) = public.org_key(_org, _city) AND public.org_key(_org, _city) <> '')
         OR (public.org_mail_domain(_email) IS NOT NULL
             AND public.org_mail_domain(l.contact_email) = public.org_mail_domain(_email))))
$$;
REVOKE ALL ON FUNCTION public.lead_taken(text, text, text) FROM PUBLIC, anon, authenticated;

-- ===== Intake: contactvormen, provincie en toestemming om te delen =====
ALTER TABLE public.school_intakes ADD COLUMN IF NOT EXISTS contact_ways text[];
ALTER TABLE public.school_intakes ADD COLUMN IF NOT EXISTS province text CHECK (char_length(province) <= 40);
ALTER TABLE public.school_intakes ADD COLUMN IF NOT EXISTS share_ok boolean NOT NULL DEFAULT false;

DROP FUNCTION IF EXISTS public.submit_school_intake(text, text, text, text, text, text, text, text, jsonb, text, text, uuid, boolean, text);
CREATE OR REPLACE FUNCTION public.submit_school_intake(
  _organisation text, _org_type text, _city text, _contact_name text, _contact_role text, _email text,
  _phone text, _preferred text, _answers jsonb, _advice text, _notes text, _via uuid, _privacy boolean,
  _ref text DEFAULT NULL, _contact_ways text[] DEFAULT NULL, _province text DEFAULT NULL,
  _share_ok boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  intake uuid;
  lead uuid;
  plain text := upper(regexp_replace(coalesce(_ref, ''), '[^A-Za-z0-9]', '', 'g'));
  partner uuid;
  ways text[] := ARRAY(SELECT DISTINCT w FROM unnest(coalesce(_contact_ways, '{}')) w
                        WHERE w IN ('chat', 'telefoon', 'video', 'bezoek', 'email'));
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
                                     preferred, answers, advice, notes, via_partner, contact_ways, province, share_ok)
  VALUES (btrim(_organisation), _org_type, btrim(_city), btrim(_contact_name), nullif(btrim(_contact_role), ''),
          lower(btrim(_email)), nullif(btrim(_phone), ''), _preferred, _answers, nullif(btrim(_advice), ''),
          nullif(btrim(_notes), ''), partner, nullif(ways, '{}'), nullif(btrim(coalesce(_province, '')), ''),
          coalesce(_share_ok, false))
  RETURNING id INTO intake;
  IF partner IS NOT NULL THEN
    -- Via a klantenzoeker: it counts as their customer. Already passed on by someone else? Then it stays theirs.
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
  ELSIF coalesce(_share_ok, false) AND cardinality(ways) > 0
        AND NOT public.lead_taken(_organisation, _city, _email) THEN
    -- No klantenzoeker yet and the school agreed: it becomes an assignment for passing klantenzoekers.
    INSERT INTO public.assignments (brand, organisation, org_type, city, province, contact_ways, question,
                                    contact_name, contact_role, email, phone, intake_id)
    VALUES ('project', btrim(_organisation), _org_type, btrim(_city), nullif(btrim(coalesce(_province, '')), ''),
            ways, nullif(btrim(_notes), ''), btrim(_contact_name), nullif(btrim(_contact_role), ''),
            lower(btrim(_email)), nullif(btrim(_phone), ''), intake);
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.submit_school_intake(text, text, text, text, text, text, text, text, jsonb, text, text, uuid, boolean, text, text[], text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_school_intake(text, text, text, text, text, text, text, text, jsonb, text, text, uuid, boolean, text, text[], text, boolean) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
