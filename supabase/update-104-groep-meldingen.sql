-- Update 104: zelf kiezen voor meldingen bij alle berichten in een groep.
-- Standaard krijg je in een groep alleen een melding bij een reactie op jou, een @vermelding of een
-- uitnodiging. In het ⋯-menu van een groep kun je nu 'Meldingen voor alle berichten' aanzetten.
-- Het staat voor iedereen uit tot je het zelf aanzet; je eigen rij in group_prefs (alleen jij).
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

ALTER TABLE public.group_prefs ADD COLUMN IF NOT EXISTS notify_all boolean NOT NULL DEFAULT false;

NOTIFY pgrst, 'reload schema';
