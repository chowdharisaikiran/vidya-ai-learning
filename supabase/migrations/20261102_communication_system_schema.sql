-- Notifications table
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null default 'INST-VIDYA-01',
  user_id text not null, -- user auth id or student/staff id
  title text not null,
  message text not null,
  type text not null default 'general', -- 'assessment', 'deadline', 'result', 'attendance', 'announcement', 'intervention'
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Messages table for Teacher-Student communication
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null default 'INST-VIDYA-01',
  sender_id text not null,
  sender_name text not null,
  recipient_id text not null, -- student id or teacher id/auth id
  subject text not null,
  content text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Announcements table for Institution Admins
create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null default 'INST-VIDYA-01',
  author_id text not null,
  author_name text not null,
  title text not null,
  content text not null,
  target_audience text not null default 'all', -- 'all', 'students', 'teachers', 'class'
  target_class text,
  is_pinned boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- Calendar events table
create table if not exists calendar_events (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null default 'INST-VIDYA-01',
  title text not null,
  event_type text not null default 'event', -- 'exam', 'quiz_deadline', 'assignment_deadline', 'holiday', 'event'
  event_date date not null,
  description text,
  created_by text not null,
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table notifications enable row level security;
alter table messages enable row level security;
alter table announcements enable row level security;
alter table calendar_events enable row level security;

-- Policies
create policy "Allow read/write on notifications" on notifications for all using (true) with check (true);
create policy "Allow read/write on messages" on messages for all using (true) with check (true);
create policy "Allow read/write on announcements" on announcements for all using (true) with check (true);
create policy "Allow read/write on calendar_events" on calendar_events for all using (true) with check (true);
