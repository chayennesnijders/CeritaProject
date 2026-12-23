-- Controle van update 103 tot en met 106. Dit verandert NIETS: het leest alleen en laat per
-- controle zien of het klopt (✅) of niet (❌). Plak dit in Supabase → SQL Editor en klik Run.
-- Staat er ergens ❌? Draai dan de update uit de kolom 'update' nog een keer.

WITH checks(nr, onderdeel, upd, ok) AS (
  VALUES
  -- 103: scheldwoorden
  (1, 'Nieuwe scheldwoorden worden verborgen (loser, vieze hond)', '103',
     public.censor('wat een loser') = 'wat een ✱✱✱' AND public.censor('vieze hond') = '✱✱✱'),
  (2, 'Gewone zinnen blijven staan (mijn hond)', '103',
     public.censor('Lulu is mijn hond') = 'Lulu is mijn hond'),
  (3, 'Scheldwoordenfilter staat weer aan op berichten, reacties en privéchats', '103',
     (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
      WHERE t.tgname = 'hide_mean_words' AND t.tgenabled = 'O'
        AND c.relname IN ('posts', 'post_comments', 'direct_messages')) = 3),

  -- 104: meldingen per groep
  (4, 'Kolom group_prefs.notify_all bestaat (standaard uit)', '104',
     EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'group_prefs' AND column_name = 'notify_all'
               AND column_default = 'false')),

  -- 105: telefoons
  (5, 'Tabel user_platforms bestaat met beveiliging aan', '105',
     COALESCE((SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.user_platforms')), false)),
  (6, 'Leden kunnen user_platforms niet zelf lezen', '105',
     CASE WHEN to_regclass('public.user_platforms') IS NULL THEN false ELSE
       NOT has_table_privilege('authenticated', 'public.user_platforms', 'SELECT')
       AND NOT has_table_privilege('anon', 'public.user_platforms', 'SELECT') END),

  -- 106: Cerita Thuis
  (7, 'Tabellen van Cerita Thuis bestaan', '106',
     to_regclass('public.thuis_settings') IS NOT NULL AND to_regclass('public.thuis_prefs') IS NOT NULL
     AND to_regclass('public.thuis_conversations') IS NOT NULL AND to_regclass('public.thuis_messages') IS NOT NULL
     AND to_regclass('public.thuis_usage') IS NOT NULL),
  (8, 'Beveiliging (RLS) staat aan op alle tabellen van 106', '106',
     (SELECT bool_and(relrowsecurity) FROM pg_class
      WHERE oid IN (to_regclass('public.thuis_settings'), to_regclass('public.thuis_prefs'),
                    to_regclass('public.thuis_conversations'), to_regclass('public.thuis_messages'),
                    to_regclass('public.thuis_usage'), to_regclass('public.parent_observations'),
                    to_regclass('public.parent_premium')))
     AND (SELECT count(*) FROM pg_class
          WHERE oid IN (to_regclass('public.thuis_settings'), to_regclass('public.thuis_prefs'),
                        to_regclass('public.thuis_conversations'), to_regclass('public.thuis_messages'),
                        to_regclass('public.thuis_usage'), to_regclass('public.parent_observations'),
                        to_regclass('public.parent_premium'))) = 7),
  (9, 'Oudergesprekken: alleen lezen van je eigen berichten (één regel, geen uitzondering voor beheerders)', '106',
     (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'thuis_messages') = 1
     AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'thuis_messages'
                 AND cmd = 'SELECT' AND qual = '(user_id = auth.uid())')),
  (10, 'Oudergesprekken: geen enkele regel geeft beheerders toegang', '106',
     NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                 AND tablename IN ('thuis_messages', 'thuis_conversations', 'parent_observations', 'thuis_prefs')
                 AND (coalesce(qual, '') ILIKE '%has_role%' OR coalesce(with_check, '') ILIKE '%has_role%'
                      OR coalesce(qual, '') ILIKE '%is_staff%' OR roles::text ILIKE '%public%'))),
  (11, 'De app kan zelf geen berichten in een gesprek schrijven of wijzigen (alleen de server)', '106',
     CASE WHEN to_regclass('public.thuis_messages') IS NULL THEN false ELSE
       NOT has_table_privilege('authenticated', 'public.thuis_messages', 'INSERT')
       AND NOT has_table_privilege('authenticated', 'public.thuis_messages', 'UPDATE')
       AND NOT has_table_privilege('authenticated', 'public.thuis_messages', 'DELETE') END),
  (12, 'Niet ingelogde bezoekers kunnen niets lezen van 106', '106',
     CASE WHEN to_regclass('public.thuis_messages') IS NULL OR to_regclass('public.parent_premium') IS NULL
          OR to_regclass('public.parent_observations') IS NULL THEN false ELSE
       NOT has_table_privilege('anon', 'public.thuis_messages', 'SELECT')
       AND NOT has_table_privilege('anon', 'public.thuis_conversations', 'SELECT')
       AND NOT has_table_privilege('anon', 'public.parent_observations', 'SELECT')
       AND NOT has_table_privilege('anon', 'public.parent_premium', 'SELECT') END),
  (13, 'Leden kunnen de daglimiet niet zelf ophogen of omzeilen', '106',
     CASE WHEN to_regprocedure('public.thuis_take_turn(uuid)') IS NULL THEN false ELSE
       NOT has_function_privilege('authenticated', 'public.thuis_take_turn(uuid)', 'EXECUTE')
       AND NOT has_function_privilege('anon', 'public.thuis_take_turn(uuid)', 'EXECUTE')
       AND NOT has_table_privilege('authenticated', 'public.thuis_usage', 'SELECT') END),
  (14, 'Observaties en Plus-antwoorden: alleen je eigen rijen', '106',
     EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'parent_observations'
             AND qual = '(user_id = auth.uid())' AND with_check = '(user_id = auth.uid())')
     AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'parent_premium'
             AND qual = '(user_id = auth.uid())' AND with_check = '(user_id = auth.uid())')),
  (15, 'Cerita Thuis staat aan in de instellingen', '106',
     CASE WHEN to_regclass('public.thuis_settings') IS NULL THEN false ELSE
       (xpath('/row/enabled/text()',
              query_to_xml('SELECT enabled FROM public.thuis_settings WHERE id = 1', false, true, '')))[1]::text = 'true' END)
)
SELECT nr, CASE WHEN ok THEN '✅' ELSE '❌' END AS uitslag, onderdeel, upd AS "update"
FROM checks ORDER BY nr;
