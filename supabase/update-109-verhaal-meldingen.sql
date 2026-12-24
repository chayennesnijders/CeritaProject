-- Update 109: een seintje bij elk nieuw verhaal.
--  • Zodra een (ingepland) verhaal zichtbaar wordt, krijgt iedereen met meldingen aan een push
--    (binnen een kwartier, via de bestaande planner die elke 15 minuten draait; stille uren tellen mee).
--  • 16+-verhalen gaan alleen naar leden van 16 jaar en ouder. Ouders, leraren en klantenzoekers krijgen niets.
--  • Verhalen die al zichtbaar zijn, krijgen geen melding meer (ze worden nu als 'gemeld' gemarkeerd).
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS push_sent_at timestamptz;
UPDATE public.articles SET push_sent_at = now()
WHERE push_sent_at IS NULL AND is_published AND publish_at <= now();

-- Zorg dat de planner (elke 15 minuten) naar de app wijst.
DO $$ BEGIN
  IF to_regnamespace('cron') IS NOT NULL AND to_regprocedure('public.schedule_member_reminders(text)') IS NOT NULL THEN
    PERFORM public.schedule_member_reminders('https://app.ceritaproject.nl');
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
