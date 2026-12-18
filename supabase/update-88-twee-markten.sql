-- Update 88 (na update 87): twee markten voor de lespakketten.
-- Onderwijs (basisschool, middelbare school, mbo, praktijkonderwijs, speciaal onderwijs, hbo) en
-- jeugd en welzijn (jongerenwerk, jeugdzorg, psychologenpraktijken, coaches, buurthuizen, verenigingen,
-- gemeenten). Nieuwe soorten: pro, so, praktijk, coach, buurthuis, vereniging. De markt volgt uit de
-- soort (ORG_TYPES en marketOf in src/lib/partner.ts).
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

ALTER TABLE public.partner_leads DROP CONSTRAINT IF EXISTS partner_leads_org_type_check;
ALTER TABLE public.partner_leads ADD CONSTRAINT partner_leads_org_type_check CHECK (org_type IN (
  'po', 'vo', 'mbo', 'pro', 'so', 'hbo',
  'jongerenwerk', 'zorg', 'praktijk', 'coach', 'buurthuis', 'vereniging', 'gemeente', 'anders',
  'ondernemer', 'mkb', 'stichting', 'bedrijf'));

ALTER TABLE public.school_intakes DROP CONSTRAINT IF EXISTS school_intakes_org_type_check;
ALTER TABLE public.school_intakes ADD CONSTRAINT school_intakes_org_type_check CHECK (org_type IN (
  'po', 'vo', 'mbo', 'pro', 'so', 'hbo',
  'jongerenwerk', 'zorg', 'praktijk', 'coach', 'buurthuis', 'vereniging', 'gemeente', 'anders'));
