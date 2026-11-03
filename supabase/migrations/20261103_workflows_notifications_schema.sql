-- Workflow rules and notification preferences tables
create table if not exists notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id text not null unique,
  in_app_enabled boolean not null default true,
  email_enabled boolean not null default true,
  quiet_hours_start text default '22:00',
  quiet_hours_end text default '07:00',
  language text not null default 'en',
  categories jsonb not null default '{"attendance": true, "assessments": true, "performance": true, "announcements": true}'::jsonb
);

create table if not exists workflow_rules (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null default 'INST-VIDYA-01',
  workflow_type text not null, -- 'attendance_threshold', 'academic_decline', 'study_reminder', 'pending_intervention', 'assessment_deadline'
  is_enabled boolean not null default true,
  threshold_value numeric(5,2) not null default 75.00,
  recipient_role text not null default 'teacher',
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table notification_preferences enable row level security;
alter table workflow_rules enable row level security;

-- Policies
create policy "Allow read/write on notification_preferences" on notification_preferences for all using (true) with check (true);
create policy "Allow read/write on workflow_rules" on workflow_rules for all using (true) with check (true);
