-- Enable vector extension for RAG pgvector similarity search
create extension if not exists vector;

-- Documents table for storing uploaded knowledge base metadata
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null default 'INST-VIDYA-01',
  title text not null,
  subject text not null,
  uploader text not null default 'Admin',
  access_level text not null default 'all', -- 'all', 'student', 'teacher', 'admin'
  file_type text not null default 'text', -- 'pdf', 'txt', 'notes', 'syllabus'
  created_at timestamptz not null default now()
);

-- Document chunks table for vector embeddings and similarity retrieval
create table if not exists document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  institution_id text not null default 'INST-VIDYA-01',
  subject text not null,
  chunk_index int not null default 0,
  content text not null,
  embedding vector(768)
);

-- Create HNSW index for fast vector similarity search
create index if not exists document_chunks_embedding_idx on document_chunks 
using hnsw (embedding vector_cosine_ops);

-- Similarity search function matching query embedding against document chunks
create or replace function match_document_chunks (
  query_embedding vector(768),
  match_threshold float,
  match_count int,
  filter_institution_id text DEFAULT NULL
)
returns table (
  id uuid,
  document_id uuid,
  content text,
  subject text,
  institution_id text,
  document_title text,
  similarity float
)
language plpgsql
as $$
begin
  return query
  select
    document_chunks.id,
    document_chunks.document_id,
    document_chunks.content,
    document_chunks.subject,
    document_chunks.institution_id,
    documents.title as document_title,
    1 - (document_chunks.embedding <=> query_embedding) as similarity
  from document_chunks
  join documents on documents.id = document_chunks.document_id
  where (filter_institution_id is null or document_chunks.institution_id = filter_institution_id)
    and (1 - (document_chunks.embedding <=> query_embedding)) > match_threshold
  order by document_chunks.embedding <=> query_embedding
  limit match_count;
end;
$$;
