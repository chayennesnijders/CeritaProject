-- Update 84: geen komma meer vóór "en" en "of" in de teksten die CeritaProject zelf in de database zette:
-- de dagelijkse opdrachten (challenge_pool en daily_challenges) en de opdrachten voor ambassadeurs.
-- Teksten die leden zelf schreven (verhalen, berichten, dagboek) blijven precies zoals ze zijn.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.
BEGIN;

UPDATE public.challenge_pool
   SET title = regexp_replace(title, ', (en|of)( |$)', ' \1\2', 'g'),
       description = regexp_replace(description, ', (en|of)( |$)', ' \1\2', 'g')
 WHERE title ~ ', (en|of)( |$)' OR description ~ ', (en|of)( |$)';

UPDATE public.daily_challenges
   SET title = regexp_replace(title, ', (en|of)( |$)', ' \1\2', 'g'),
       description = regexp_replace(description, ', (en|of)( |$)', ' \1\2', 'g')
 WHERE title ~ ', (en|of)( |$)' OR description ~ ', (en|of)( |$)';

UPDATE public.ambassador_tasks
   SET title = regexp_replace(title, ', (en|of)( |$)', ' \1\2', 'g'),
       body = regexp_replace(body, ', (en|of)( |$)', ' \1\2', 'g')
 WHERE title ~ ', (en|of)( |$)' OR body ~ ', (en|of)( |$)';

COMMIT;
