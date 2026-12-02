-- Migration 5: Explicit Data Backfill (Non-silent, mapping existing records to default institution)
INSERT INTO public.institutions (id, name, code, status)
VALUES ('INST-VIDYA-01', 'Vidya Institute of Technology', 'VIDYA-MAIN', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.institution_memberships (user_id, institution_id, role, status)
SELECT up.id, 'INST-VIDYA-01', 
  CASE WHEN up.role = 'admin' THEN 'institution_admin' ELSE up.role END, 
  'active'
FROM public.user_profiles up
WHERE NOT EXISTS (
  SELECT 1 FROM public.institution_memberships im WHERE im.user_id = up.id
)
ON CONFLICT (user_id, institution_id) DO NOTHING;

UPDATE public.documents SET institution_id = 'INST-VIDYA-01' WHERE institution_id IS NULL;
UPDATE public.document_chunks SET institution_id = 'INST-VIDYA-01' WHERE institution_id IS NULL;
