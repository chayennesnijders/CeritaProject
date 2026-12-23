-- Update 103: meer scheldwoorden.
-- Nieuw in het filter (dezelfde lijst als src/lib/kindness.ts): loser, hjb (houd je bek), teef, flikkertje,
-- verkleinwoorden als mongooltje en sletje, en scheldwoorden als "vieze hond", "vuile rat" en "stomme aap".
-- Ook berichten die al verstuurd zijn worden nu verborgen (zonder dat iemand daarvoor achteraf een vlag krijgt).
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien. Eerst update-78.

CREATE OR REPLACE FUNCTION public.censor(_text text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT regexp_replace(coalesce(_text, ''), $re$\y(kut|kutwijf|kutjoch|klootzak|lul|eikel|hoer|hoeren|hoerenjong|slet|sletten|mongool|mongolen|debiel|tyfus|tyfuslijer|tering|teringlijer|kankerlijer|kankerhoer|kkr|fuck|fucking|fucker|motherfucker|bitch|bitches|kys|ga\s+(toch\s+)?dood|kuthoer|kutkind|tyfus(hoer|mongool|kind|joch|wijf|zooi)|tering(hoer|mongool|kind|joch|wijf|zooi)|kanker(mongool|joch|wijf|homo|aap|zooi|flikker|debiel|lelijk|slet|bitch)|kanker\s+(lelijk|dom|irritant|gay|homo|hoer|mongool|debiel|aap|lijer|slet|bitch|joch|wijf)|^kanker\s+(toch\s+)?op|(rot|ga|flikker)\s+(toch\s+)?kanker\s+op|krijg\s+(toch\s+)?((de|het)\s+)?(kanker|tyfus|tering|klere|pest)|kk|flikker(s|tje|tjes)?|loser(s)?|hjb|teef|(mongool|hoer|slet|debiel|klootzak|loser|sukkel)(tje|tjes)|(vieze|vuile|smerige|stomme|kut|kanker|kk)\s*(hond|honden|rat|ratten|varken|varkens|teef|kakkerlak|aap|apen|mongool|hoer|slet|loser|sukkel|flikker)|rot\s+(toch\s+)?op|hou(d)?\s+(je|jouw|jullie)\s+((kanker|kk|vieze|grote)\s+)?(bek|smoel|muil|waffel|klep)|(je|jij)\s+bent\s+((echt|zo|gewoon|heel|super|zwaar|kanker|kk|zo\s+ontzettend)\s+)*(lelijk|dik|dom|waardeloos|walgelijk|vies|zielig|niks\s+waard|niets\s+waard|een\s+(loser|mislukking|sukkel))|wat\s+ben\s+(jij|je)\s+((echt|zo|lelijk|kanker|kk)\s+)*(lelijk|dik|dom|walgelijk))\y$re$, '✱✱✱', 'gi')
$$;

-- Hide them in messages that were already sent. The trigger is off for a moment, so old messages
-- do not count towards the 'three times in 24 hours' flag.
ALTER TABLE public.posts DISABLE TRIGGER hide_mean_words;
ALTER TABLE public.post_comments DISABLE TRIGGER hide_mean_words;
ALTER TABLE public.direct_messages DISABLE TRIGGER hide_mean_words;
UPDATE public.posts SET body = public.censor(body) WHERE body IS DISTINCT FROM public.censor(body);
UPDATE public.post_comments SET body = public.censor(body) WHERE body IS DISTINCT FROM public.censor(body);
UPDATE public.direct_messages SET body = public.censor(body) WHERE body IS DISTINCT FROM public.censor(body);
ALTER TABLE public.posts ENABLE TRIGGER hide_mean_words;
ALTER TABLE public.post_comments ENABLE TRIGGER hide_mean_words;
ALTER TABLE public.direct_messages ENABLE TRIGGER hide_mean_words;

NOTIFY pgrst, 'reload schema';
