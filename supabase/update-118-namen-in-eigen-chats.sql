-- update-118: you always see the name and photo of the people in your own chats.
-- Coaches chat with every age band, but profiles were only readable within your own band, so a
-- coach saw "Lid" instead of the name of whoever asked for a chat. Now a profile is also readable
-- for the other person in a conversation (a request or an open chat) you are part of.
-- Nothing else changes: members still never see other bands' profiles outside their own chats.

CREATE OR REPLACE FUNCTION public.shares_conversation(_other uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE (c.user_a = auth.uid() AND c.user_b = _other)
       OR (c.user_b = auth.uid() AND c.user_a = _other)
  )
$$;
REVOKE ALL ON FUNCTION public.shares_conversation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shares_conversation(uuid) TO authenticated;

DROP POLICY IF EXISTS "see own, same-age, or admin" ON public.profiles;
CREATE POLICY "see own, same-age, or admin" ON public.profiles FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.is_staff(auth.uid())
    OR age_group = public.my_age_group()
    OR public.shares_conversation(id)
  );
