-- ==============================================================================
-- VIDYA PLATFORM: SECURE PRODUCTION RAG & PGVECTOR MIGRATION (Idempotent)
-- Enforces Strict Row-Level Security, Server-Side Institution Isolation, & RBAC
-- ==============================================================================

-- 1. Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Add institution_id to user_profiles if not present (for multi-tenant mapping)
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS institution_id TEXT NOT NULL DEFAULT 'INST-VIDYA-01';

-- 3. Helper function to securely resolve caller's institution ID without unsafe defaults
CREATE OR REPLACE FUNCTION public.get_my_institution_id()
RETURNS TEXT 
LANGUAGE sql 
STABLE 
SECURITY DEFINER 
SET search_path = public, auth 
AS $$
  SELECT institution_id FROM public.user_profiles WHERE id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.get_my_institution_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_institution_id() TO authenticated;

-- 4. Documents Table (Knowledge Base Metadata with Tenant Isolation)
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id TEXT NOT NULL,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  uploader TEXT NOT NULL DEFAULT 'Admin',
  access_level TEXT NOT NULL DEFAULT 'all', -- 'all', 'teacher', 'admin'
  file_type TEXT NOT NULL DEFAULT 'text', -- 'pdf', 'docx', 'txt', 'notes', 'syllabus'
  status TEXT DEFAULT 'processed',
  category TEXT DEFAULT 'Subject Notes',
  academic_year TEXT DEFAULT '2025-2026',
  file_size INT DEFAULT 1024,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure columns exist safely without silent defaults for unmapped rows
ALTER TABLE documents ADD COLUMN IF NOT EXISTS institution_id TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'processed';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'Subject Notes';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS academic_year TEXT DEFAULT '2025-2026';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_size INT DEFAULT 1024;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS access_level TEXT NOT NULL DEFAULT 'all';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_type TEXT NOT NULL DEFAULT 'text';

-- 5. Document Chunks Table (Vector Embeddings - 768 dimensions for text-embedding-004)
CREATE TABLE IF NOT EXISTS document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  institution_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  chunk_index INT NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  embedding VECTOR(768)
);

ALTER TABLE document_chunks ADD COLUMN IF NOT EXISTS institution_id TEXT;
ALTER TABLE document_chunks ADD COLUMN IF NOT EXISTS subject TEXT NOT NULL DEFAULT 'General';
ALTER TABLE document_chunks ADD COLUMN IF NOT EXISTS chunk_index INT NOT NULL DEFAULT 0;

-- 6. HNSW Index for Fast Cosine Similarity Vector Search
CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx 
ON document_chunks 
USING hnsw (embedding vector_cosine_ops);

-- 7. Secure match_document_chunks RPC Function (Enforces Server-Side Institution Isolation)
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
  target_institution TEXT;
  user_role TEXT;
BEGIN
  -- Resolve caller's verified institution ID from user_profiles. If none, raise exception.
  target_institution := public.get_my_institution_id();
  IF target_institution IS NULL THEN
    RAISE EXCEPTION 'Access Denied: Authenticated user has no assigned institution membership.';
  END IF;

  user_role := public.get_my_role();

  -- Strict enforcement: Non-platform owners are strictly restricted to their verified institution.
  IF user_role NOT IN ('super_admin', 'platform_owner') THEN
    filter_institution_id := target_institution;
  ELSIF filter_institution_id IS NULL THEN
    filter_institution_id := target_institution;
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
  WHERE document_chunks.institution_id = filter_institution_id
    AND (
      documents.access_level = 'all'
      OR (documents.access_level = 'teacher' AND public.is_teacher_or_admin())
      OR (documents.access_level = 'admin' AND public.is_admin())
    )
    AND (1 - (document_chunks.embedding <=> query_embedding)) > match_threshold
  ORDER BY document_chunks.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

REVOKE ALL ON FUNCTION match_document_chunks(VECTOR(768), FLOAT, INT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION match_document_chunks(VECTOR(768), FLOAT, INT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION match_document_chunks(VECTOR(768), FLOAT, INT, TEXT) TO service_role;

-- 8. Row Level Security (RLS) Enforcement
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;

-- Documents RLS Policies (Strict Tenant & Access Level Isolation)
DROP POLICY IF EXISTS "Users can read authorized institution documents" ON documents;
CREATE POLICY "Users can read authorized institution documents"
ON documents FOR SELECT TO authenticated
USING (
  institution_id = public.get_my_institution_id()
  AND (
    access_level = 'all'
    OR (access_level = 'teacher' AND public.is_teacher_or_admin())
    OR (access_level = 'admin' AND public.is_admin())
  )
);

DROP POLICY IF EXISTS "Admins can manage documents" ON documents;
CREATE POLICY "Admins can manage documents"
ON documents FOR ALL TO authenticated
USING (
  public.is_admin()
  AND institution_id = public.get_my_institution_id()
)
WITH CHECK (
  public.is_admin()
  AND institution_id = public.get_my_institution_id()
);

-- Document Chunks RLS Policies (Strict Tenant Isolation)
DROP POLICY IF EXISTS "Users can read authorized institution chunks" ON document_chunks;
CREATE POLICY "Users can read authorized institution chunks"
ON document_chunks FOR SELECT TO authenticated
USING (
  institution_id = public.get_my_institution_id()
  AND EXISTS (
    SELECT 1 FROM documents d 
    WHERE d.id = document_chunks.document_id 
      AND d.institution_id = public.get_my_institution_id()
      AND (
        d.access_level = 'all'
        OR (d.access_level = 'teacher' AND public.is_teacher_or_admin())
        OR (d.access_level = 'admin' AND public.is_admin())
      )
  )
);

DROP POLICY IF EXISTS "Admins can manage document chunks" ON document_chunks;
CREATE POLICY "Admins can manage document chunks"
ON document_chunks FOR ALL TO authenticated
USING (
  public.is_admin()
  AND institution_id = public.get_my_institution_id()
)
WITH CHECK (
  public.is_admin()
  AND institution_id = public.get_my_institution_id()
);

-- 9. SAFE BACKFILL PROCEDURE (Explicit mapping, no silent defaults)
-- DO NOT run blindly. Inspect and map existing unassigned records first:
-- UPDATE documents SET institution_id = 'INST-VIDYA-01' WHERE institution_id IS NULL;
-- UPDATE document_chunks SET institution_id = 'INST-VIDYA-01' WHERE institution_id IS NULL;
