-- Create student study plans table for personalized AI study plans
create table if not exists student_study_plans (
  id uuid primary key default gen_random_uuid(),
  student_id int not null,
  institution_id text not null default 'INST-VIDYA-01',
  subject text not null,
  learning_objective text not null,
  recommended_topic text not null,
  suggested_study_duration text not null default '2.5 hours',
  practice_activity text not null,
  source_material text,
  progress_status text not null default 'Pending', -- 'Pending', 'In Progress', 'Completed'
  created_at timestamptz not null default now()
);
