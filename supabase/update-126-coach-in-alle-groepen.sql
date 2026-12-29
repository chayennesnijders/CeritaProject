-- update-126: a coach can be part of every group, of every age band (members asked for the coaches
-- in their groups). Only coaches an admin marks with in_all_groups (Beheer → Vragen → Coaches,
-- "In alle groepen"); members among themselves still only see their own band. This update marks
-- Kimberley right away. Such a coach becomes a member of every open group, also of new ones, and
-- sees the names and photos of the people in those groups; they see hers.

ALTER TABLE public.coaches ADD COLUMN IF NOT EXISTS in_all_groups boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.is_group_coach(_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.coaches c WHERE c.user_id = _user AND c.active AND c.in_all_groups)
$$;
REVOKE ALL ON FUNCTION public.is_group_coach(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_group_coach(uuid) TO authenticated;

-- Groups: own band as before, admins everything, a group coach every open group.
CREATE OR REPLACE FUNCTION public.can_access_group(_group uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin')
    OR (public.can_use_community() AND EXISTS (
      SELECT 1 FROM public.groups g WHERE g.id = _group AND NOT g.is_archived AND g.age_group = public.my_age_group()))
    OR (public.is_group_coach(auth.uid()) AND EXISTS (
      SELECT 1 FROM public.groups g WHERE g.id = _group AND NOT g.is_archived))
$$;

DROP POLICY IF EXISTS "see own age groups" ON public.groups;
CREATE POLICY "see own age groups" ON public.groups FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR (NOT is_archived AND age_group = public.my_age_group() AND public.can_use_community())
    OR (NOT is_archived AND public.is_group_coach(auth.uid()))
  );

-- Names and photos of the people you share a group with (so members see the coach and she sees them).
CREATE OR REPLACE FUNCTION public.shares_group(_other uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_members a
    JOIN public.group_members b ON b.group_id = a.group_id
    JOIN public.groups g ON g.id = a.group_id AND NOT g.is_archived
    WHERE a.user_id = auth.uid() AND b.user_id = _other
      AND (public.is_group_coach(auth.uid()) OR public.is_group_coach(_other))
  )
$$;
REVOKE ALL ON FUNCTION public.shares_group(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shares_group(uuid) TO authenticated;

DROP POLICY IF EXISTS "see own, same-age, or admin" ON public.profiles;
CREATE POLICY "see own, same-age, or admin" ON public.profiles FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.is_staff(auth.uid())
    OR age_group = public.my_age_group()
    OR public.shares_conversation(id)
    OR public.shares_group(id)
  );

-- A group coach joins every new group by herself.
CREATE OR REPLACE FUNCTION public.add_group_coaches()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.group_members (group_id, user_id)
  SELECT NEW.id, c.user_id FROM public.coaches c WHERE c.active AND c.in_all_groups
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS add_group_coaches ON public.groups;
CREATE TRIGGER add_group_coaches AFTER INSERT ON public.groups
  FOR EACH ROW EXECUTE FUNCTION public.add_group_coaches();

-- Admins switch it per coach. On: member of every open group. Off: out of the groups outside her own band.
CREATE OR REPLACE FUNCTION public.admin_set_group_coach(_user uuid, _on boolean)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders.'; END IF;
  UPDATE public.coaches SET in_all_groups = coalesce(_on, false) WHERE user_id = _user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Dit account is geen coach.'; END IF;
  IF _on THEN
    INSERT INTO public.group_members (group_id, user_id)
    SELECT g.id, _user FROM public.groups g WHERE NOT g.is_archived
    ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT;
  ELSE
    DELETE FROM public.group_members m USING public.groups g, public.profiles p
    WHERE m.user_id = _user AND g.id = m.group_id AND p.id = _user
      AND g.age_group IS DISTINCT FROM p.age_group;
    GET DIAGNOSTICS n = ROW_COUNT;
  END IF;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_group_coach(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_group_coach(uuid, boolean) TO authenticated;

-- Kimberley right away (the coach whose coach name contains "Kimberley").
UPDATE public.coaches SET in_all_groups = true WHERE active AND title ILIKE '%kimberley%';
INSERT INTO public.group_members (group_id, user_id)
SELECT g.id, c.user_id FROM public.groups g CROSS JOIN public.coaches c
WHERE NOT g.is_archived AND c.active AND c.in_all_groups
ON CONFLICT DO NOTHING;

NOTIFY pgrst, 'reload schema';

-- Check: who is now in all groups, and in how many groups.
SELECT c.title AS coach, count(m.group_id) AS groepen
FROM public.coaches c LEFT JOIN public.group_members m ON m.user_id = c.user_id
WHERE c.in_all_groups GROUP BY c.title;
