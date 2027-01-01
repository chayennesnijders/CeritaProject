-- update-137: per member how often they were reported (not counting reports staff rejected), warned
-- and given a time-out, for the report cards and the warnings list in Beheer. Staff only, totals only.

CREATE OR REPLACE FUNCTION public.member_moderation_counts(_members uuid[])
RETURNS TABLE (member_id uuid, reports integer, warnings integer, timeouts integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Alleen voor het team.';
  END IF;
  RETURN QUERY
  SELECT m.id,
    (SELECT count(DISTINCT r.id)::int FROM public.reports r
       LEFT JOIN public.posts p ON p.id = r.post_id
       LEFT JOIN public.direct_messages d ON d.id = r.message_id
      WHERE coalesce(r.status, '') <> 'afgewezen'
        AND (r.reported_user = m.id OR p.author_id = m.id OR d.sender_id = m.id)),
    (SELECT count(*)::int FROM public.member_warnings w WHERE w.member_id = m.id),
    (SELECT count(*)::int FROM public.member_timeouts t WHERE t.member_id = m.id)
  FROM unnest(coalesce(_members, '{}'::uuid[])) AS m(id)
  LIMIT 200;
END $$;
REVOKE ALL ON FUNCTION public.member_moderation_counts(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.member_moderation_counts(uuid[]) TO authenticated;
