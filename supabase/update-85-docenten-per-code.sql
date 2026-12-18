-- Update 85: a maximum number of teachers per school code.
-- Every school code (school_licenses) gets max_teachers. become_teacher() refuses a new teacher
-- once that many teacher accounts are linked to the code; a teacher already linked to it can always
-- enter it again. An expired or switched-off code already gives no access (become_teacher and
-- licenseWorks in src/lib/lessons.ts), so after the licence ends nobody gets in through it.
-- Admins can free a seat with admin_unlink_teacher(), which also ends that account's access.
BEGIN;

ALTER TABLE public.school_licenses
  ADD COLUMN IF NOT EXISTS max_teachers int NOT NULL DEFAULT 10
  CHECK (max_teachers BETWEEN 1 AND 500);

CREATE OR REPLACE FUNCTION public.become_teacher(_code text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  plain text := upper(regexp_replace(coalesce(_code, ''), '[^A-Za-z0-9]', '', 'g'));
  lic public.school_licenses%ROWTYPE;
  taken int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND birthdate IS NOT NULL) THEN
    RAISE EXCEPTION 'Dit is een jongeren-account. Maak voor school een apart account aan.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_parent) THEN
    RAISE EXCEPTION 'Dit is een ouder-account. Maak voor school een apart account aan.';
  END IF;
  IF length(plain) <> 8 THEN
    RAISE EXCEPTION 'Een schoolcode heeft 8 tekens, bijvoorbeeld KX7P-2M9Q.';
  END IF;
  -- FOR UPDATE: two teachers entering the last free place at the same moment cannot both get in.
  SELECT * INTO lic FROM public.school_licenses
    WHERE code = substr(plain, 1, 4) || '-' || substr(plain, 5, 4)
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deze schoolcode kennen we niet. Controleer hem nog eens.';
  END IF;
  IF NOT lic.active OR lic.valid_until < (now() AT TIME ZONE 'Europe/Amsterdam')::date THEN
    RAISE EXCEPTION 'Deze schoolcode is verlopen of uitgezet. Vraag je school om een nieuwe.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.teachers WHERE user_id = auth.uid() AND license_id = lic.id) THEN
    SELECT count(*) INTO taken FROM public.teachers WHERE license_id = lic.id;
    IF taken >= lic.max_teachers THEN
      RAISE EXCEPTION 'Deze schoolcode is vol: er doen al % docenten mee. Vraag je school om meer plekken.', lic.max_teachers;
    END IF;
  END IF;
  INSERT INTO public.teachers (user_id, license_id) VALUES (auth.uid(), lic.id)
    ON CONFLICT (user_id) DO UPDATE SET license_id = excluded.license_id;
  PERFORM set_config('cerita.become_teacher', 'on', true);
  UPDATE public.profiles SET is_teacher = true WHERE id = auth.uid();
  PERFORM set_config('cerita.become_teacher', '', true);
  RETURN lic.school;
END $$;
REVOKE ALL ON FUNCTION public.become_teacher(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.become_teacher(text) TO authenticated;

-- Per code: which teachers use it (name only), for Beheer → Lessen & scholen. Admins only.
CREATE OR REPLACE FUNCTION public.admin_license_teachers()
RETURNS TABLE (user_id uuid, license_id uuid, name text, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN QUERY
    SELECT t.user_id, t.license_id, coalesce(nullif(p.display_name, ''), 'Docent'), t.created_at
    FROM public.teachers t LEFT JOIN public.profiles p ON p.id = t.user_id
    WHERE t.license_id IS NOT NULL
    ORDER BY t.created_at;
END $$;
REVOKE ALL ON FUNCTION public.admin_license_teachers() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_license_teachers() TO authenticated;

-- Take a teacher off their school code: the place is free again and the lessons close for them
-- until they enter a (new) code. The account itself stays a teacher account.
CREATE OR REPLACE FUNCTION public.admin_unlink_teacher(_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  UPDATE public.teachers SET license_id = NULL WHERE user_id = _user;
END $$;
REVOKE ALL ON FUNCTION public.admin_unlink_teacher(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_unlink_teacher(uuid) TO authenticated;

COMMIT;
