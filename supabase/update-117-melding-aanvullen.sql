-- update-117: whoever made a report can add something later, for example after staff asked
-- "wat is er gebeurd?". The note goes on the report itself and puts it back in the open inbox.
-- Only the reporter can add a note, and only to their own report.

ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS reporter_note text;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS reporter_note_at timestamptz;

CREATE OR REPLACE FUNCTION public.add_report_note(_report uuid, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE note text := trim(coalesce(_note, ''));
BEGIN
  IF char_length(note) < 2 THEN RAISE EXCEPTION 'Schrijf even wat je wilt vertellen.'; END IF;
  IF char_length(note) > 1000 THEN RAISE EXCEPTION 'Dat is te lang (hooguit 1000 tekens).'; END IF;
  UPDATE public.reports
  SET reporter_note = left(coalesce(reporter_note || E'\n\n', '') || note, 3000),
      reporter_note_at = now(),
      status = 'open'
  WHERE id = _report AND reporter_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Deze melding is niet van jou.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.add_report_note(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_report_note(uuid, text) TO authenticated;
