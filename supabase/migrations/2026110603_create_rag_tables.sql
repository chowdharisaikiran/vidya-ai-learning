-- Migration 3: Create RAG Tables (documents and document_chunks) with composite foreign key integrity
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id VARCHAR(50) NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  uploader TEXT NOT NULL DEFAULT 'Admin',
  access_level TEXT NOT NULL DEFAULT 'all' CHECK (access_level IN ('all', 'teacher', 'admin')),
  file_type TEXT NOT NULL DEFAULT 'text',
  status TEXT DEFAULT 'processed',
  category TEXT DEFAULT 'Subject Notes',
  academic_year TEXT DEFAULT '2025-2026',
  file_size INT DEFAULT 1024,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_document_id_institution UNIQUE (id, institution_id)
);

CREATE TABLE IF NOT EXISTS public.document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL,
  institution_id VARCHAR(50) NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  chunk_index INT NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  embedding VECTOR(768),
  CONSTRAINT fk_chunk_document_institution FOREIGN KEY (document_id, institution_id) 
    REFERENCES public.documents(id, institution_id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX IF NOT EXISTS idx_documents_institution ON public.documents(institution_id);
CREATE INDEX IF NOT EXISTS idx_chunks_institution ON public.document_chunks(institution_id);
CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx ON public.document_chunks USING hnsw (embedding vector_cosine_ops);
