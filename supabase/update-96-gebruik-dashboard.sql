-- Update 96: Beheer → Start laat zien wie er actief was en wat er gebruikt wordt.
-- usage_stats(_days) geeft (alleen voor beheerders) over de laatste 7 of 30 dagen, en nooit van vóór
-- 'Cijfers op nul zetten' (update-79):
--   * hoeveel leden de app openden (active_days), per dag en per soort account;
--   * per onderdeel hoeveel leden het gebruikten en hoe vaak;
--   * een lijst van actieve leden met hun actieve dagen en welke openbare onderdelen ze gebruikten.
-- Privé-onderdelen (dagboek, stemming, CeritaBuddy, brieven, dankbaarheid, thema's, anonieme vragen,
-- ingestuurde verhalen, meldingen) tellen alleen als totaal mee en staan nooit bij een naam.
-- Beheerders tellen nooit mee. Er wordt niets opgeslagen of veranderd.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

CREATE OR REPLACE FUNCTION public.usage_stats(_days int DEFAULT 7) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  d int := least(greatest(coalesce(_days, 7), 1), 90);
  since timestamptz;
  since_day date;
  f record;
  n_users int;
  n_actions int;
  feats jsonb := '[]'::jsonb;
  result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  since := greatest(
    now() - make_interval(days => d),
    coalesce((SELECT counted_from FROM public.impact_settings WHERE id), '-infinity'::timestamptz)
  );
  since_day := (since AT TIME ZONE 'Europe/Amsterdam')::date;

  CREATE TEMP TABLE IF NOT EXISTS _usage_person (u uuid, k text, n int) ON COMMIT DROP;
  TRUNCATE _usage_person;

  FOR f IN SELECT * FROM (VALUES
    ('lezen',          'Verhalen lezen',        '📖', 'article_reads',      'user_id',    'read_at',    false),
    ('steun',          'Steun bij verhalen',    '💗', 'article_reactions',  'user_id',    'created_at', false),
    ('bewaren',        'Verhalen bewaren',      '🔖', 'article_saves',      'user_id',    'created_at', false),
    ('stemmen',        'Stemmen op verhalen',   '🗳️', 'story_votes',        'user_id',    'created_at', false),
    ('groepen',        'Groepsberichten',       '👥', 'posts',              'author_id',  'created_at', false),
    ('reacties',       'Reacties in groepen',   '💬', 'post_comments',      'author_id',  'created_at', false),
    ('checkin',        'Groeps-check-in',       '👋', 'group_checkins',     'user_id',    'created_at', false),
    ('chat',           'Privéchat',             '✉️', 'direct_messages',    'sender_id',  'created_at', false),
    ('emoji',          'Reacties op berichten', '😊', 'message_reactions',  'user_id',    'created_at', false),
    ('spelletjes',     'Chatspelletjes',        '🎲', 'chat_games',         'created_by', 'created_at', false),
    ('polls',          'Polls',                 '📊', 'poll_votes',         'user_id',    'created_at', false),
    ('activiteiten',   'Activiteiten',          '📅', 'event_rsvps',        'user_id',    'created_at', false),
    ('muziek',         'Muziektips',            '🎵', 'song_tips',          'user_id',    'created_at', false),
    ('huisdier',       'Huisdier verzorgen',    '🐾', 'pet_care',           'user_id',    'created_at', false),
    ('huisdierspel',   'Huisdierspelletjes',    '🎮', 'pet_games',          'user_id',    'created_at', false),
    ('dagboek',        'Dagboek',               '📓', 'diary_entries',      'user_id',    'created_at', true),
    ('stemming',       'Stemming',              '🌈', 'mood_entries',       'user_id',    'created_at', true),
    ('buddy',          'CeritaBuddy',           '🤖', 'buddy_conversations','user_id',    'created_at', true),
    ('brief',          'Brief aan jezelf',      '💌', 'future_letters',     'user_id',    'created_at', true),
    ('dankbaar',       'Dankbaarheid',          '🙏', 'gratitude_notes',    'user_id',    'created_at', true),
    ('thema',          'Thema-opdrachten',      '🎨', 'theme_entries',      'user_id',    'created_at', true),
    ('vragen',         'Anonieme vragen',       '❓', 'anon_questions',     'user_id',    'created_at', true),
    ('insturen',       'Verhaal insturen',      '✍️', 'story_submissions',  'user_id',    'created_at', true),
    ('melden',         'Meldingen',             '🚩', 'reports',            'reporter_id','created_at', true),
    ('ouders',         'Ouders: check-in',      '👪', 'parent_checks',      'user_id',    'created_at', true)
  ) v(k, label, emoji, tbl, ucol, tcol, private) LOOP
    IF to_regclass('public.' || f.tbl) IS NULL THEN CONTINUE; END IF;
    EXECUTE format(
      'SELECT count(DISTINCT t.%1$I)::int, count(*)::int FROM public.%2$I t
         WHERE t.%3$I >= $1 AND t.%1$I IS NOT NULL AND NOT public.has_role(t.%1$I, ''admin'')',
      f.ucol, f.tbl, f.tcol) INTO n_users, n_actions USING since;
    feats := feats || jsonb_build_object('key', f.k, 'label', f.label, 'emoji', f.emoji,
      'users', n_users, 'actions', n_actions, 'private', f.private);
    IF NOT f.private THEN
      EXECUTE format(
        'INSERT INTO _usage_person SELECT t.%1$I, %4$L, count(*)::int FROM public.%2$I t
           WHERE t.%3$I >= $1 AND t.%1$I IS NOT NULL GROUP BY t.%1$I',
        f.ucol, f.tbl, f.tcol, f.k) USING since;
    END IF;
  END LOOP;

  WITH members AS (
    SELECT p.id, p.display_name, p.age_group,
      CASE WHEN p.is_parent THEN 'ouder' WHEN p.is_teacher THEN 'leraar' WHEN p.is_partner THEN 'klantenzoeker'
           WHEN p.studio_role IS NOT NULL THEN 'studio' ELSE 'jongere' END AS soort
    FROM public.profiles p WHERE NOT public.has_role(p.id, 'admin')
  ),
  days AS (
    SELECT a.user_id AS u, count(*)::int AS n, max(a.day) AS last_day
    FROM public.active_days a JOIN members m ON m.id = a.user_id
    WHERE a.day >= since_day GROUP BY a.user_id
  ),
  used AS (
    SELECT x.u, jsonb_object_agg(x.k, x.n) AS what, sum(x.n)::int AS total
    FROM _usage_person x JOIN members m ON m.id = x.u GROUP BY x.u
  ),
  people AS (
    SELECT m.id, m.display_name, m.age_group, m.soort,
      coalesce(dy.n, 0) AS dagen, dy.last_day, coalesce(us.what, '{}'::jsonb) AS what, coalesce(us.total, 0) AS total
    FROM members m LEFT JOIN days dy ON dy.u = m.id LEFT JOIN used us ON us.u = m.id
    WHERE dy.u IS NOT NULL OR us.u IS NOT NULL
  )
  SELECT jsonb_build_object(
    'days', d,
    'since', since,
    'members', (SELECT count(*)::int FROM members WHERE soort = 'jongere'),
    'active', (SELECT count(*)::int FROM people),
    'per_soort', coalesce((SELECT jsonb_object_agg(soort, n) FROM (SELECT soort, count(*)::int n FROM people GROUP BY soort) s), '{}'::jsonb),
    'per_dag', coalesce((
      SELECT jsonb_agg(jsonb_build_object('day', day, 'n', n) ORDER BY day)
      FROM (SELECT a.day, count(DISTINCT a.user_id)::int n FROM public.active_days a JOIN members m ON m.id = a.user_id
            WHERE a.day >= since_day GROUP BY a.day) q), '[]'::jsonb),
    'features', feats,
    'people', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', id, 'name', display_name, 'age_group', age_group, 'soort', soort,
        'dagen', dagen, 'laatst', last_day, 'what', what, 'total', total) ORDER BY dagen DESC, total DESC)
      FROM (SELECT * FROM people ORDER BY dagen DESC, total DESC LIMIT 300) pp), '[]'::jsonb)
  ) INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.usage_stats(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.usage_stats(int) TO authenticated;

NOTIFY pgrst, 'reload schema';
