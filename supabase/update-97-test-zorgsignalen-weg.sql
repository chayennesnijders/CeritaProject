-- Update 97: test-zorgsignalen weg.
-- Zorgsignalen die een admin zelf heeft veroorzaakt (tests) verdwijnen,
-- zodat Nieuws, Start en Impact alleen echte signalen van leden tellen.
-- Signalen van leden blijven gewoon staan.
DELETE FROM public.safety_alerts a
WHERE a.author_id IS NOT NULL
  AND public.has_role(a.author_id, 'admin');
