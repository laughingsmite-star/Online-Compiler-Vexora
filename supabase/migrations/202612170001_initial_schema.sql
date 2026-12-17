-- VEXORA Initial PostgreSQL Schema & Row-Level Security (RLS)
-- Zero-Cost Supabase Free Tier compatible: large trace blobs live in Supabase Storage, not DB rows.

create extension if not exists pgcrypto;

-- 1. PROFILES & USER PREFERENCES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-zA-Z0-9_-]{3,32}$'),
  display_name text not null default '',
  avatar_url text,
  bio text not null default '',
  interests text[] not null default '{}',
  competitive_rating integer not null default 1200 check (competitive_rating >= 100),
  rating_deviation integer not null default 350 check (rating_deviation >= 30 and rating_deviation <= 350),
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  is_public boolean not null default true,
  privacy_settings jsonb not null default '{"showRating":true,"showFriends":true,"showHeatmap":true,"showMatches":true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_username_lower on public.profiles (lower(username));

create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  editor_font_size integer not null default 14 check (editor_font_size between 10 and 28),
  editor_theme text not null default 'auto',
  keybindings text not null default 'standard',
  timezone text not null default 'UTC',
  reduced_motion boolean not null default false,
  email_notifications boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 2. PROJECTS, FILES, VERSIONS & OPT-IN SHARING
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  default_language text not null default 'python',
  is_public boolean not null default false,
  forked_from_id uuid references public.projects(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_owner on public.projects (owner_id, updated_at desc);

create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  path text not null check (char_length(path) between 1 and 260 and path not like '%..%'),
  language text not null default 'python',
  content text not null default '',
  is_folder boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (project_id, path)
);

create index if not exists idx_project_files_project on public.project_files (project_id);

create table if not exists public.project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  snapshot jsonb not null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (project_id, version_number)
);

create table if not exists public.shared_projects (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  slug text not null unique,
  title text not null,
  summary text not null default '',
  include_trace boolean not null default false,
  trace_storage_path text,
  is_revoked boolean not null default false,
  view_count integer not null default 0 check (view_count >= 0),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index if not exists idx_shared_projects_slug on public.shared_projects (slug) where is_revoked = false;

-- 3. FRIENDS, REQUESTS, BLOCKS, REPORTS & NOTIFICATIONS
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (sender_id <> receiver_id)
);

create index if not exists idx_friend_requests_receiver on public.friend_requests (receiver_id, status);

create table if not exists public.friends (
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.abuse_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_user_id uuid references public.profiles(id) on delete set null,
  target_type text not null,
  target_id text not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_unread on public.notifications (user_id, is_read, created_at desc);

-- 4. CONTRIBUTIONS, STREAKS & ACHIEVEMENTS
create table if not exists public.contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  activity_date date not null,
  category text not null check (category in ('submission', 'lesson', 'challenge', 'project_update', 'visualization', 'match')),
  source_ref text not null,
  points integer not null default 1 check (points between 1 and 20),
  created_at timestamptz not null default now(),
  unique (user_id, category, source_ref)
);

create index if not exists idx_contributions_user_date on public.contributions (user_id, activity_date desc);

create table if not exists public.streaks (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  last_active_date date,
  timezone text not null default 'UTC',
  freeze_tokens integer not null default 1 check (freeze_tokens >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.streak_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.streak_group_members (
  group_id uuid not null references public.streak_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.achievements (
  id text primary key,
  title text not null,
  description text not null,
  category text not null,
  icon text not null default 'award',
  xp_reward integer not null default 50 check (xp_reward >= 0),
  criteria jsonb not null default '{}'::jsonb
);

create table if not exists public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id text not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

-- 5. COMPETITIVE PROGRAMMING: PROBLEMS, TEST CASES, SUBMISSIONS, CONTESTS, LEADERBOARDS
create table if not exists public.problems (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  difficulty text not null check (difficulty in ('beginner', 'easy', 'medium', 'hard', 'expert')),
  tags text[] not null default '{}',
  constraints text not null default '',
  examples jsonb not null default '[]'::jsonb,
  input_format text not null default '',
  output_format text not null default '',
  supported_languages text[] not null default '{python,javascript,typescript,c,cpp,java}',
  editorial text not null default '',
  hints text[] not null default '{}',
  time_limit_ms integer not null default 2000 check (time_limit_ms between 250 and 10000),
  memory_limit_mb integer not null default 128 check (memory_limit_mb between 32 and 512),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.problem_test_cases (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references public.problems(id) on delete cascade,
  input text not null,
  expected_output text not null,
  is_hidden boolean not null default true,
  order_index integer not null default 0
);

create index if not exists idx_problem_test_cases_problem on public.problem_test_cases (problem_id, order_index);

create table if not exists public.contests (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  cadence text not null check (cadence in ('daily', 'weekly', 'monthly', 'seasonal', 'special')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_rated boolean not null default true,
  rules jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.contest_participants (
  contest_id uuid not null references public.contests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null default 0,
  penalty_seconds integer not null default 0,
  rank integer,
  rating_before integer,
  rating_after integer,
  joined_at timestamptz not null default now(),
  primary key (contest_id, user_id)
);

create table if not exists public.leaderboards (
  scope text not null,
  period_key text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null default 0,
  rank integer not null check (rank >= 1),
  updated_at timestamptz not null default now(),
  primary key (scope, period_key, user_id)
);

-- 6. CHESS-STYLE MULTIPLAYER ROOMS & MATCHES
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (char_length(code) between 6 and 12),
  host_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null check (mode in ('1v1', 'tournament', 'team', 'race')),
  status text not null default 'lobby' check (status in ('lobby', 'in_progress', 'completed', 'cancelled')),
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  team text,
  is_ready boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  problem_id uuid not null references public.problems(id) on delete restrict,
  status text not null default 'active' check (status in ('active', 'finished', 'aborted')),
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  winner_id uuid references public.profiles(id) on delete set null,
  results jsonb not null default '{}'::jsonb
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  problem_id uuid not null references public.problems(id) on delete cascade,
  match_id uuid references public.matches(id) on delete set null,
  contest_id uuid references public.contests(id) on delete set null,
  language text not null,
  source_code text not null,
  verdict text not null check (verdict in ('pending', 'accepted', 'wrong_answer', 'tle', 'mle', 'compile_error', 'runtime_error')),
  runtime_ms integer,
  memory_kb integer,
  passed_count integer not null default 0,
  total_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_submissions_user_problem on public.submissions (user_id, problem_id, created_at desc);

create table if not exists public.match_events (
  id bigint generated always as identity primary key,
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 7. LEARNING PATHS, CAMPAIGNS, REFERRALS & ANALYTICS
create table if not exists public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  language text not null,
  level text not null check (level in ('beginner', 'intermediate', 'advanced')),
  description text not null default '',
  order_index integer not null default 0
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  slug text not null,
  title text not null,
  content_md text not null default '',
  starter_code text not null default '',
  language text not null default 'python',
  visualizer_preset jsonb,
  quiz jsonb,
  order_index integer not null default 0,
  unique (path_id, slug)
);

create table if not exists public.lesson_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  status text not null default 'started' check (status in ('started', 'completed')),
  completed_at timestamptz,
  primary key (user_id, lesson_id)
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  rewards jsonb not null default '{}'::jsonb,
  challenge_ids uuid[] not null default '{}'
);

create table if not exists public.campaign_participants (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  progress_count integer not null default 0,
  completed_at timestamptz,
  primary key (campaign_id, user_id)
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_user_id uuid not null unique references public.profiles(id) on delete cascade,
  code text not null,
  status text not null default 'pending' check (status in ('pending', 'qualified', 'rejected')),
  created_at timestamptz not null default now(),
  check (referrer_id <> referred_user_id)
);

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  session_hash text not null,
  user_id uuid references public.profiles(id) on delete set null,
  event_name text not null,
  route text not null,
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_analytics_created on public.analytics_events (created_at desc);

-- 8. ROW-LEVEL SECURITY ENABLEMENT
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.projects enable row level security;
alter table public.project_files enable row level security;
alter table public.project_versions enable row level security;
alter table public.shared_projects enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friends enable row level security;
alter table public.user_blocks enable row level security;
alter table public.abuse_reports enable row level security;
alter table public.notifications enable row level security;
alter table public.contributions enable row level security;
alter table public.streaks enable row level security;
alter table public.streak_groups enable row level security;
alter table public.streak_group_members enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.problems enable row level security;
alter table public.problem_test_cases enable row level security;
alter table public.contests enable row level security;
alter table public.contest_participants enable row level security;
alter table public.leaderboards enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.matches enable row level security;
alter table public.submissions enable row level security;
alter table public.match_events enable row level security;
alter table public.learning_paths enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_participants enable row level security;
alter table public.referrals enable row level security;
alter table public.analytics_events enable row level security;

-- 9. RLS POLICIES
-- Profiles: public profiles readable by anyone; users manage only their own row
create policy "profiles_select_public_or_self" on public.profiles
  for select using (is_public = true or auth.uid() = id);
create policy "profiles_update_self" on public.profiles
  for update using (auth.uid() = id);

-- User preferences: strictly owner
create policy "prefs_owner_all" on public.user_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Projects & files: PRIVATE BY DEFAULT; strictly owner unless shared explicitly
create policy "projects_owner_all" on public.projects
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "project_files_owner_all" on public.project_files
  for all using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

create policy "project_versions_owner_all" on public.project_versions
  for all using (auth.uid() = created_by) with check (auth.uid() = created_by);

-- Shared projects: public read ONLY if not revoked; owner manages
create policy "shared_projects_public_read" on public.shared_projects
  for select using (is_revoked = false or auth.uid() = owner_id);
create policy "shared_projects_owner_write" on public.shared_projects
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Also allow reading files of non-revoked shared projects
create policy "project_files_shared_read" on public.project_files
  for select using (
    exists (
      select 1 from public.shared_projects sp
      where sp.project_id = project_id and sp.is_revoked = false
    )
  );

-- Friends & blocks & notifications
create policy "friend_requests_participant" on public.friend_requests
  for all using (auth.uid() = sender_id or auth.uid() = receiver_id)
  with check (auth.uid() = sender_id or auth.uid() = receiver_id);

create policy "friends_participant" on public.friends
  for select using (auth.uid() = user_id or auth.uid() = friend_id);

create policy "blocks_owner" on public.user_blocks
  for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

create policy "reports_insert_self" on public.abuse_reports
  for insert with check (auth.uid() = reporter_id);

create policy "notifications_owner" on public.notifications
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Contributions, streaks, achievements: readable publicly when profile is public; writes ONLY via server/RPC
create policy "contributions_read_public_or_self" on public.contributions
  for select using (
    auth.uid() = user_id or exists (
      select 1 from public.profiles p where p.id = user_id and p.is_public = true
    )
  );

create policy "streaks_read_public_or_self" on public.streaks
  for select using (
    auth.uid() = user_id or exists (
      select 1 from public.profiles p where p.id = user_id and p.is_public = true
    )
  );

create policy "achievements_public_read" on public.achievements
  for select using (true);

create policy "user_achievements_read" on public.user_achievements
  for select using (true);

create policy "streak_groups_member_read" on public.streak_groups
  for select using (
    auth.uid() = owner_id or exists (
      select 1 from public.streak_group_members m where m.group_id = id and m.user_id = auth.uid()
    )
  );
create policy "streak_groups_owner_write" on public.streak_groups
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "streak_group_members_read" on public.streak_group_members
  for select using (
    auth.uid() = user_id or exists (
      select 1 from public.streak_group_members m2 where m2.group_id = group_id and m2.user_id = auth.uid()
    )
  );

-- Problems & hidden test cases: NEVER expose is_hidden = true to normal clients!
create policy "problems_public_read" on public.problems
  for select using (is_published = true);

create policy "test_cases_sample_only" on public.problem_test_cases
  for select using (is_hidden = false);

-- Submissions: users read only their own submissions (server service inserts/updates verdicts)
create policy "submissions_owner_read" on public.submissions
  for select using (auth.uid() = user_id);

-- Contests, leaderboards, learning paths, campaigns: public read
create policy "contests_public_read" on public.contests for select using (true);
create policy "contest_participants_read" on public.contest_participants for select using (true);
create policy "leaderboards_public_read" on public.leaderboards for select using (true);
create policy "learning_paths_public_read" on public.learning_paths for select using (true);
create policy "lessons_public_read" on public.lessons for select using (true);
create policy "lesson_progress_owner" on public.lesson_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "campaigns_public_read" on public.campaigns for select using (true);
create policy "campaign_participants_read" on public.campaign_participants
  for select using (auth.uid() = user_id);

-- Multiplayer rooms & matches: visible only to members
create policy "rooms_member_read" on public.rooms
  for select using (
    auth.uid() = host_id or exists (
      select 1 from public.room_members rm where rm.room_id = id and rm.user_id = auth.uid()
    )
  );

create policy "room_members_read" on public.room_members
  for select using (
    exists (
      select 1 from public.room_members rm where rm.room_id = room_id and rm.user_id = auth.uid()
    )
  );

create policy "matches_participant_read" on public.matches
  for select using (
    exists (
      select 1 from public.room_members rm where rm.room_id = room_id and rm.user_id = auth.uid()
    )
  );

create policy "match_events_participant_read" on public.match_events
  for select using (
    exists (
      select 1 from public.matches m
      join public.room_members rm on rm.room_id = m.room_id
      where m.id = match_id and rm.user_id = auth.uid()
    )
  );

create policy "referrals_participant_read" on public.referrals
  for select using (auth.uid() = referrer_id or auth.uid() = referred_user_id);

-- 10. AUTO-CREATE PROFILE & STREAK ON SIGNUP
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  base_username text;
begin
  base_username := coalesce(
    nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'username', ''), '[^a-zA-Z0-9_-]', '', 'g'), ''),
    'dev_' || substr(replace(new.id::text, '-', ''), 1, 8)
  );

  insert into public.profiles (id, username, display_name)
  values (new.id, base_username, coalesce(new.raw_user_meta_data->>'display_name', base_username))
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.streaks (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
