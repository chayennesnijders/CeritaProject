-- Update 78: het scheldwoordenfilter, uitgebreid en compleet.
-- Verbergt scheldwoorden en kwetsende zinnen met ✱✱✱ in groepsberichten, reacties en privéberichten
-- (dezelfde lijst als src/lib/kindness.ts). Nieuw: "kanker" als scheldwoord (krijg de kanker,
-- kankerlijer, "kanker op!", kk), maar niet als iemand over de ziekte praat; en zinnen als "je bent lelijk"
-- en "houd je bek". Ook als update 26 nooit gedraaid is, zet dit alles goed.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

CREATE OR REPLACE FUNCTION public.censor(_text text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT regexp_replace(coalesce(_text, ''), $re$\y(kut|kutwijf|kutjoch|klootzak|lul|eikel|hoer|hoeren|hoerenjong|slet|sletten|mongool|mongolen|debiel|tyfus|tyfuslijer|tering|teringlijer|kankerlijer|kankerhoer|kkr|fuck|fucking|fucker|motherfucker|bitch|bitches|kys|ga\s+(toch\s+)?dood|kuthoer|kutkind|tyfus(hoer|mongool|kind|joch|wijf|zooi)|tering(hoer|mongool|kind|joch|wijf|zooi)|kanker(mongool|joch|wijf|homo|aap|zooi|flikker|debiel|lelijk|slet|bitch)|kanker\s+(lelijk|dom|irritant|gay|homo|hoer|mongool|debiel|aap|lijer|slet|bitch|joch|wijf)|^kanker\s+(toch\s+)?op|(rot|ga|flikker)\s+(toch\s+)?kanker\s+op|krijg\s+(toch\s+)?((de|het)\s+)?(kanker|tyfus|tering|klere|pest)|kk|flikker(s)?|rot\s+(toch\s+)?op|hou(d)?\s+(je|jouw|jullie)\s+((kanker|kk|vieze|grote)\s+)?(bek|smoel|muil|waffel|klep)|(je|jij)\s+bent\s+((echt|zo|gewoon|heel|super|zwaar|kanker|kk|zo\s+ontzettend)\s+)*(lelijk|dik|dom|waardeloos|walgelijk|vies|zielig|niks\s+waard|niets\s+waard|een\s+(loser|mislukking|sukkel))|wat\s+ben\s+(jij|je)\s+((echt|zo|lelijk|kanker|kk)\s+)*(lelijk|dik|dom|walgelijk))\y$re$, '✱✱✱', 'gi')
$$;

CREATE TABLE IF NOT EXISTS public.mean_word_log (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mean_word_log_user_idx ON public.mean_word_log (user_id, created_at DESC);
-- One flag per member per day once they reach 3 times in 24 hours; admins see it in Nieuws.
CREATE TABLE IF NOT EXISTS public.mean_word_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  count integer NOT NULL,
  day date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, day)
);
ALTER TABLE public.mean_word_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mean_word_flags ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.mean_word_log, public.mean_word_flags TO authenticated;
GRANT ALL ON public.mean_word_log, public.mean_word_flags TO service_role;
DROP POLICY IF EXISTS "admins see mean log" ON public.mean_word_log;
CREATE POLICY "admins see mean log" ON public.mean_word_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "admins see mean flags" ON public.mean_word_flags;
CREATE POLICY "admins see mean flags" ON public.mean_word_flags FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.hide_mean_words() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  clean text := public.censor(NEW.body);
  who uuid := coalesce(to_jsonb(NEW)->>'author_id', to_jsonb(NEW)->>'sender_id')::uuid;
  n integer;
BEGIN
  IF clean IS DISTINCT FROM NEW.body THEN
    NEW.body := clean;
    INSERT INTO public.mean_word_log (user_id, source) VALUES (who, TG_ARGV[0]);
    SELECT count(*) INTO n FROM public.mean_word_log WHERE user_id = who AND created_at > now() - interval '1 day';
    IF n >= 3 THEN
      INSERT INTO public.mean_word_flags (user_id, count) VALUES (who, n)
      ON CONFLICT (user_id, day) DO UPDATE SET count = excluded.count;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.hide_mean_words() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS hide_mean_words ON public.posts;
CREATE TRIGGER hide_mean_words BEFORE INSERT OR UPDATE OF body ON public.posts FOR EACH ROW EXECUTE FUNCTION public.hide_mean_words('post');
DROP TRIGGER IF EXISTS hide_mean_words ON public.post_comments;
CREATE TRIGGER hide_mean_words BEFORE INSERT OR UPDATE OF body ON public.post_comments FOR EACH ROW EXECUTE FUNCTION public.hide_mean_words('comment');
DROP TRIGGER IF EXISTS hide_mean_words ON public.direct_messages;
CREATE TRIGGER hide_mean_words BEFORE INSERT OR UPDATE OF body ON public.direct_messages FOR EACH ROW EXECUTE FUNCTION public.hide_mean_words('dm');

NOTIFY pgrst, 'reload schema';
