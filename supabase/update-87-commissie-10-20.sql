-- Update 87 (na update 86): eerlijke commissie voor klantenzoekers (alleen de lespakketten).
-- 1. Per klant kies je wie heeft verkocht: 'lead' (de klantenzoeker bracht de klant aan, wij verkochten:
--    standaard 10%) of 'zelf' (de klantenzoeker verkocht zelf: standaard 20%). De percentages staan in
--    partner_settings en zijn aan te passen.
-- 2. Een commissieregel kan uitgaan van wat de school betaalde (base_amount): de database rekent dan zelf
--    het bedrag uit (amount = base_amount × percent / 100).
-- 3. Een commissie telt pas als de school heeft betaald (school_paid_at). Pas dan mag hij uitbetaald worden.
-- 4. Een annulering of terugbetaling zet een regel op vervallen (cancelled_at); hij telt dan niet meer mee.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

ALTER TABLE public.partner_leads ADD COLUMN IF NOT EXISTS sale_type text
  CHECK (sale_type IS NULL OR sale_type IN ('lead', 'zelf'));

ALTER TABLE public.partner_settings ADD COLUMN IF NOT EXISTS lead_percent numeric(5, 2) NOT NULL DEFAULT 10
  CHECK (lead_percent BETWEEN 0 AND 100);
ALTER TABLE public.partner_settings ADD COLUMN IF NOT EXISTS self_percent numeric(5, 2) NOT NULL DEFAULT 20
  CHECK (self_percent BETWEEN 0 AND 100);

ALTER TABLE public.partner_payouts ADD COLUMN IF NOT EXISTS base_amount numeric(10, 2) CHECK (base_amount >= 0);
ALTER TABLE public.partner_payouts ADD COLUMN IF NOT EXISTS percent numeric(5, 2) CHECK (percent BETWEEN 0 AND 100);
ALTER TABLE public.partner_payouts ADD COLUMN IF NOT EXISTS school_paid_at timestamptz;
ALTER TABLE public.partner_payouts ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
ALTER TABLE public.partner_payouts ADD COLUMN IF NOT EXISTS cancel_note text CHECK (char_length(cancel_note) <= 200);

-- Lines from before this update were added once the money was in: they count as paid by the school.
UPDATE public.partner_payouts SET school_paid_at = created_at
 WHERE school_paid_at IS NULL AND base_amount IS NULL AND created_at < '2026-12-19';

-- Paying out a commission is only possible once the school has paid.
ALTER TABLE public.partner_payouts DROP CONSTRAINT IF EXISTS partner_payouts_paid_after_school;
ALTER TABLE public.partner_payouts ADD CONSTRAINT partner_payouts_paid_after_school
  CHECK (paid_at IS NULL OR school_paid_at IS NOT NULL);

-- The owner of the line is whoever passed the lead on (as before), and the amount follows from what
-- the school paid when that is filled in.
CREATE OR REPLACE FUNCTION public.payout_partner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.lead_id IS DISTINCT FROM OLD.lead_id THEN
    SELECT partner_id INTO NEW.partner_id FROM public.partner_leads WHERE id = NEW.lead_id;
  END IF;
  IF NEW.base_amount IS NOT NULL AND NEW.percent IS NOT NULL THEN
    NEW.amount := round(NEW.base_amount * NEW.percent / 100, 2);
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS payout_partner ON public.partner_payouts;
CREATE TRIGGER payout_partner BEFORE INSERT OR UPDATE ON public.partner_payouts
  FOR EACH ROW EXECUTE FUNCTION public.payout_partner();

NOTIFY pgrst, 'reload schema';
