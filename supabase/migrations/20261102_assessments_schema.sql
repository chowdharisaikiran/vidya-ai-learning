-- Assessments table for AI-powered quizzes & teacher assessments
create table if not exists assessments (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null default 'INST-VIDYA-01',
  title text not null,
  subject text not null,
  topic text not null,
  difficulty text not null default 'Medium', -- 'Easy', 'Medium', 'Hard'
  question_count int not null default 5,
  created_by text not null,
  start_date timestamptz not null default now(),
  deadline timestamptz not null default (now() + interval '7 days'),
  time_limit_mins int not null default 30,
  is_published boolean not null default false,
  assigned_class text not null default 'Grade 11',
  created_at timestamptz not null default now()
);

-- Quiz questions table
create table if not exists quiz_questions (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid references assessments(id) on delete cascade,
  question_text text not null,
  question_type text not null default 'mcq', -- 'mcq', 'true_false', 'short_answer'
  options jsonb, -- array of options for mcq
  correct_answer text not null,
  explanation text,
  source_reference text
);

-- Student submissions table
create table if not exists student_submissions (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid references assessments(id) on delete cascade,
  student_id int not null,
  score numeric(5,2) default 0,
  max_score numeric(5,2) default 100,
  status text not null default 'submitted', -- 'submitted', 'graded'
  submitted_at timestamptz not null default now(),
  teacher_feedback text,
  is_released boolean not null default false
);

-- Student individual answers table
create table if not exists student_answers (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid references student_submissions(id) on delete cascade,
  question_id uuid references quiz_questions(id) on delete cascade,
  student_answer text not null,
  is_correct boolean not null default false,
  ai_feedback text
);
