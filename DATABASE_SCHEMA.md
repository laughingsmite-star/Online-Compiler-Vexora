# VEXORA — Database Schema & Data Integrity

## 1. Platform & Storage Strategy

- **Engine**: Supabase PostgreSQL (500 MB free-tier cap).
- **Migrations**: Versioned SQL migrations under `supabase/migrations/`.
- **Security**: Row-Level Security (RLS) enabled on **every** table. Server-authoritative tables (hidden test cases, ratings, validated contributions, match states) restrict direct client writes.
- **Storage Discipline**:
  - Do not store huge execution traces in Postgres columns.
  - Only shared projects/visualizations that opt in to trace sharing persist a gzip-compressed trace in Supabase Storage (`traces` bucket, capped at 512 KB/file) referenced by `shared_projects.trace_storage_path`.

## 2. Core Tables (All Required Entities)

### Identity & Preferences
- `profiles`: `id (PK, FK auth.users)`, `username (unique, ci)`, `display_name`, `avatar_url`, `bio`, `interests text[]`, `competitive_rating int default 1200`, `rating_deviation int default 350`, `xp int default 0`, `level int default 1`, `is_public boolean default true`, `privacy_settings jsonb`, `created_at`, `updated_at`.
- `user_preferences`: `user_id (PK, FK profiles)`, `theme`, `editor_font_size`, `editor_theme`, `keybindings`, `timezone`, `reduced_motion`, `email_notifications`, `updated_at`.

### IDE Projects & Opt-In Sharing
- `projects`: `id (PK uuid)`, `owner_id (FK profiles)`, `title`, `description`, `default_language`, `is_public boolean default false`, `forked_from_id (nullable FK projects)`, `created_at`, `updated_at`.
- `project_files`: `id (PK uuid)`, `project_id (FK projects on delete cascade)`, `path text`, `language`, `content text`, `is_folder boolean`, `updated_at`. Unique `(project_id, path)`.
- `project_versions`: `id (PK uuid)`, `project_id (FK projects)`, `version_number int`, `snapshot jsonb`, `created_by (FK profiles)`, `created_at`.
- `shared_projects`: `id (PK uuid)`, `project_id (FK projects)`, `owner_id (FK profiles)`, `slug (unique)`, `title`, `summary`, `include_trace boolean default false`, `trace_storage_path text`, `is_revoked boolean default false`, `view_count int default 0`, `created_at`, `revoked_at`.

### Social, Friends & Notifications
- `friend_requests`: `id (PK uuid)`, `sender_id (FK profiles)`, `receiver_id (FK profiles)`, `status ('pending'|'accepted'|'rejected'|'cancelled')`, `created_at`, `responded_at`. Check `sender_id <> receiver_id`.
- `friends`: `user_id (FK profiles)`, `friend_id (FK profiles)`, `created_at`. Primary key `(user_id, friend_id)`.
- `user_blocks` & `abuse_reports`: Safety tables for blocking and moderation.
- `notifications`: `id (PK uuid)`, `user_id (FK profiles)`, `type`, `payload jsonb`, `is_read boolean default false`, `created_at`.

### Contributions, Streaks & Achievements
- `contributions`: `id (PK uuid)`, `user_id (FK profiles)`, `activity_date date`, `category ('submission'|'lesson'|'challenge'|'project_update'|'visualization'|'match')`, `source_ref text`, `points int`, `created_at`. Unique `(user_id, category, source_ref)` prevents duplicate farming.
- `streaks`: `user_id (PK, FK profiles)`, `current_streak int`, `longest_streak int`, `last_active_date date`, `timezone text`, `freeze_tokens int default 1`, `updated_at`.
- `streak_groups` & `streak_group_members`: Friend streak groups with shared daily challenge goals.
- `achievements`: `id (PK text)`, `title`, `description`, `category`, `icon`, `xp_reward int`, `criteria jsonb`.
- `user_achievements`: `(user_id, achievement_id)` PK, `unlocked_at`.

### Competitive Programming & Judging
- `problems`: `id (PK uuid)`, `slug (unique)`, `title`, `description`, `difficulty`, `tags text[]`, `constraints text`, `examples jsonb`, `input_format text`, `output_format text`, `supported_languages text[]`, `editorial text`, `hints text[]`, `time_limit_ms int`, `memory_limit_mb int`, `is_published boolean`.
- `problem_test_cases`: `id (PK uuid)`, `problem_id (FK problems)`, `input text`, `expected_output text`, `is_hidden boolean default true`, `order_index int`. **RLS denies all non-service reads where `is_hidden = true`.**
- `submissions`: `id (PK uuid)`, `user_id (FK profiles)`, `problem_id (FK problems)`, `match_id (nullable FK matches)`, `language`, `source_code text`, `verdict`, `runtime_ms int`, `memory_kb int`, `passed_count int`, `total_count int`, `created_at`.
- `contests`: `id (PK uuid)`, `slug (unique)`, `title`, `cadence ('daily'|'weekly'|'monthly'|'seasonal'|'special')`, `starts_at`, `ends_at`, `is_rated boolean`, `rules jsonb`.
- `contest_participants`: `(contest_id, user_id)` PK, `score int`, `penalty_seconds int`, `rank int`, `rating_before int`, `rating_after int`.
- `leaderboards`: Materialized/cached snapshot rows `(scope, period_key, user_id, score, rank, updated_at)`.

### Chess-Style Multiplayer Rooms & Matches
- `rooms`: `id (PK uuid)`, `code (unique 8-char)`, `host_id (FK profiles)`, `mode ('1v1'|'tournament'|'team'|'race')`, `status ('lobby'|'in_progress'|'completed'|'cancelled')`, `settings jsonb`, `created_at`.
- `room_members`: `(room_id, user_id)` PK, `team text`, `is_ready boolean default false`, `joined_at`.
- `matches`: `id (PK uuid)`, `room_id (FK rooms)`, `problem_id (FK problems)`, `status ('active'|'finished'|'aborted')`, `started_at`, `ends_at`, `winner_id (nullable FK profiles)`, `results jsonb`.
- `match_events`: `id (PK bigint identity)`, `match_id (FK matches)`, `user_id (FK profiles)`, `event_type`, `payload jsonb`, `created_at`.

### Learning, Campaigns, Referrals & Analytics
- `learning_paths`: `id (PK uuid)`, `slug`, `title`, `language`, `level`, `description`, `order_index`.
- `lessons`: `id (PK uuid)`, `path_id (FK learning_paths)`, `slug`, `title`, `content_md`, `starter_code`, `language`, `visualizer_preset jsonb`, `quiz jsonb`, `order_index`.
- `lesson_progress`: `(user_id, lesson_id)` PK, `status`, `completed_at`.
- `campaigns` & `campaign_participants`: Multi-day themed events (e.g., *7 Days of Python*, *30 Days of Algorithms*).
- `referrals`: `id (PK uuid)`, `referrer_id (FK profiles)`, `referred_user_id (unique FK profiles)`, `code`, `status ('pending'|'qualified'|'rejected')`, `created_at`.
- `analytics_events`: `id (PK bigint identity)`, `session_hash text`, `user_id (nullable FK profiles)`, `event_name text`, `route text`, `properties jsonb`, `created_at` (with retention purge policy).

## 3. Server-Side Integrity Rules

- **Private by Default**: `projects.is_public = false`; RLS ensures `owner_id = auth.uid()` for all reads/writes unless explicitly linked to a non-revoked `shared_projects` record.
- **Hidden Test Protection**: `problem_test_cases` with `is_hidden = true` are accessible **only** to the Cloudflare Worker / Sandbox service role during judging.
- **Contribution Validation**: Client cannot insert directly into `contributions` or `streaks`; only server RPCs / Workers insert after verifying an accepted submission, completed lesson, or match event.
