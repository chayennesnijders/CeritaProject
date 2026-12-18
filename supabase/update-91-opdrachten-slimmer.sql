-- Update 91 (na update 90): opdrachten slimmer.
-- 1. 24 uur: een uitnodiging waar niet binnen 24 uur op is gereageerd, vervalt en gaat vanzelf naar de
--    volgende passende klantenzoeker. Dat gebeurt elke keer als iemand het portaal of Beheer opent
--    (sweep_assignments), en elk kwartier als pg_cron aan staat.
-- 2. Pauze: een klantenzoeker kan zichzelf even op 'niet beschikbaar' zetten (partner_prefs.paused).
-- 3. Opvolgen: wie een opdracht aanneemt, tikt binnen 3 dagen op 'Contact opgenomen'. Gebeurt dat niet
--    (en staat de klant ook nog niet verder dan 'nieuw'), dan gaat de opdracht terug naar de pool.
-- 4. Eerlijk verdelen: eerst wie het minst bezig is, dan wie geen opdrachten liet teruggaan, dan wie
--    de laatste 30 dagen de minste uitnodigingen kreeg. Klantenzoekers zien hun eigen cijfers
--    (my_assignment_stats), beheerders die van iedereen.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

ALTER TABLE public.partner_prefs ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false;
ALTER TABLE public.assignments ADD COLUMN IF NOT EXISTS contacted_at timestamptz;
ALTER TABLE public.assignment_invites DROP CONSTRAINT IF EXISTS assignment_invites_status_check;
ALTER TABLE public.assignment_invites ADD CONSTRAINT assignment_invites_status_check
  CHECK (status IN ('uitgenodigd', 'geaccepteerd', 'afgewezen', 'vervallen', 'teruggegeven'));

-- Matching, now also without paused klantenzoekers and in a fairer order.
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

-- The clean-up: lapse invitations older than 24 hours, send assignments without follow-up back to the
-- pool after 3 days, and look for new klantenzoekers for every open assignment.
CREATE OR REPLACE FUNCTION public.sweep_assignments()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r record;
BEGIN
  UPDATE public.assignment_invites SET status = 'vervallen', answered_at = now()
   WHERE status = 'uitgenodigd' AND created_at < now() - interval '24 hours';
  FOR r IN
    SELECT a.id, a.partner_id, a.lead_id FROM public.assignments a
      LEFT JOIN public.partner_leads l ON l.id = a.lead_id
     WHERE a.status = 'toegewezen' AND a.contacted_at IS NULL
       AND a.assigned_at < now() - interval '3 days'
       AND coalesce(l.status, 'nieuw') = 'nieuw'
       AND NOT EXISTS (SELECT 1 FROM public.partner_payouts p WHERE p.lead_id = a.lead_id)
  LOOP
    DELETE FROM public.partner_leads WHERE id = r.lead_id;
    UPDATE public.assignment_invites SET status = 'teruggegeven', answered_at = now()
     WHERE assignment_id = r.id AND partner_id = r.partner_id;
    UPDATE public.assignments SET status = 'open', partner_id = NULL, lead_id = NULL, assigned_at = NULL
     WHERE id = r.id;
  END LOOP;
  FOR r IN SELECT id FROM public.assignments WHERE status = 'open' LOOP
    PERFORM public._match_assignment(r.id);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.sweep_assignments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sweep_assignments() TO authenticated;

-- Every quarter of an hour as well, when pg_cron is on (Supabase → Database → Extensions → pg_cron).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('cerita-opdrachten', '*/15 * * * *', 'SELECT public.sweep_assignments()');
  END IF;
END $$;

-- My invitations, now with the deadline and whether I already got in touch. The clean-up runs first.
DROP FUNCTION IF EXISTS public.my_assignments();
CREATE OR REPLACE FUNCTION public.my_assignments()
RETURNS TABLE (
  id uuid, brand text, invite_status text, invited_at timestamptz, status text, mine boolean,
  org_type text, city text, province text, contact_ways text[], question text,
  organisation text, contact_name text, contact_role text, email text, phone text, lead_id uuid,
  answer_before timestamptz, contact_before timestamptz, contacted_at timestamptz)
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
         CASE WHEN a.partner_id = auth.uid() THEN a.contacted_at END
    FROM public.assignment_invites i
    JOIN public.assignments a ON a.id = i.assignment_id
   WHERE i.partner_id = auth.uid()
     AND i.status IN ('uitgenodigd', 'geaccepteerd')
   ORDER BY i.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.my_assignments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_assignments() TO authenticated;

-- "Contact opgenomen": the assignment stays mine.
CREATE OR REPLACE FUNCTION public.mark_assignment_contacted(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.assignments SET contacted_at = now()
   WHERE id = _id AND partner_id = auth.uid() AND status = 'toegewezen' AND contacted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deze opdracht is niet (meer) van jou.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.mark_assignment_contacted(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_assignment_contacted(uuid) TO authenticated;

-- My own numbers: invitations, accepted, declined, lapsed, given back, and what came of them.
CREATE OR REPLACE FUNCTION public.my_assignment_stats()
RETURNS TABLE (invited bigint, accepted bigint, declined bigint, lapsed bigint, returned bigint,
               conversations bigint, customers bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*),
         count(*) FILTER (WHERE i.status = 'geaccepteerd'),
         count(*) FILTER (WHERE i.status = 'afgewezen'),
         count(*) FILTER (WHERE i.status = 'vervallen'),
         count(*) FILTER (WHERE i.status = 'teruggegeven'),
         count(*) FILTER (WHERE i.status = 'geaccepteerd' AND l.status IN ('afspraak', 'gesprek_gehad', 'licentie')),
         count(*) FILTER (WHERE i.status = 'geaccepteerd' AND l.status = 'licentie')
    FROM public.assignment_invites i
    JOIN public.assignments a ON a.id = i.assignment_id
    LEFT JOIN public.partner_leads l ON l.id = a.lead_id AND a.partner_id = i.partner_id
   WHERE i.partner_id = auth.uid()
$$;
REVOKE ALL ON FUNCTION public.my_assignment_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_assignment_stats() TO authenticated;

-- Admins rematch through the same clean-up (24 hours instead of 2 days).
CREATE OR REPLACE FUNCTION public.admin_rematch_assignment(_id uuid)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  PERFORM public.sweep_assignments();
  RETURN public._match_assignment(_id);
END $$;
REVOKE ALL ON FUNCTION public.admin_rematch_assignment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_rematch_assignment(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
