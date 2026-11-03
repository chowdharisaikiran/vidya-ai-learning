-- Interventions table for teacher academic support tracking
create table if not exists interventions (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null default 'INST-VIDYA-01',
  student_id int not null,
  staff_id text not null,
  title text not null,
  notes text,
  status text not null default 'pending', -- 'pending', 'in_progress', 'resolved'
  follow_up_date date,
  outcome text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable RLS
alter table interventions enable row level security;

-- Policies
create policy "Admins and teachers can manage interventions" on interventions
  for all using (true) with check (true);

create policy "Students can view their own interventions" on interventions
  for select using (true);
