-- Update 106: de ouderomgeving verder.
--  • Cerita Thuis: de AI-gesprekspartner voor ouders (eigen gesprekken, alleen voor de ouder zelf;
--    ook beheerders kunnen ze niet lezen). Aan/uit, daglimiet en extra instructies in Beheer.
--  • Mijn observaties: wat een ouder opvalt bij het kind (alleen voor de ouder zelf).
--  • CeritaProject Plus: peilen of ouders interesse hebben (nog geen betaling, geen betaalmuur).
--  • parent_extra_stats(): alleen totalen voor Beheer → Ouderportaal, nooit wie wat deed.
-- Lessen uit de bibliotheek gebruiken guide_progress (als 'les:<id>'), daar is niets nieuws voor nodig.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

BEGIN;

-- ---------- Cerita Thuis ----------
CREATE TABLE IF NOT EXISTS public.thuis_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT true,
  daily_limit int NOT NULL DEFAULT 30 CHECK (daily_limit BETWEEN 0 AND 1000),
  extra_instructions text NOT NULL DEFAULT '' CHECK (length(extra_instructions) <= 8000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.thuis_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.thuis_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins lezen thuis-instellingen" ON public.thuis_settings;
CREATE POLICY "admins lezen thuis-instellingen" ON public.thuis_settings
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins wijzigen thuis-instellingen" ON public.thuis_settings;
CREATE POLICY "admins wijzigen thuis-instellingen" ON public.thuis_settings
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
REVOKE ALL ON public.thuis_settings FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.thuis_settings TO authenticated;

CREATE TABLE IF NOT EXISTS public.thuis_prefs (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  accepted_at timestamptz,
  style text NOT NULL DEFAULT 'rustig' CHECK (style IN ('kort', 'rustig')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.thuis_prefs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "eigen thuis-voorkeuren" ON public.thuis_prefs;
CREATE POLICY "eigen thuis-voorkeuren" ON public.thuis_prefs
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
REVOKE ALL ON public.thuis_prefs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.thuis_prefs TO authenticated;

CREATE TABLE IF NOT EXISTS public.thuis_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'Nieuw gesprek' CHECK (length(title) BETWEEN 1 AND 80),
  followed_up_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS thuis_conversations_user ON public.thuis_conversations (user_id, updated_at DESC);
ALTER TABLE public.thuis_conversations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "eigen thuis-gesprekken lezen" ON public.thuis_conversations;
CREATE POLICY "eigen thuis-gesprekken lezen" ON public.thuis_conversations
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "eigen thuis-gesprekken aanpassen" ON public.thuis_conversations;
CREATE POLICY "eigen thuis-gesprekken aanpassen" ON public.thuis_conversations
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "eigen thuis-gesprekken verwijderen" ON public.thuis_conversations;
CREATE POLICY "eigen thuis-gesprekken verwijderen" ON public.thuis_conversations
  FOR DELETE TO authenticated USING (user_id = auth.uid());
REVOKE INSERT, UPDATE ON public.thuis_conversations FROM anon, authenticated;
GRANT SELECT, DELETE ON public.thuis_conversations TO authenticated;
GRANT UPDATE (title, followed_up_at) ON public.thuis_conversations TO authenticated;

CREATE TABLE IF NOT EXISTS public.thuis_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.thuis_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL CHECK (length(content) BETWEEN 1 AND 12000),
  safety boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS thuis_messages_conversation ON public.thuis_messages (conversation_id, created_at);
ALTER TABLE public.thuis_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "eigen thuis-berichten lezen" ON public.thuis_messages;
CREATE POLICY "eigen thuis-berichten lezen" ON public.thuis_messages
  FOR SELECT TO authenticated USING (user_id = auth.uid());
REVOKE INSERT, UPDATE, DELETE ON public.thuis_messages FROM anon, authenticated;
GRANT SELECT ON public.thuis_messages TO authenticated;

CREATE TABLE IF NOT EXISTS public.thuis_usage (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  messages int NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
ALTER TABLE public.thuis_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.thuis_usage FROM anon, authenticated;

-- Server only (service_role): count one message for today and return the count.
CREATE OR REPLACE FUNCTION public.thuis_take_turn(_user uuid)
RETURNS int LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.thuis_usage (user_id, day, messages)
  VALUES (_user, (now() AT TIME ZONE 'Europe/Amsterdam')::date, 1)
  ON CONFLICT (user_id, day) DO UPDATE SET messages = thuis_usage.messages + 1
  RETURNING messages;
$$;
REVOKE ALL ON FUNCTION public.thuis_take_turn(uuid) FROM PUBLIC, anon, authenticated;

-- Conversations without activity for 90 days are removed.
CREATE OR REPLACE FUNCTION public.thuis_cleanup(_user uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.thuis_conversations WHERE user_id = _user AND updated_at < now() - interval '90 days';
$$;
REVOKE ALL ON FUNCTION public.thuis_cleanup(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.thuis_status()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'enabled', s.enabled,
    'daily_limit', s.daily_limit,
    'used_today', COALESCE((SELECT u.messages FROM public.thuis_usage u
                            WHERE u.user_id = auth.uid()
                              AND u.day = (now() AT TIME ZONE 'Europe/Amsterdam')::date), 0)
  )
  FROM public.thuis_settings s WHERE s.id = 1;
$$;
REVOKE ALL ON FUNCTION public.thuis_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.thuis_status() TO authenticated;

-- ---------- Mijn observaties (alleen voor de ouder zelf) ----------
CREATE TABLE IF NOT EXISTS public.parent_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'Europe/Amsterdam')::date,
  moment text NOT NULL CHECK (moment IN ('ochtend', 'middag', 'avond', 'nacht')),
  feel text NOT NULL CHECK (feel IN ('fijn', 'gewoon', 'zwaar')),
  tags text[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 8),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS parent_observations_user ON public.parent_observations (user_id, day DESC);
ALTER TABLE public.parent_observations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "eigen observaties" ON public.parent_observations;
CREATE POLICY "eigen observaties" ON public.parent_observations
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
REVOKE ALL ON public.parent_observations FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.parent_observations TO authenticated;

-- ---------- CeritaProject Plus: interesse peilen (geen betaling) ----------
CREATE TABLE IF NOT EXISTS public.parent_premium (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  answer text NOT NULL CHECK (answer IN ('ja', 'misschien', 'nee')),
  price text CHECK (price IN ('0', '5', '10', 'meer')),
  wishes text[] NOT NULL DEFAULT '{}' CHECK (cardinality(wishes) <= 10),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.parent_premium ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "eigen plus-antwoord" ON public.parent_premium;
CREATE POLICY "eigen plus-antwoord" ON public.parent_premium
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
REVOKE ALL ON public.parent_premium FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.parent_premium TO authenticated;

-- ---------- Beheer: alleen totalen ----------
CREATE OR REPLACE FUNCTION public.parent_extra_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  today date := (now() AT TIME ZONE 'Europe/Amsterdam')::date;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN jsonb_build_object(
    'lessons', COALESCE((
      SELECT jsonb_object_agg(substr(guide, 5), n) FROM (
        SELECT guide, count(*) AS n FROM public.guide_progress
        WHERE guide LIKE 'les:%' AND completed_at IS NOT NULL AND NOT public.has_role(user_id, 'admin'::app_role)
        GROUP BY guide) x), '{}'::jsonb),
    'lesson_people', (SELECT count(DISTINCT user_id) FROM public.guide_progress
                      WHERE guide LIKE 'les:%' AND completed_at IS NOT NULL AND NOT public.has_role(user_id, 'admin'::app_role)),
    'thuis_people_7_days', (SELECT count(DISTINCT user_id) FROM public.thuis_usage
                            WHERE day > today - 7 AND NOT public.has_role(user_id, 'admin'::app_role)),
    'thuis_messages_7_days', COALESCE((SELECT sum(messages) FROM public.thuis_usage
                            WHERE day > today - 7 AND NOT public.has_role(user_id, 'admin'::app_role)), 0),
    'thuis_people_total', (SELECT count(DISTINCT user_id) FROM public.thuis_usage WHERE NOT public.has_role(user_id, 'admin'::app_role)),
    'observations_7_days', (SELECT count(*) FROM public.parent_observations
                            WHERE day > today - 7 AND NOT public.has_role(user_id, 'admin'::app_role)),
    'premium', COALESCE((SELECT jsonb_object_agg(answer, n) FROM (
        SELECT answer, count(*) AS n FROM public.parent_premium WHERE NOT public.has_role(user_id, 'admin'::app_role) GROUP BY answer) x), '{}'::jsonb),
    'price', COALESCE((SELECT jsonb_object_agg(price, n) FROM (
        SELECT price, count(*) AS n FROM public.parent_premium
        WHERE price IS NOT NULL AND NOT public.has_role(user_id, 'admin'::app_role) GROUP BY price) x), '{}'::jsonb),
    'wishes', COALESCE((SELECT jsonb_object_agg(w, n) FROM (
        SELECT w, count(*) AS n FROM public.parent_premium, unnest(wishes) AS w
        WHERE NOT public.has_role(user_id, 'admin'::app_role) GROUP BY w) x), '{}'::jsonb)
  );
END $$;
REVOKE ALL ON FUNCTION public.parent_extra_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.parent_extra_stats() TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
