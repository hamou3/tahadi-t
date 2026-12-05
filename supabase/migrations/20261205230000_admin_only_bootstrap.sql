-- Restrict application administrator access to the single owner account.
-- No Base44 users, profiles, scores, rooms, or historical records are imported.

update public.app_users u
set role = case
  when exists (
    select 1
    from auth.users au
    where au.id = u.auth_user_id
      and lower(au.email) = 'yujiohh123@gmail.com'
  ) then 'admin'
  else 'user'
end;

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
    case when lower(coalesce(new.email, '')) = 'yujiohh123@gmail.com' then 'admin' else 'user' end
  )
  on conflict (auth_user_id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        role = case
          when lower(coalesce(excluded.email, '')) = 'yujiohh123@gmail.com' then 'admin'
          else 'user'
        end;
  return new;
end;
$$;
