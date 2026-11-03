-- Tutor sessions and analytics table
create table if not exists tutor_sessions (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null default 'INST-VIDYA-01',
  student_id int not null,
  topic text not null,
  language text not null default 'en',
  mode text not null default 'explain',
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table tutor_sessions enable row level security;

-- Policy
create policy "Allow read/write on tutor_sessions" on tutor_sessions for all using (true) with check (true);
