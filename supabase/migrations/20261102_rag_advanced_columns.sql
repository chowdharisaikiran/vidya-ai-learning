-- Add advanced RAG knowledge base columns to documents table if not present
alter table if exists documents add column if not exists status text default 'processed';
alter table if exists documents add column if not exists category text default 'Subject Notes';
alter table if exists documents add column if not exists academic_year text default '2025-2026';
alter table if exists documents add column if not exists file_size int default 1024;
