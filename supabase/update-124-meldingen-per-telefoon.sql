-- update-124: Beheer → Start shows per kind of device how many members have notifications that can
-- arrive (a saved device address in push_tokens). Only totals per device kind, never who.
-- The device kind is the one the app noted last (user_platforms, update-105); admins never count.

CREATE OR REPLACE FUNCTION public.admin_push_coverage()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('platform', platform, 'people', people, 'with_push', with_push)
                     ORDER BY people DESC)
    FROM (
      SELECT u.platform,
             count(*)::int AS people,
             count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.push_tokens t WHERE t.user_id = u.user_id))::int AS with_push
      FROM public.user_platforms u
      WHERE NOT public.has_role(u.user_id, 'admin')
      GROUP BY u.platform
    ) x
  ), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.admin_push_coverage() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_push_coverage() TO authenticated;
