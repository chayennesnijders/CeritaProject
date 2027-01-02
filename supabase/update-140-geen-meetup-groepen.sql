-- Update 140: member groups are never for meeting up in real life or for one town or region.
-- - guard_group_name refuses a member group (created_by set, not the team) whose name or
--   description is about meeting up (meetup, afspreken, ontmoeten, irl, …) or names a town or
--   province; the same words as isMeetupGroup in src/lib/groups.ts.
-- - The team's own groups are never checked, and archiving a group is never refused.
-- - The open member groups that already break this rule are closed (archived, so reports keep
--   their messages).
-- Paste in Supabase → SQL Editor and click Run. Safe to run twice.

CREATE OR REPLACE FUNCTION public._is_meetup_group(_text text)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(coalesce(_text, '')) ~ '(^|[^a-z0-9])(meet[ -]*up|meeten|afspreken|afspreek|afspraak|afspraakje|ontmoeten|ontmoeting|ontmoetingen|irl|in[ -]*het[ -]*echt|in[ -]*real[ -]*life|samenkomen|daten|dates|amsterdam|rotterdam|den[ -]*haag|gravenhage|utrecht|eindhoven|groningen|tilburg|almere|breda|nijmegen|apeldoorn|haarlem|arnhem|enschede|amersfoort|zaanstad|zaandam|haarlemmermeer|hoofddorp|den[ -]*bosch|hertogenbosch|zwolle|zoetermeer|leiden|maastricht|dordrecht|ede|alphen|leeuwarden|alkmaar|emmen|delft|venlo|deventer|sittard|helmond|oss|amstelveen|hilversum|heerlen|spijkenisse|hengelo|purmerend|schiedam|lelystad|roosendaal|leidschendam|gouda|vlaardingen|hoorn|almelo|assen|velsen|ijmuiden|capelle|veenendaal|katwijk|zeist|nieuwegein|rijswijk|westland|den[ -]*helder|middelburg|vlissingen|harderwijk|bergen[ -]*op[ -]*zoom|roermond|kampen|heerhugowaard|beverwijk|woerden|barneveld|weert|terneuzen|friesland|drenthe|overijssel|gelderland|flevoland|noord[ -]*holland|zuid[ -]*holland|zeeland|brabant|limburg|randstad)($|[^a-z0-9])'
$$;

CREATE OR REPLACE FUNCTION public.guard_group_name()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.created_by IS NULL OR auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF public.is_staff(auth.uid()) OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.name IS NOT DISTINCT FROM OLD.name
     AND NEW.description IS NOT DISTINCT FROM OLD.description THEN
    RETURN NEW;
  END IF;
  IF public._is_meetup_group(NEW.name || ' ' || coalesce(NEW.description, '')) THEN
    RAISE EXCEPTION 'Groepen om in het echt af te spreken of voor één plaats of regio kunnen niet. Afspreken kan alleen via de activiteiten van CeritaProject.';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_group_name ON public.groups;
CREATE TRIGGER guard_group_name BEFORE INSERT OR UPDATE ON public.groups
  FOR EACH ROW EXECUTE FUNCTION public.guard_group_name();

-- Close the member groups that are already about meeting up or one place.
UPDATE public.groups g SET is_archived = true
WHERE NOT g.is_archived
  AND g.created_by IS NOT NULL
  AND NOT public.is_staff(g.created_by)
  AND NOT public.has_role(g.created_by, 'admin')
  AND public._is_meetup_group(g.name || ' ' || coalesce(g.description, ''))
RETURNING g.name AS gesloten_groep;
