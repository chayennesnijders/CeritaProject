-- Update 107: het ouderforum.
--  • Alleen voor ouders en verzorgers (ouderaccounts, jonge ouders van 18+ met de ouderhoek aan, en beheerders).
--    Jongeren kunnen er nooit bij en ouders komen via het forum nooit bij jongeren.
--  • Geen chat en geen privéberichten: een ouder plaatst een bericht, anderen reageren eronder.
--  • Anoniem plaatsen kan: andere ouders zien dan geen naam. Het team kan bij een melding zien wie het was.
--  • Scheldwoorden worden verborgen met dezelfde censor() als in de rest van de app.
--  • Alles loopt via functies; de tabellen zelf zijn voor leden dicht.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

-- ---------- Tabellen ----------
CREATE TABLE IF NOT EXISTS public.parent_forum_bans (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.parent_forum_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('emoties','pubers','school','slapen','schermen','zelf','overig')),
  age text CHECK (age IN ('0-3','4-9','10-12','13-15','16-18','19+')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  anonymous boolean NOT NULL DEFAULT false,
  notify boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  hidden_at timestamptz
);
CREATE INDEX IF NOT EXISTS parent_forum_topics_activity ON public.parent_forum_topics (last_activity_at DESC);

CREATE TABLE IF NOT EXISTS public.parent_forum_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES public.parent_forum_topics(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  anonymous boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  hidden_at timestamptz
);
CREATE INDEX IF NOT EXISTS parent_forum_replies_topic ON public.parent_forum_replies (topic_id, created_at);

CREATE TABLE IF NOT EXISTS public.parent_forum_hearts (
  topic_id uuid NOT NULL REFERENCES public.parent_forum_topics(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  PRIMARY KEY (topic_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.parent_forum_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid REFERENCES public.parent_forum_topics(id) ON DELETE CASCADE,
  reply_id uuid REFERENCES public.parent_forum_replies(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL DEFAULT '' CHECK (char_length(reason) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  handled_at timestamptz,
  CHECK ((topic_id IS NULL) <> (reply_id IS NULL))
);

-- ---------- Wie mag erbij ----------
CREATE OR REPLACE FUNCTION public.parent_forum_ok(_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user IS NOT NULL AND (
    public.has_role(_user, 'admin')
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = _user
        AND (coalesce(p.is_parent, false) OR (coalesce(p.also_parent, false) AND p.birthdate IS NOT NULL AND p.birthdate <= current_date - interval '18 years'))
    )
  ) AND NOT EXISTS (SELECT 1 FROM public.parent_forum_bans b WHERE b.user_id = _user)
$$;

-- Dicht voor leden: alles gaat via de functies hieronder.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['parent_forum_bans','parent_forum_topics','parent_forum_replies','parent_forum_hearts','parent_forum_reports'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- ---------- Scheldwoorden verbergen ----------
CREATE OR REPLACE FUNCTION public.parent_forum_clean() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_TABLE_NAME = 'parent_forum_topics' THEN
    NEW.title := public.censor(btrim(NEW.title));
  END IF;
  NEW.body := public.censor(btrim(NEW.body));
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS parent_forum_clean ON public.parent_forum_topics;
CREATE TRIGGER parent_forum_clean BEFORE INSERT OR UPDATE OF title, body ON public.parent_forum_topics
  FOR EACH ROW EXECUTE FUNCTION public.parent_forum_clean();
DROP TRIGGER IF EXISTS parent_forum_clean ON public.parent_forum_replies;
CREATE TRIGGER parent_forum_clean BEFORE INSERT OR UPDATE OF body ON public.parent_forum_replies
  FOR EACH ROW EXECUTE FUNCTION public.parent_forum_clean();

-- ---------- Lezen ----------
-- Name of the author for other parents: nothing when anonymous.
CREATE OR REPLACE FUNCTION public._forum_name(_author uuid, _anonymous boolean) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN _anonymous THEN NULL
    ELSE coalesce(nullif(btrim((SELECT display_name FROM public.profiles WHERE id = _author)), ''), 'Een ouder') END
$$;
REVOKE ALL ON FUNCTION public._forum_name(uuid, boolean) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.forum_topics(_category text DEFAULT NULL, _age text DEFAULT NULL, _mine boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); adm boolean := public.has_role(auth.uid(), 'admin');
BEGIN
  IF NOT public.parent_forum_ok(me) THEN RAISE EXCEPTION 'Het forum is alleen voor ouders en verzorgers'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(row_to_json(x) ORDER BY x.last_activity_at DESC)
    FROM (
      SELECT t.id, t.category, t.age, t.title, left(t.body, 180) AS excerpt,
             public._forum_name(t.author_id, t.anonymous) AS author,
             t.author_id = me AS mine, t.created_at, t.last_activity_at,
             t.hidden_at IS NOT NULL AS hidden,
             (SELECT count(*) FROM public.parent_forum_replies r WHERE r.topic_id = t.id AND (r.hidden_at IS NULL OR adm)) AS replies,
             (SELECT count(*) FROM public.parent_forum_hearts h WHERE h.topic_id = t.id) AS hearts,
             EXISTS (SELECT 1 FROM public.parent_forum_hearts h WHERE h.topic_id = t.id AND h.user_id = me) AS hearted
      FROM public.parent_forum_topics t
      WHERE (t.hidden_at IS NULL OR adm OR t.author_id = me)
        AND (_category IS NULL OR t.category = _category)
        AND (_age IS NULL OR t.age = _age)
        AND (NOT _mine OR t.author_id = me
             OR EXISTS (SELECT 1 FROM public.parent_forum_replies r WHERE r.topic_id = t.id AND r.author_id = me))
      ORDER BY t.last_activity_at DESC
      LIMIT 60
    ) x
  ), '[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.forum_topic(_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); adm boolean := public.has_role(auth.uid(), 'admin'); t public.parent_forum_topics;
BEGIN
  IF NOT public.parent_forum_ok(me) THEN RAISE EXCEPTION 'Het forum is alleen voor ouders en verzorgers'; END IF;
  SELECT * INTO t FROM public.parent_forum_topics WHERE id = _id;
  IF t.id IS NULL OR (t.hidden_at IS NOT NULL AND NOT adm AND t.author_id <> me) THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
    'id', t.id, 'category', t.category, 'age', t.age, 'title', t.title, 'body', t.body,
    'author', public._forum_name(t.author_id, t.anonymous), 'anonymous', t.anonymous,
    'mine', t.author_id = me, 'notify', CASE WHEN t.author_id = me THEN t.notify END,
    'created_at', t.created_at, 'hidden', t.hidden_at IS NOT NULL,
    'hearts', (SELECT count(*) FROM public.parent_forum_hearts h WHERE h.topic_id = t.id),
    'hearted', EXISTS (SELECT 1 FROM public.parent_forum_hearts h WHERE h.topic_id = t.id AND h.user_id = me),
    'replies', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id, 'body', r.body, 'author', public._forum_name(r.author_id, r.anonymous),
        'mine', r.author_id = me, 'is_starter', r.author_id = t.author_id AND r.anonymous = t.anonymous,
        'created_at', r.created_at, 'hidden', r.hidden_at IS NOT NULL) ORDER BY r.created_at)
      FROM public.parent_forum_replies r
      WHERE r.topic_id = t.id AND (r.hidden_at IS NULL OR adm OR r.author_id = me)
    ), '[]'::jsonb)
  );
END $$;

-- ---------- Schrijven ----------
CREATE OR REPLACE FUNCTION public.forum_post(_category text, _age text, _title text, _body text, _anonymous boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); new_id uuid;
BEGIN
  IF NOT public.parent_forum_ok(me) THEN RAISE EXCEPTION 'Het forum is alleen voor ouders en verzorgers'; END IF;
  IF NOT public.has_role(me, 'admin') AND (SELECT count(*) FROM public.parent_forum_topics
      WHERE author_id = me AND created_at > now() - interval '24 hours') >= 5 THEN
    RAISE EXCEPTION 'Je hebt vandaag al 5 berichten geplaatst. Morgen kan het weer.';
  END IF;
  INSERT INTO public.parent_forum_topics(author_id, category, age, title, body, anonymous)
  VALUES (me, _category, nullif(_age, ''), _title, _body, coalesce(_anonymous, false))
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION public.forum_reply(_topic uuid, _body text, _anonymous boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); new_id uuid;
BEGIN
  IF NOT public.parent_forum_ok(me) THEN RAISE EXCEPTION 'Het forum is alleen voor ouders en verzorgers'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.parent_forum_topics WHERE id = _topic AND hidden_at IS NULL) THEN
    RAISE EXCEPTION 'Dit bericht bestaat niet meer';
  END IF;
  IF NOT public.has_role(me, 'admin') AND (SELECT count(*) FROM public.parent_forum_replies
      WHERE author_id = me AND created_at > now() - interval '1 hour') >= 20 THEN
    RAISE EXCEPTION 'Je hebt al veel gereageerd. Neem even pauze en probeer het straks nog eens.';
  END IF;
  INSERT INTO public.parent_forum_replies(topic_id, author_id, body, anonymous)
  VALUES (_topic, me, _body, coalesce(_anonymous, false))
  RETURNING id INTO new_id;
  UPDATE public.parent_forum_topics SET last_activity_at = now() WHERE id = _topic;
  RETURN new_id;
END $$;

-- Delete your own topic or reply (admins: any).
CREATE OR REPLACE FUNCTION public.forum_delete(_kind text, _id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); adm boolean := public.has_role(auth.uid(), 'admin'); n int;
BEGIN
  IF _kind = 'topic' THEN
    DELETE FROM public.parent_forum_topics WHERE id = _id AND (author_id = me OR adm);
  ELSIF _kind = 'reply' THEN
    DELETE FROM public.parent_forum_replies WHERE id = _id AND (author_id = me OR adm);
  ELSE RAISE EXCEPTION 'Onbekend soort'; END IF;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END $$;

CREATE OR REPLACE FUNCTION public.forum_heart(_topic uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid();
BEGIN
  IF NOT public.parent_forum_ok(me) THEN RAISE EXCEPTION 'Het forum is alleen voor ouders en verzorgers'; END IF;
  DELETE FROM public.parent_forum_hearts WHERE topic_id = _topic AND user_id = me;
  IF FOUND THEN RETURN false; END IF;
  INSERT INTO public.parent_forum_hearts(topic_id, user_id)
  SELECT _topic, me WHERE EXISTS (SELECT 1 FROM public.parent_forum_topics WHERE id = _topic AND hidden_at IS NULL);
  RETURN FOUND;
END $$;

-- The author switches notifications for replies on their own topic on or off.
CREATE OR REPLACE FUNCTION public.forum_set_notify(_topic uuid, _on boolean) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.parent_forum_topics SET notify = coalesce(_on, true) WHERE id = _topic AND author_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.forum_report(_topic uuid, _reply uuid, _reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid();
BEGIN
  IF NOT public.parent_forum_ok(me) THEN RAISE EXCEPTION 'Het forum is alleen voor ouders en verzorgers'; END IF;
  IF EXISTS (SELECT 1 FROM public.parent_forum_reports WHERE reporter_id = me AND handled_at IS NULL
             AND topic_id IS NOT DISTINCT FROM _topic AND reply_id IS NOT DISTINCT FROM _reply) THEN RETURN; END IF;
  INSERT INTO public.parent_forum_reports(topic_id, reply_id, reporter_id, reason)
  VALUES (CASE WHEN _reply IS NULL THEN _topic END, _reply, me, left(coalesce(_reason, ''), 300));
END $$;

-- ---------- Beheer ----------
CREATE OR REPLACE FUNCTION public.admin_forum_reports() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(row_to_json(x) ORDER BY x.created_at DESC) FROM (
      SELECT rp.id, rp.reason, rp.created_at,
             coalesce(rp.topic_id, r.topic_id) AS topic_id, rp.reply_id,
             CASE WHEN rp.reply_id IS NULL THEN 'topic' ELSE 'reply' END AS kind,
             coalesce(t.title, rt.title) AS topic_title,
             coalesce(r.body, t.body) AS body,
             coalesce(r.author_id, t.author_id) AS author_id,
             (SELECT display_name FROM public.profiles WHERE id = coalesce(r.author_id, t.author_id)) AS author_name,
             coalesce(r.anonymous, t.anonymous) AS anonymous,
             coalesce(r.hidden_at, t.hidden_at) IS NOT NULL AS hidden,
             EXISTS (SELECT 1 FROM public.parent_forum_bans b WHERE b.user_id = coalesce(r.author_id, t.author_id)) AS banned,
             (SELECT display_name FROM public.profiles WHERE id = rp.reporter_id) AS reporter_name
      FROM public.parent_forum_reports rp
      LEFT JOIN public.parent_forum_topics t ON t.id = rp.topic_id
      LEFT JOIN public.parent_forum_replies r ON r.id = rp.reply_id
      LEFT JOIN public.parent_forum_topics rt ON rt.id = r.topic_id
      WHERE rp.handled_at IS NULL
    ) x
  ), '[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.admin_forum_hide(_kind text, _id uuid, _hidden boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  IF _kind = 'topic' THEN
    UPDATE public.parent_forum_topics SET hidden_at = CASE WHEN _hidden THEN now() END WHERE id = _id;
  ELSE
    UPDATE public.parent_forum_replies SET hidden_at = CASE WHEN _hidden THEN now() END WHERE id = _id;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.admin_forum_handle(_report uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  UPDATE public.parent_forum_reports SET handled_at = now() WHERE id = _report;
END $$;

CREATE OR REPLACE FUNCTION public.admin_forum_ban(_user uuid, _on boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  IF public.has_role(_user, 'admin') THEN RAISE EXCEPTION 'Een beheerder kun je niet blokkeren'; END IF;
  IF _on THEN
    INSERT INTO public.parent_forum_bans(user_id) VALUES (_user) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.parent_forum_bans WHERE user_id = _user;
  END IF;
END $$;

-- Totals for Beheer → Ouderportaal (no names).
CREATE OR REPLACE FUNCTION public.admin_forum_stats() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN jsonb_build_object(
    'topics_7_days', (SELECT count(*) FROM public.parent_forum_topics WHERE created_at > now() - interval '7 days'),
    'replies_7_days', (SELECT count(*) FROM public.parent_forum_replies WHERE created_at > now() - interval '7 days'),
    'open_reports', (SELECT count(*) FROM public.parent_forum_reports WHERE handled_at IS NULL)
  );
END $$;

-- ---------- Rechten op de functies ----------
DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY[
    'parent_forum_ok(uuid)', 'forum_topics(text, text, boolean)', 'forum_topic(uuid)',
    'forum_post(text, text, text, text, boolean)', 'forum_reply(uuid, text, boolean)', 'forum_delete(text, uuid)',
    'forum_heart(uuid)', 'forum_set_notify(uuid, boolean)', 'forum_report(uuid, uuid, text)',
    'admin_forum_reports()', 'admin_forum_hide(text, uuid, boolean)', 'admin_forum_handle(uuid)',
    'admin_forum_ban(uuid, boolean)', 'admin_forum_stats()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.parent_forum_clean() FROM PUBLIC, anon, authenticated;
