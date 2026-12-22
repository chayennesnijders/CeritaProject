-- Update 102: lijst van ouders (Beheer → Ouderportaal).
-- Wie een ouder-account heeft (en jongeren die ook ouder zijn): naam, e-mail, aanmelddatum en de laatste
-- dag dat ze de app openden. Nooit wat ze in het portaal deden (handleidingen, dagboek, check-ins).
-- Alleen voor beheerders. Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

CREATE OR REPLACE FUNCTION public.admin_parents() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', p.id,
      'name', p.display_name,
      'email', u.email,
      'created_at', p.created_at,
      'young', NOT coalesce(p.is_parent, false),
      'last_active', (SELECT max(d.day) FROM public.active_days d WHERE d.user_id = p.id)
    ) ORDER BY p.created_at DESC)
    FROM public.profiles p
    LEFT JOIN auth.users u ON u.id = p.id
    WHERE (coalesce(p.is_parent, false) OR coalesce(p.also_parent, false))
      AND NOT public.has_role(p.id, 'admin')
  ), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.admin_parents() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_parents() TO authenticated;

NOTIFY pgrst, 'reload schema';
