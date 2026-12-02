-- Migration 4: RLS Policies and Secure RPC Function for RAG (Derived strictly from auth.uid())
CREATE OR REPLACE FUNCTION public.verify_user_institution_membership(p_user_id UUID, p_institution_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.institution_memberships
    WHERE user_id = p_user_id
      AND institution_id = p_institution_id
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_active_institutions(p_user_id UUID)
RETURNS TABLE (institution_id TEXT, role TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT institution_id, role 
  FROM public.institution_memberships
  WHERE user_id = p_user_id AND status = 'active';
$$;

REVOKE ALL ON FUNCTION public.verify_user_institution_membership(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_user_active_institutions(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_user_institution_membership(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_active_institutions(UUID) TO authenticated, service_role;

-- Secure RPC Function matching document chunks with verified active membership & access levels
CREATE OR REPLACE FUNCTION match_document_chunks (
  query_embedding VECTOR(768),
  match_threshold FLOAT,
  match_count INT,
  filter_institution_id TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  document_id UUID,
  content TEXT,
  subject TEXT,
  institution_id TEXT,
  document_title TEXT,
  similarity FLOAT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  caller_id UUID;
  active_inst TEXT;
  is_platform_owner BOOLEAN;
BEGIN
  caller_id := auth.uid();
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Access Denied: Unauthenticated caller.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles 
    WHERE id = caller_id AND role IN ('platform_owner', 'super_admin')
  ) INTO is_platform_owner;

  IF filter_institution_id IS NOT NULL AND public.verify_user_institution_membership(caller_id, filter_institution_id) THEN
    active_inst := filter_institution_id;
  ELSIF is_platform_owner AND filter_institution_id IS NOT NULL THEN
    INSERT INTO public.audit_logs (actor_id, action, target_institution_id, details)
    VALUES (caller_id, 'CROSS_INSTITUTION_RAG_QUERY', filter_institution_id, jsonb_build_object('match_count', match_count));
    active_inst := filter_institution_id;
  ELSE
    RAISE EXCEPTION 'Access Denied: Invalid or unverified institution selection.';
  END IF;

  RETURN QUERY
  SELECT
    document_chunks.id,
    document_chunks.document_id,
    document_chunks.content,
    document_chunks.subject,
    document_chunks.institution_id,
    documents.title AS document_title,
    (1 - (document_chunks.embedding <=> query_embedding))::FLOAT AS similarity
  FROM document_chunks
  JOIN documents ON documents.id = document_chunks.document_id
  WHERE document_chunks.institution_id = active_inst
    AND documents.institution_id = active_inst
    AND (
      documents.access_level = 'all'
      OR (documents.access_level = 'teacher' AND EXISTS (
        SELECT 1 FROM public.institution_memberships im 
        WHERE im.user_id = caller_id AND im.institution_id = active_inst AND im.role IN ('teacher', 'admin', 'institution_admin', 'super_admin', 'platform_owner') AND im.status = 'active'
      ))
      OR (documents.access_level = 'admin' AND EXISTS (
        SELECT 1 FROM public.institution_memberships im 
        WHERE im.user_id = caller_id AND im.institution_id = active_inst AND im.role IN ('admin', 'institution_admin', 'super_admin', 'platform_owner') AND im.status = 'active'
      ))
    )
    AND (1 - (document_chunks.embedding <=> query_embedding)) > match_threshold
  ORDER BY document_chunks.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

REVOKE ALL ON FUNCTION match_document_chunks(VECTOR(768), FLOAT, INT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION match_document_chunks(VECTOR(768), FLOAT, INT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION match_document_chunks(VECTOR(768), FLOAT, INT, TEXT) TO service_role;

-- RLS Policies (Identical rules for documents and chunks)
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read authorized documents" ON public.documents;
CREATE POLICY "Users read authorized documents"
  ON public.documents FOR SELECT TO authenticated
  USING (
    public.verify_user_institution_membership(auth.uid(), institution_id)
    AND (
      access_level = 'all'
      OR (access_level = 'teacher' AND EXISTS (
        SELECT 1 FROM public.institution_memberships im 
        WHERE im.user_id = auth.uid() AND im.institution_id = documents.institution_id AND im.role IN ('teacher', 'admin', 'institution_admin', 'super_admin', 'platform_owner') AND im.status = 'active'
      ))
      OR (access_level = 'admin' AND EXISTS (
        SELECT 1 FROM public.institution_memberships im 
        WHERE im.user_id = auth.uid() AND im.institution_id = documents.institution_id AND im.role IN ('admin', 'institution_admin', 'super_admin', 'platform_owner') AND im.status = 'active'
      ))
    )
  );

DROP POLICY IF EXISTS "Admins manage documents" ON public.documents;
CREATE POLICY "Admins manage documents"
  ON public.documents FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.institution_memberships im 
      WHERE im.user_id = auth.uid() AND im.institution_id = documents.institution_id AND im.role IN ('admin', 'institution_admin', 'super_admin', 'platform_owner') AND im.status = 'active'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.institution_memberships im 
      WHERE im.user_id = auth.uid() AND im.institution_id = documents.institution_id AND im.role IN ('admin', 'institution_admin', 'super_admin', 'platform_owner') AND im.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Users read authorized chunks" ON public.document_chunks;
CREATE POLICY "Users read authorized chunks"
  ON public.document_chunks FOR SELECT TO authenticated
  USING (
    public.verify_user_institution_membership(auth.uid(), institution_id)
    AND EXISTS (
      SELECT 1 FROM public.documents d 
      WHERE d.id = document_chunks.document_id 
        AND d.institution_id = document_chunks.institution_id
        AND (
          d.access_level = 'all'
          OR (d.access_level = 'teacher' AND EXISTS (
            SELECT 1 FROM public.institution_memberships im 
            WHERE im.user_id = auth.uid() AND im.institution_id = document_chunks.institution_id AND im.role IN ('teacher', 'admin', 'institution_admin', 'super_admin', 'platform_owner') AND im.status = 'active'
          ))
          OR (d.access_level = 'admin' AND EXISTS (
            SELECT 1 FROM public.institution_memberships im 
            WHERE im.user_id = auth.uid() AND im.institution_id = document_chunks.institution_id AND im.role IN ('admin', 'institution_admin', 'super_admin', 'platform_owner') AND im.status = 'active'
          ))
        )
    )
  );

DROP POLICY IF EXISTS "Admins manage chunks" ON public.document_chunks;
CREATE POLICY "Admins manage chunks"
  ON public.document_chunks FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.institution_memberships im 
      WHERE im.user_id = auth.uid() AND im.institution_id = document_chunks.institution_id AND im.role IN ('admin', 'institution_admin', 'super_admin', 'platform_owner') AND im.status = 'active'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.institution_memberships im 
      WHERE im.user_id = auth.uid() AND im.institution_id = document_chunks.institution_id AND im.role IN ('admin', 'institution_admin', 'super_admin', 'platform_owner') AND im.status = 'active'
    )
  );
