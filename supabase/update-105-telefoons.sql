-- Update 105: welke leden Android gebruiken en welke iPhone (Beheer → Start).
-- Eén keer per dag noteert de app per lid alleen het soort toestel en hoe de app geopend wordt
-- (iPhone-app, iPhone beginscherm, iPhone browser, Android-app, Android browser, computer). Geen merk,
-- model of andere gegevens. Leden kunnen alleen hun eigen rij zetten; alleen beheerders lezen.
-- Plak dit in Supabase → SQL Editor en klik Run. Je kunt het veilig vaker draaien.

CREATE TABLE IF NOT EXISTS public.user_platforms (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('iphone-app', 'iphone-beginscherm', 'iphone-browser', 'android-app', 'android-browser', 'computer')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.user_platforms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_platforms FROM anon, authenticated;
GRANT ALL ON public.user_platforms TO service_role;

-- The app notes the member's own device (once a day).
CREATE OR REPLACE FUNCTION public.set_platform(_platform text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.user_platforms (user_id, platform, updated_at)
  SELECT auth.uid(), _platform, now()
  WHERE auth.uid() IS NOT NULL
    AND _platform IN ('iphone-app', 'iphone-beginscherm', 'iphone-browser', 'android-app', 'android-browser', 'computer')
  ON CONFLICT (user_id) DO UPDATE SET platform = excluded.platform, updated_at = excluded.updated_at
$$;
REVOKE ALL ON FUNCTION public.set_platform(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_platform(text) TO authenticated;

-- Admins: per member the last known device, counted from 'Cijfers op nul zetten'; admins never count.
CREATE OR REPLACE FUNCTION public.admin_platforms() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  f timestamptz := coalesce((SELECT counted_from FROM public.impact_settings WHERE id), '-infinity'::timestamptz);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Alleen voor beheerders'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('id', u.user_id, 'name', p.display_name, 'platform', u.platform, 'at', u.updated_at)
                     ORDER BY u.updated_at DESC)
    FROM public.user_platforms u JOIN public.profiles p ON p.id = u.user_id
    WHERE u.updated_at >= f AND NOT public.has_role(u.user_id, 'admin')
  ), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.admin_platforms() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_platforms() TO authenticated;

NOTIFY pgrst, 'reload schema';
