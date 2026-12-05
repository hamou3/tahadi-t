-- Harden the single-owner administrator identity and add least-privilege
-- self-service policies for new Supabase player profiles.
--
-- This migration intentionally imports no Base44 accounts or application data.

create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $fn$
  select exists (
    select 1
    from public.app_users u
    join auth.users au on au.id = u.auth_user_id
    where u.auth_user_id = auth.uid()
      and u.role = 'admin'
      and lower(coalesce(au.email, '')) = 'yujiohh123@gmail.com'
      and au.email_confirmed_at is not null
  );
$fn$;

-- Keep the application-user role synchronized with the verified owner email.
-- An unverified registration using the owner address remains a normal user.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.app_users (id, auth_user_id, email, full_name, display_name, role)
  values (
    new.id::text,
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', ''),
    case
      when lower(coalesce(new.email, '')) = 'yujiohh123@gmail.com'
       and new.email_confirmed_at is not null then 'admin'
      else 'user'
    end
  )
  on conflict (auth_user_id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        role = excluded.role;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_tahadi on auth.users;
drop trigger if exists on_auth_user_owner_sync_tahadi on auth.users;
create trigger on_auth_user_owner_sync_tahadi
after insert or update of email, email_confirmed_at on auth.users
for each row execute function public.handle_new_auth_user();

-- Reconcile rows that already existed before this hardening migration was run.
update public.app_users u
set role = case
  when lower(coalesce(au.email, '')) = 'yujiohh123@gmail.com'
   and au.email_confirmed_at is not null then 'admin'
  else 'user'
end,
email = au.email
from auth.users au
where au.id = u.auth_user_id;

-- Player profile rows are keyed to the authenticated Supabase UUID stored as text.
-- Players may create/read their own profile and edit only presentation fields.
alter table public.player_profiles enable row level security;

drop policy if exists player_profiles_read_self on public.player_profiles;
create policy player_profiles_read_self on public.player_profiles
for select to authenticated
using (user_id = auth.uid()::text);

drop policy if exists player_profiles_insert_self on public.player_profiles;
create policy player_profiles_insert_self on public.player_profiles
for insert to authenticated
with check (user_id = auth.uid()::text);

drop policy if exists player_profiles_update_self on public.player_profiles;
create policy player_profiles_update_self on public.player_profiles
for update to authenticated
using (user_id = auth.uid()::text)
with check (user_id = auth.uid()::text);

-- Column grants prevent clients from changing XP, level, match statistics,
-- achievements, or streaks even when they own the profile row.
revoke all on table public.player_profiles from anon, authenticated;
grant select on table public.player_profiles to authenticated;
grant insert (user_id, display_name, avatar_url) on table public.player_profiles to authenticated;
grant update (display_name, avatar_url, last_seen_at) on table public.player_profiles to authenticated;

-- Match history is read-only to its owner. Match records are written by trusted
-- server-side game operations after those operations are migrated to Supabase.
alter table public.player_matches enable row level security;
drop policy if exists player_matches_read_self on public.player_matches;
create policy player_matches_read_self on public.player_matches
for select to authenticated
using (user_id = auth.uid()::text);

revoke all on table public.player_matches from anon, authenticated;
grant select on table public.player_matches to authenticated;

-- Ensure the authenticated role can read only its own application identity.
alter table public.app_users enable row level security;
