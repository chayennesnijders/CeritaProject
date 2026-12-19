-- Update 92 (na update 91): de CeritaStudio-verkoopschool en twee rollen.
--
-- Twee trainingen (src/lib/training.ts):
-- * basis (verplicht): 4 lessen, oefenportaal en een toets. Vanaf 80% gaat het portaal open
--   (is_basis_trained). Dan ben je LEADPARTNER: je zoekt en meldt organisaties aan.
-- * groot (vrijwillig): 3 lessen en een tweede toets, daarna goedkeuring door de beheerder (of vanzelf
--   als partner_settings.training_auto_approve aan staat). Dan ben je SALESPARTNER (is_certified):
--   alleen salespartners krijgen verkoopopdrachten.
-- Elke toets trekt 10 willekeurige vragen uit de bank van dat niveau (start_training_quiz) en de
-- database kijkt na (submit_training_quiz): de goede antwoorden staan alleen hier.
-- Partners die er al waren vóór deze update, hoeven de basistraining niet over te doen.
--
-- Commissie (partner_settings.lead_percent en sales_percent, standaard 10 en 10):
-- * leadpartner én salespartner zijn verschillende mensen: 10% + 10%;
-- * één persoon doet beide: 20%;
-- * school kwam zelf via de intake (geen leadpartner): alleen de salespartner, 10%.
-- admin_add_payment maakt per betaling van de school vanzelf de juiste commissieregels (partner_payouts.role).
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

-- ===== Trainingen =====
ALTER TABLE public.partner_settings ADD COLUMN IF NOT EXISTS training_auto_approve boolean NOT NULL DEFAULT false;
ALTER TABLE public.partner_settings ADD COLUMN IF NOT EXISTS sales_percent numeric(5, 2) NOT NULL DEFAULT 10
  CHECK (sales_percent BETWEEN 0 AND 100);

CREATE TABLE IF NOT EXISTS public.partner_training (
  user_id uuid NOT NULL REFERENCES public.partners(user_id) ON DELETE CASCADE,
  level text NOT NULL CHECK (level IN ('basis', 'groot')),
  lessons_done text[] NOT NULL DEFAULT '{}',
  practice_done text[] NOT NULL DEFAULT '{}',
  quiz_set text[],
  quiz_started_at timestamptz,
  quiz_attempts int NOT NULL DEFAULT 0,
  quiz_best int CHECK (quiz_best BETWEEN 0 AND 100),
  passed_at timestamptz,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, level)
);
ALTER TABLE public.partner_training ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.partner_training FROM anon, authenticated;
GRANT SELECT ON public.partner_training TO authenticated;
GRANT ALL ON public.partner_training TO service_role;
DROP POLICY IF EXISTS "own training or admin" ON public.partner_training;
CREATE POLICY "own training or admin" ON public.partner_training FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- Partners from before this update keep their portal: their basistraining counts as done.
INSERT INTO public.partner_training (user_id, level, passed_at, approved_at)
SELECT user_id, 'basis', now(), now() FROM public.partners WHERE created_at < '2026-12-20'
ON CONFLICT (user_id, level) DO NOTHING;

-- The right answers per level. Only functions in this file read them; nobody can call this from the app.
CREATE OR REPLACE FUNCTION public.training_answer_key(_level text)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _level
    WHEN 'basis' THEN '{"b1":"b","b2":"b","b3":"a","b4":"a","b5":"b","b6":"b","b7":"b","b8":"b","b9":"a","b10":"b","b11":"a","b12":"a","b13":"a","b14":"a","b15":"b","b16":"c"}'::jsonb
    WHEN 'groot' THEN '{"g1":"a","g2":"b","g3":"b","g4":"a","g5":"b","g6":"a","g7":"a","g8":"a","g9":"b","g10":"b","g11":"a","g12":"a","g13":"b","g14":"a"}'::jsonb
  END
$$;
REVOKE ALL ON FUNCTION public.training_answer_key(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.training_lessons(_level text)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _level
    WHEN 'basis' THEN ARRAY['kennen', 'systeem', 'vinden', 'commissie']
    WHEN 'groot' THEN ARRAY['gesprek', 'contracten', 'oefenen']
  END
$$;

-- Leadpartner: the basistraining passed (admins count too, to look around).
CREATE OR REPLACE FUNCTION public.is_basis_trained(_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.partner_training WHERE user_id = _user AND level = 'basis' AND passed_at IS NOT NULL)
      OR public.has_role(_user, 'admin')
$$;
GRANT EXECUTE ON FUNCTION public.is_basis_trained(uuid) TO authenticated;

-- Salespartner: the salestraining passed and approved.
CREATE OR REPLACE FUNCTION public.is_certified(_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.partner_training WHERE user_id = _user AND level = 'groot' AND approved_at IS NOT NULL)
$$;
GRANT EXECUTE ON FUNCTION public.is_certified(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.complete_training_lesson(_level text, _lesson text)
RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  done text[];
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_partner(auth.uid()) THEN
    RAISE EXCEPTION 'De training is er voor actieve klantenzoekers.';
  END IF;
  IF NOT coalesce(_lesson = ANY (public.training_lessons(_level)), false) THEN
    RAISE EXCEPTION 'Deze les kennen we niet.';
  END IF;
  IF _level = 'groot' AND NOT public.is_basis_trained(auth.uid()) THEN
    RAISE EXCEPTION 'Rond eerst de basistraining af.';
  END IF;
  INSERT INTO public.partner_training (user_id, level, lessons_done) VALUES (auth.uid(), _level, ARRAY[_lesson])
  ON CONFLICT (user_id, level) DO UPDATE SET
    lessons_done = CASE WHEN _lesson = ANY (partner_training.lessons_done) THEN partner_training.lessons_done
                        ELSE partner_training.lessons_done || _lesson END,
    updated_at = now()
  RETURNING lessons_done INTO done;
  RETURN done;
END $$;
REVOKE ALL ON FUNCTION public.complete_training_lesson(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_training_lesson(text, text) TO authenticated;

-- A practice task in the oefenportaal is done (only for the progress bar; practice itself saves nothing).
CREATE OR REPLACE FUNCTION public.complete_training_practice(_task text)
RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  done text[];
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_partner(auth.uid()) THEN
    RAISE EXCEPTION 'De training is er voor actieve klantenzoekers.';
  END IF;
  IF _task NOT IN ('klant', 'opdracht', 'gesprek', 'commissie') THEN RAISE EXCEPTION 'Deze oefening kennen we niet.'; END IF;
  INSERT INTO public.partner_training (user_id, level, practice_done) VALUES (auth.uid(), 'basis', ARRAY[_task])
  ON CONFLICT (user_id, level) DO UPDATE SET
    practice_done = CASE WHEN _task = ANY (partner_training.practice_done) THEN partner_training.practice_done
                         ELSE partner_training.practice_done || _task END,
    updated_at = now()
  RETURNING practice_done INTO done;
  RETURN done;
END $$;
REVOKE ALL ON FUNCTION public.complete_training_practice(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_training_practice(text) TO authenticated;

-- A new test: 10 random questions from the bank of that level, different every time.
CREATE OR REPLACE FUNCTION public.start_training_quiz(_level text)
RETURNS TABLE (questions text[], started_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t public.partner_training%ROWTYPE;
  drawn text[];
BEGIN
  SELECT * INTO t FROM public.partner_training WHERE user_id = auth.uid() AND level = _level FOR UPDATE;
  IF NOT FOUND OR NOT (public.training_lessons(_level) <@ t.lessons_done) THEN
    RAISE EXCEPTION 'Rond eerst alle lessen af.';
  END IF;
  SELECT array_agg(k ORDER BY random()) INTO drawn
    FROM (SELECT k FROM jsonb_object_keys(public.training_answer_key(_level)) k ORDER BY random() LIMIT 10) x;
  UPDATE public.partner_training SET quiz_set = drawn, quiz_started_at = now(), updated_at = now()
   WHERE user_id = auth.uid() AND level = _level;
  RETURN QUERY SELECT drawn, now();
END $$;
REVOKE ALL ON FUNCTION public.start_training_quiz(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_training_quiz(text) TO authenticated;

-- Hand in: only the drawn questions count, once; then a new draw is needed. Basis: 80% opens the portal.
-- Groot: 80% means passed; certified once approved (or straight away with training_auto_approve).
CREATE OR REPLACE FUNCTION public.submit_training_quiz(_level text, _answers jsonb)
RETURNS TABLE (score int, right_answers int, passed boolean, certified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t public.partner_training%ROWTYPE;
  k jsonb := public.training_answer_key(_level);
  hits int;
  pct int;
  auto boolean;
BEGIN
  SELECT * INTO t FROM public.partner_training WHERE user_id = auth.uid() AND level = _level FOR UPDATE;
  IF NOT FOUND OR t.quiz_set IS NULL THEN
    RAISE EXCEPTION 'Start eerst een nieuwe toets.';
  END IF;
  SELECT count(*) INTO hits FROM unnest(t.quiz_set) q WHERE coalesce(_answers ->> q, '') = k ->> q;
  pct := round(hits * 100.0 / cardinality(t.quiz_set));
  SELECT coalesce(training_auto_approve, false) INTO auto FROM public.partner_settings LIMIT 1;
  UPDATE public.partner_training SET
    quiz_set = NULL,
    quiz_attempts = quiz_attempts + 1,
    quiz_best = greatest(coalesce(quiz_best, 0), pct),
    passed_at = CASE WHEN passed_at IS NULL AND pct >= 80 THEN now() ELSE passed_at END,
    approved_at = CASE WHEN approved_at IS NULL AND pct >= 80 AND (_level = 'basis' OR coalesce(auto, false))
                       THEN now() ELSE approved_at END,
    updated_at = now()
   WHERE user_id = auth.uid() AND level = _level
  RETURNING * INTO t;
  RETURN QUERY SELECT pct, hits, pct >= 80, (_level = 'groot' AND t.approved_at IS NOT NULL);
END $$;
REVOKE ALL ON FUNCTION public.submit_training_quiz(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_training_quiz(text, jsonb) TO authenticated;

-- The owner approves (or withdraws) someone as salespartner.
CREATE OR REPLACE FUNCTION public.admin_approve_training(_user uuid, _ok boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  UPDATE public.partner_training
     SET approved_at = CASE WHEN _ok THEN coalesce(approved_at, now()) ELSE NULL END, updated_at = now()
   WHERE user_id = _user AND level = 'groot' AND (passed_at IS NOT NULL OR NOT _ok);
  IF NOT FOUND THEN RAISE EXCEPTION 'Deze klantenzoeker is nog niet geslaagd voor de salestraining.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.admin_approve_training(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_approve_training(uuid, boolean) TO authenticated;

-- ===== Leadpartner: pas na de basistraining klanten doorgeven =====
CREATE OR REPLACE FUNCTION public.check_partner_lead()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'nieuw'; NEW.earned := NULL; NEW.paid_at := NULL; NEW.admin_note := NULL;
    NEW.deal := NULL; NEW.revenue := NULL;
    -- Only accepting an assignment makes someone the seller of a new customer: that is themselves.
    IF NEW.sales_partner_id IS DISTINCT FROM NEW.partner_id THEN NEW.sales_partner_id := NULL; END IF;
    IF NOT public.is_basis_trained(NEW.partner_id) THEN
      RAISE EXCEPTION 'Rond eerst de basistraining af, dan kun je klanten doorgeven.';
    END IF;
    IF NEW.brand <> 'project' THEN
      RAISE EXCEPTION 'Klantenzoekers geven alleen scholen en organisaties door voor de lespakketten.';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.partner_leads l
       WHERE l.brand = NEW.brand AND l.status <> 'dubbel'
         AND NOT (l.status = 'geen_interesse' AND l.updated_at < now() - interval '6 months')
         AND lower(btrim(l.city)) = lower(btrim(NEW.city))
         AND ((public.org_key(l.organisation, l.city) = public.org_key(NEW.organisation, NEW.city)
               AND public.org_key(NEW.organisation, NEW.city) <> '')
           OR (public.org_mail_domain(NEW.contact_email) IS NOT NULL
               AND public.org_mail_domain(l.contact_email) = public.org_mail_domain(NEW.contact_email)))) THEN
      RAISE EXCEPTION 'Deze klant is al doorgegeven. Kies een andere.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- ===== Salespartner per klant =====
ALTER TABLE public.partner_leads ADD COLUMN IF NOT EXISTS sales_partner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
-- false when nobody brought the customer in (it came through the intake and became an assignment).
ALTER TABLE public.partner_leads ADD COLUMN IF NOT EXISTS lead_share boolean NOT NULL DEFAULT true;

-- Only salespartners can sell, and sale_type follows: 'zelf' when the leadpartner sold it too.
CREATE OR REPLACE FUNCTION public.guard_sales_partner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.sales_partner_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.sales_partner_id IS DISTINCT FROM NEW.sales_partner_id)
     AND NOT public.is_certified(NEW.sales_partner_id) THEN
    RAISE EXCEPTION 'Alleen salespartners (geslaagd voor de salestraining) kunnen een verkoop afronden.';
  END IF;
  NEW.sale_type := CASE WHEN NEW.sales_partner_id IS NOT NULL AND NEW.sales_partner_id = NEW.partner_id
                         THEN 'zelf' ELSE 'lead' END;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_self_sale ON public.partner_leads;
DROP TRIGGER IF EXISTS guard_sales_partner ON public.partner_leads;
CREATE TRIGGER guard_sales_partner BEFORE INSERT OR UPDATE OF sales_partner_id, sale_type ON public.partner_leads
  FOR EACH ROW EXECUTE FUNCTION public.guard_sales_partner();

-- A salespartner also reads the customers they sell to.
DROP POLICY IF EXISTS "sales partner reads leads" ON public.partner_leads;
CREATE POLICY "sales partner reads leads" ON public.partner_leads FOR SELECT TO authenticated
  USING (sales_partner_id = auth.uid());

-- ===== Commissieregels per rol =====
ALTER TABLE public.partner_payouts ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'lead'
  CHECK (role IN ('lead', 'sales', 'beide'));
ALTER TABLE public.partner_payouts ADD COLUMN IF NOT EXISTS payment_id uuid;

-- Who a line belongs to follows its role: the leadpartner, the salespartner, or one person for both.
CREATE OR REPLACE FUNCTION public.payout_partner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  l public.partner_leads%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.lead_id IS DISTINCT FROM OLD.lead_id OR NEW.role IS DISTINCT FROM OLD.role THEN
    SELECT * INTO l FROM public.partner_leads WHERE id = NEW.lead_id;
    NEW.partner_id := CASE WHEN NEW.role = 'sales' THEN l.sales_partner_id ELSE l.partner_id END;
    IF NEW.partner_id IS NULL THEN RAISE EXCEPTION 'Deze klant heeft nog geen salespartner.'; END IF;
  END IF;
  IF NEW.base_amount IS NOT NULL AND NEW.percent IS NOT NULL THEN
    NEW.amount := round(NEW.base_amount * NEW.percent / 100, 2);
  END IF;
  RETURN NEW;
END $$;

-- One payment of a school: the right commission lines in one go (10% + 10%, 20%, or only 10%).
CREATE OR REPLACE FUNCTION public.admin_add_payment(_lead uuid, _base numeric, _label text)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  l public.partner_leads%ROWTYPE;
  s public.partner_settings%ROWTYPE;
  pay uuid := gen_random_uuid();
  lp numeric;
  sp numeric;
  n int := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  IF _base IS NULL OR _base < 0 THEN RAISE EXCEPTION 'Vul in wat de school betaalde.'; END IF;
  SELECT * INTO l FROM public.partner_leads WHERE id = _lead;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deze klant bestaat niet.'; END IF;
  SELECT * INTO s FROM public.partner_settings LIMIT 1;
  lp := coalesce(s.lead_percent, 10);
  sp := coalesce(s.sales_percent, 10);
  IF l.lead_share AND l.sales_partner_id IS NOT NULL AND l.sales_partner_id = l.partner_id THEN
    INSERT INTO public.partner_payouts (lead_id, role, base_amount, percent, amount, label, payment_id)
    VALUES (_lead, 'beide', _base, lp + sp, 0, left(btrim(_label), 120), pay);
    n := 1;
  ELSE
    IF l.lead_share THEN
      INSERT INTO public.partner_payouts (lead_id, role, base_amount, percent, amount, label, payment_id)
      VALUES (_lead, 'lead', _base, lp, 0, left(btrim(_label), 120), pay);
      n := n + 1;
    END IF;
    IF l.sales_partner_id IS NOT NULL THEN
      INSERT INTO public.partner_payouts (lead_id, role, base_amount, percent, amount, label, payment_id)
      VALUES (_lead, 'sales', _base, sp, 0, left(btrim(_label), 120), pay);
      n := n + 1;
    END IF;
  END IF;
  IF n = 0 THEN RAISE EXCEPTION 'Er is niemand die commissie krijgt voor deze klant.'; END IF;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.admin_add_payment(uuid, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_add_payment(uuid, numeric, text) TO authenticated;

-- ===== Verkoopopdrachten alleen voor salespartners =====
ALTER TABLE public.assignments ADD COLUMN IF NOT EXISTS expected_value numeric(10, 2) CHECK (expected_value >= 0);
-- true when the assignment was made from a leadpartner's customer (the lead already exists).
ALTER TABLE public.assignments ADD COLUMN IF NOT EXISTS from_lead boolean NOT NULL DEFAULT false;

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
    SELECT p.user_id, pr.capacity,
           (SELECT count(*) FROM public.assignments x WHERE x.partner_id = p.user_id AND x.status = 'toegewezen') AS busy,
           (SELECT count(*) FROM public.assignment_invites r WHERE r.partner_id = p.user_id AND r.status = 'teruggegeven') AS returned,
           (SELECT count(*) FROM public.assignment_invites r WHERE r.partner_id = p.user_id AND r.created_at > now() - interval '30 days') AS recent
      FROM public.partners p
      JOIN public.partner_prefs pr ON pr.user_id = p.user_id
     WHERE p.active AND NOT pr.paused
       AND public.is_certified(p.user_id)
       AND a.brand = ANY (pr.brands)
       AND (CASE WHEN pr.reach = 'afstand' THEN array_remove(pr.ways, 'bezoek') ELSE pr.ways END) && a.contact_ways
       AND (pr.reach IN ('nl', 'afstand') OR (pr.reach = 'regio' AND pr.province IS NOT NULL AND pr.province = a.province))
       AND NOT EXISTS (SELECT 1 FROM public.assignment_invites i WHERE i.assignment_id = _id AND i.partner_id = p.user_id)
  ) m
  WHERE m.capacity IS NULL OR m.busy < m.capacity
  ORDER BY m.busy, m.returned, m.recent, random()
  LIMIT need;
  GET DIAGNOSTICS added = ROW_COUNT;
  RETURN added;
END $$;
REVOKE ALL ON FUNCTION public._match_assignment(uuid) FROM PUBLIC, anon, authenticated;

-- CeritaStudio turns a leadpartner's customer into a sales assignment.
CREATE OR REPLACE FUNCTION public.admin_assignment_from_lead(_lead uuid, _ways text[], _expected numeric, _question text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  l public.partner_leads%ROWTYPE;
  aid uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  SELECT * INTO l FROM public.partner_leads WHERE id = _lead;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deze klant bestaat niet.'; END IF;
  IF l.sales_partner_id IS NOT NULL THEN RAISE EXCEPTION 'Deze klant heeft al een salespartner.'; END IF;
  IF EXISTS (SELECT 1 FROM public.assignments WHERE lead_id = _lead AND status <> 'gesloten') THEN
    RAISE EXCEPTION 'Voor deze klant loopt al een verkoopopdracht.';
  END IF;
  INSERT INTO public.assignments (brand, organisation, org_type, city, contact_ways, question, contact_name,
                                  contact_role, email, phone, lead_id, from_lead, expected_value)
  VALUES (l.brand, l.organisation, l.org_type, l.city, _ways, nullif(btrim(coalesce(_question, '')), ''),
          l.contact_name, l.contact_role, l.contact_email, l.contact_phone, _lead, true, _expected)
  RETURNING id INTO aid;
  RETURN aid;
END $$;
REVOKE ALL ON FUNCTION public.admin_assignment_from_lead(uuid, text[], numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_assignment_from_lead(uuid, text[], numeric, text) TO authenticated;

-- Accept: from a leadpartner's customer the accepter becomes its salespartner; from the intake a new
-- customer is made for them, without a lead share.
CREATE OR REPLACE FUNCTION public.accept_assignment(_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a public.assignments%ROWTYPE;
  pr public.partner_prefs%ROWTYPE;
  busy int;
  lead uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_partner(auth.uid()) OR NOT public.is_certified(auth.uid()) THEN
    RAISE EXCEPTION 'Alleen salespartners kunnen verkoopopdrachten aannemen.';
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
  IF a.from_lead AND a.lead_id IS NOT NULL THEN
    UPDATE public.partner_leads SET sales_partner_id = auth.uid() WHERE id = a.lead_id;
    lead := a.lead_id;
  ELSE
    BEGIN
      INSERT INTO public.partner_leads (partner_id, brand, organisation, org_type, city, contact_name, contact_role,
                                        contact_email, contact_phone, notes, lead_share, sales_partner_id)
      VALUES (auth.uid(), a.brand, a.organisation, a.org_type, a.city, a.contact_name, a.contact_role,
              a.email, a.phone, left('Opdracht. ' || coalesce(a.question, ''), 1000), false, auth.uid())
      RETURNING id INTO lead;
    EXCEPTION WHEN raise_exception OR check_violation THEN
      UPDATE public.assignments SET status = 'gesloten' WHERE id = _id;
      UPDATE public.assignment_invites SET status = 'vervallen', answered_at = now()
       WHERE assignment_id = _id AND status = 'uitgenodigd';
      RAISE EXCEPTION 'Deze klant hoort al bij iemand anders. De opdracht is gesloten.';
    END;
  END IF;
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

-- The clean-up, now also for assignments made from a leadpartner's customer: going back to the pool only
-- takes the salespartner off; the customer stays with the leadpartner.
CREATE OR REPLACE FUNCTION public.sweep_assignments()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r record;
BEGIN
  UPDATE public.assignment_invites SET status = 'vervallen', answered_at = now()
   WHERE status = 'uitgenodigd' AND created_at < now() - interval '24 hours';
  FOR r IN
    SELECT a.id, a.partner_id, a.lead_id, a.from_lead FROM public.assignments a
      LEFT JOIN public.partner_leads l ON l.id = a.lead_id
     WHERE a.status = 'toegewezen' AND a.contacted_at IS NULL
       AND a.assigned_at < now() - interval '3 days'
       AND (a.from_lead OR coalesce(l.status, 'nieuw') = 'nieuw')
       AND NOT EXISTS (SELECT 1 FROM public.partner_payouts p
                        WHERE p.lead_id = a.lead_id AND (NOT a.from_lead OR p.role IN ('sales', 'beide')))
  LOOP
    IF r.from_lead THEN
      UPDATE public.partner_leads SET sales_partner_id = NULL WHERE id = r.lead_id;
    ELSE
      DELETE FROM public.partner_leads WHERE id = r.lead_id;
    END IF;
    UPDATE public.assignment_invites SET status = 'teruggegeven', answered_at = now()
     WHERE assignment_id = r.id AND partner_id = r.partner_id;
    UPDATE public.assignments SET status = 'open', partner_id = NULL,
           lead_id = CASE WHEN r.from_lead THEN r.lead_id END, assigned_at = NULL
     WHERE id = r.id;
  END LOOP;
  FOR r IN SELECT id FROM public.assignments WHERE status = 'open' LOOP
    PERFORM public._match_assignment(r.id);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.sweep_assignments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sweep_assignments() TO authenticated;

-- My invitations, now with the product (brand) and the expected sales value.
DROP FUNCTION IF EXISTS public.my_assignments();
CREATE OR REPLACE FUNCTION public.my_assignments()
RETURNS TABLE (
  id uuid, brand text, invite_status text, invited_at timestamptz, status text, mine boolean,
  org_type text, city text, province text, contact_ways text[], question text,
  organisation text, contact_name text, contact_role text, email text, phone text, lead_id uuid,
  answer_before timestamptz, contact_before timestamptz, contacted_at timestamptz,
  expected_value numeric, from_lead boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.sweep_assignments();
  RETURN QUERY
  SELECT a.id, a.brand, i.status, i.created_at, a.status, a.partner_id = auth.uid(),
         a.org_type, a.city, a.province, a.contact_ways, a.question,
         CASE WHEN a.partner_id = auth.uid() THEN a.organisation END,
         CASE WHEN a.partner_id = auth.uid() THEN a.contact_name END,
         CASE WHEN a.partner_id = auth.uid() THEN a.contact_role END,
         CASE WHEN a.partner_id = auth.uid() THEN a.email END,
         CASE WHEN a.partner_id = auth.uid() THEN a.phone END,
         CASE WHEN a.partner_id = auth.uid() THEN a.lead_id END,
         i.created_at + interval '24 hours',
         CASE WHEN a.partner_id = auth.uid() THEN a.assigned_at + interval '3 days' END,
         CASE WHEN a.partner_id = auth.uid() THEN a.contacted_at END,
         a.expected_value, a.from_lead
    FROM public.assignment_invites i
    JOIN public.assignments a ON a.id = i.assignment_id
   WHERE i.partner_id = auth.uid()
     AND i.status IN ('uitgenodigd', 'geaccepteerd')
   ORDER BY i.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.my_assignments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_assignments() TO authenticated;

NOTIFY pgrst, 'reload schema';
