-- VEXORA Role Privileges & Social Integrity Triggers
-- Enables Supabase PostgREST queries for anon & authenticated roles while RLS enforces exact row isolation.

grant usage on schema public to anon, authenticated;

-- Public read-only tables (RLS still filters hidden/private rows)
grant select on
  public.profiles,
  public.shared_projects,
  public.project_files,
  public.contributions,
  public.streaks,
  public.achievements,
  public.user_achievements,
  public.problems,
  public.problem_test_cases,
  public.contests,
  public.contest_participants,
  public.leaderboards,
  public.learning_paths,
  public.lessons,
  public.campaigns
to anon, authenticated;

-- Authenticated user-owned & social tables (enforced by RLS)
grant select, insert, update, delete on
  public.projects,
  public.project_files,
  public.project_versions,
  public.shared_projects,
  public.user_preferences,
  public.friend_requests,
  public.user_blocks,
  public.streak_groups,
  public.notifications,
  public.lesson_progress
to authenticated;

grant select, update on public.profiles to authenticated;
grant insert on public.abuse_reports to authenticated;
grant select, insert on public.streak_group_members to authenticated;

grant select on
  public.friends,
  public.submissions,
  public.rooms,
  public.room_members,
  public.matches,
  public.match_events,
  public.campaign_participants,
  public.referrals
to authenticated;

grant usage, select on all sequences in schema public to anon, authenticated;

-- Allow joining/creating membership for self in streak groups
drop policy if exists "streak_group_members_insert_self" on public.streak_group_members;
create policy "streak_group_members_insert_self" on public.streak_group_members
  for insert with check (auth.uid() = user_id);

-- Automatically create bidirectional friendship rows when receiver accepts a friend request
create or replace function public.handle_friend_request_accepted()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' then
    insert into public.friends (user_id, friend_id)
    values (new.sender_id, new.receiver_id), (new.receiver_id, new.sender_id)
    on conflict (user_id, friend_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_friend_request_accepted on public.friend_requests;
create trigger on_friend_request_accepted
  after update on public.friend_requests
  for each row execute procedure public.handle_friend_request_accepted();
