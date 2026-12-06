-- Atomic room lifecycle operations for the Supabase migration.
-- These RPCs are server-only: callers must first verify the Supabase identity,
-- then invoke them through the server-side service-role client.
-- All mutations for one actor are serialized with an advisory transaction lock.
-- Room rows are locked in deterministic order to avoid cross-room deadlocks.

create or replace function public.tahadi_create_room_atomic(
  p_user_id text,
  p_name text,
  p_avatar_url text,
  p_team_size integer,
  p_rounds integer,
  p_powers_enabled boolean,
  p_allowed_powers jsonb,
  p_saboteur_enabled boolean,
  p_timer_mode text,
  p_referee_enabled boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_room_id text;
  v_host_player_id text;
  v_code text;
  v_attempt integer;
  v_seat record;
  v_room record;
  v_now timestamptz := now();
begin
  if nullif(trim(p_user_id), '') is null then
    raise exception 'A verified user id is required' using errcode = '22023';
  end if;
  if p_team_size not between 2 and 3 then
    raise exception 'Invalid team size' using errcode = '22023';
  end if;
  if p_rounds not between 1 and 9 then
    raise exception 'Invalid round count' using errcode = '22023';
  end if;
  if p_timer_mode not in ('timed', 'open') then
    raise exception 'Invalid timer mode' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id, 0));

  -- Lock every room already occupied by this user in a stable order.
  perform r.id
    from public.rooms r
   where exists (select 1 from public.room_players rp where rp.room_id = r.id and rp.user_id = p_user_id)
   order by r.id
   for update;

  for v_seat in
    select rp.id as player_id, rp.room_id, rp.is_host, r.status
      from public.room_players rp
      join public.rooms r on r.id = rp.room_id
     where rp.user_id = p_user_id
     order by r.id
  loop
    if v_seat.status = 'playing' then
      return jsonb_build_object('ok', false, 'error', 'أنت في مباراة جارية. أكملها أولاً قبل إنشاء غرفة جديدة.');
    end if;

    if v_seat.status = 'waiting' and coalesce(v_seat.is_host, false) then
      delete from public.rooms where id = v_seat.room_id;
    else
      delete from public.room_players where id = v_seat.player_id;
      update public.rooms
         set players_count = (select count(*) from public.room_players where room_id = v_seat.room_id),
             sync_tick = coalesce(sync_tick, 0) + 1,
             last_activity = v_now
       where id = v_seat.room_id;
    end if;
  end loop;

  for v_attempt in 1..30 loop
    v_code := lpad((floor(random() * 900000) + 100000)::integer::text, 6, '0');
    begin
      insert into public.rooms (
        code, status, team_size, rounds, players_count, current_round, total_rounds,
        challenge_ids, round_started_at, round_duration_sec, timer_mode,
        powers_enabled, allowed_powers, saboteur_enabled, saboteur_user_id,
        saboteur_revealed, saboteur_caught, saboteur_rewarded, referee_enabled,
        referee_player_id, referee_user_id, sync_tick, last_activity
      ) values (
        v_code, 'waiting', p_team_size, p_rounds, 1, 0, 0,
        '[]'::jsonb, null, 0, p_timer_mode,
        coalesce(p_powers_enabled, false) and jsonb_array_length(coalesce(p_allowed_powers, '[]'::jsonb)) > 0,
        case when coalesce(p_powers_enabled, false) then coalesce(p_allowed_powers, '[]'::jsonb) else '[]'::jsonb end,
        coalesce(p_saboteur_enabled, false), '',
        false, false, false, coalesce(p_referee_enabled, false),
        '', '', 1, v_now
      ) returning id into v_room_id;
      exit;
    exception when unique_violation then
      v_room_id := null;
    end;
  end loop;

  if v_room_id is null then
    return jsonb_build_object('ok', false, 'error', 'تعذّر إنشاء كود غرفة الآن. حاول مرة أخرى.');
  end if;

  insert into public.room_players (
    room_id, user_id, name, avatar_url, team, slot, is_host, is_captain,
    is_referee, last_seen, joined_at
  ) values (
    v_room_id, p_user_id, left(coalesce(nullif(trim(p_name), ''), 'لاعب'), 20),
    coalesce(p_avatar_url, ''), 'none', 0, true, false,
    coalesce(p_referee_enabled, false), v_now, v_now
  ) returning id into v_host_player_id;

  if coalesce(p_referee_enabled, false) then
    update public.rooms
       set referee_player_id = v_host_player_id, referee_user_id = p_user_id
     where id = v_room_id;

    insert into public.match_events (
      room_id, kind, message, actor_user_id, actor_name, team
    ) values (
      v_room_id, 'referee',
      left(coalesce(nullif(trim(p_name), ''), 'لاعب'), 20) || ' حكم المباراة',
      p_user_id, left(coalesce(nullif(trim(p_name), ''), 'لاعب'), 20), 'none'
    );
  end if;

  return jsonb_build_object('ok', true, 'roomId', v_room_id, 'code', v_code);
end;
$$;

create or replace function public.tahadi_join_room_atomic(
  p_user_id text,
  p_code text,
  p_name text,
  p_avatar_url text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_room_id text;
  v_room public.rooms%rowtype;
  v_roster_count integer;
  v_capacity integer;
  v_team text := 'none';
  v_squad public.squads%rowtype;
  v_joined_id text;
  v_now timestamptz := now();
  v_seat record;
  v_squad_a public.squads%rowtype;
  v_squad_b public.squads%rowtype;
begin
  if nullif(trim(p_user_id), '') is null then
    raise exception 'A verified user id is required' using errcode = '22023';
  end if;
  if p_code !~ '^[0-9]{6}$' then
    return jsonb_build_object('ok', false, 'error', 'كود الغرفة يتكوّن من ٦ أرقام.');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id, 0));

  select id into v_room_id from public.rooms where code = p_code;
  if v_room_id is null then
    return jsonb_build_object('ok', false, 'error', 'لا توجد غرفة مفتوحة بهذا الكود.');
  end if;

  -- Lock the target and all rooms currently occupied by this user in one stable order.
  perform r.id
    from public.rooms r
   where r.id = v_room_id
      or exists (select 1 from public.room_players rp where rp.room_id = r.id and rp.user_id = p_user_id)
   order by r.id
   for update;

  select * into v_room from public.rooms where id = v_room_id;
  if not found or v_room.status <> 'waiting' then
    return jsonb_build_object('ok', false, 'error', 'لا توجد غرفة مفتوحة بهذا الكود.');
  end if;

  if exists (select 1 from public.room_players where room_id = v_room_id and user_id = p_user_id) then
    return jsonb_build_object('ok', true, 'roomId', v_room_id);
  end if;

  if exists (
    select 1 from public.room_players rp
    join public.rooms r on r.id = rp.room_id
    where rp.user_id = p_user_id and r.status = 'playing' and r.id <> v_room_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'أنت في مباراة جارية. أكملها أولاً قبل الانضمام لغرفة جديدة.');
  end if;

  -- Check target capacity before releasing any previous waiting-room seat.
  -- A failed join must leave the caller's existing room untouched.
  v_capacity := coalesce(v_room.team_size, 2)::integer * 2 + case when coalesce(v_room.referee_enabled, false) then 1 else 0 end;
  select count(*) into v_roster_count from public.room_players where room_id = v_room_id;
  if v_roster_count >= v_capacity then
    return jsonb_build_object('ok', false, 'error', 'الغرفة ممتلئة بالكامل.');
  end if;

  -- Release old waiting-room seats atomically; hosting a waiting room closes it.
  for v_seat in
    select rp.id as player_id, rp.room_id, rp.is_host, r.status
      from public.room_players rp
      join public.rooms r on r.id = rp.room_id
     where rp.user_id = p_user_id and rp.room_id <> v_room_id
     order by r.id
  loop
    if v_seat.status = 'waiting' and coalesce(v_seat.is_host, false) then
      delete from public.rooms where id = v_seat.room_id;
    else
      delete from public.room_players where id = v_seat.player_id;
      update public.rooms
         set players_count = (select count(*) from public.room_players where room_id = v_seat.room_id),
             sync_tick = coalesce(sync_tick, 0) + 1,
             last_activity = v_now
       where id = v_seat.room_id;
    end if;
  end loop;

  -- Preserve squad placement: join a teammate's team when that team has a free player slot.
  select s.* into v_squad
    from public.squads s
   where coalesce(s.member_ids, '[]'::jsonb) ? p_user_id
   order by s.created_date desc
   limit 1;
  if found then
    select candidate.team into v_team
      from (values ('A'), ('B')) as candidate(team)
     where exists (
       select 1 from public.room_players rp
        where rp.room_id = v_room_id and rp.team = candidate.team
          and coalesce(v_squad.member_ids, '[]'::jsonb) ? rp.user_id
     )
       and (select count(*) from public.room_players rp
             where rp.room_id = v_room_id and rp.team = candidate.team)
           < coalesce(v_room.team_size, 2)
     order by candidate.team
     limit 1;
  end if;

  insert into public.room_players (
    room_id, user_id, name, avatar_url, team, slot, is_host, is_captain, last_seen, joined_at
  ) values (
    v_room_id, p_user_id, left(coalesce(nullif(trim(p_name), ''), 'لاعب'), 20),
    coalesce(p_avatar_url, ''), v_team, 0, false, false, v_now, v_now
  ) returning id into v_joined_id;

  with numbered as (
    select id, team,
           case when team in ('A','B') then row_number() over (partition by team order by joined_at, id) else 0 end as new_slot
      from public.room_players
     where room_id = v_room_id
  )
  update public.room_players rp
     set slot = numbered.new_slot
    from numbered
   where rp.id = numbered.id;

  update public.rooms
     set players_count = v_roster_count + 1,
         sync_tick = coalesce(sync_tick, 0) + 1,
         last_activity = v_now
   where id = v_room_id;

  -- Keep automatic squad names when at least two seated teammates belong to a squad.
  if nullif(v_room.team_a_squad_id, '') is not null then
    null;
  else
    select s.* into v_squad_a
      from public.squads s
     where (select count(*) from public.room_players rp
             where rp.room_id = v_room_id and rp.team = 'A'
               and not coalesce(rp.is_bot, false) and not coalesce(rp.is_referee, false)
               and coalesce(s.member_ids, '[]'::jsonb) ? rp.user_id) >= 2
     order by s.created_date desc limit 1;
    if found then
      update public.rooms set team_a_squad_id = v_squad_a.id, team_a_name = v_squad_a.name where id = v_room_id;
    end if;
  end if;

  if nullif(v_room.team_b_squad_id, '') is not null then
    null;
  else
    select s.* into v_squad_b
      from public.squads s
     where (select count(*) from public.room_players rp
             where rp.room_id = v_room_id and rp.team = 'B'
               and not coalesce(rp.is_bot, false) and not coalesce(rp.is_referee, false)
               and coalesce(s.member_ids, '[]'::jsonb) ? rp.user_id) >= 2
     order by s.created_date desc limit 1;
    if found then
      update public.rooms set team_b_squad_id = v_squad_b.id, team_b_name = v_squad_b.name where id = v_room_id;
    end if;
  end if;

  return jsonb_build_object('ok', true, 'roomId', v_room_id);
end;
$$;

create or replace function public.tahadi_leave_room_atomic(
  p_user_id text,
  p_room_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_room public.rooms%rowtype;
  v_me public.room_players%rowtype;
  v_next_host_id text;
  v_humans_left integer;
  v_remaining integer;
  v_now timestamptz := now();
begin
  if nullif(trim(p_user_id), '') is null or nullif(trim(p_room_id), '') is null then
    raise exception 'A verified user and room id are required' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id, 0));
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then
    return jsonb_build_object('ok', true);
  end if;

  select * into v_me from public.room_players
   where room_id = p_room_id and user_id = p_user_id
   limit 1 for update;
  if not found then
    return jsonb_build_object('ok', true);
  end if;

  select count(*) into v_humans_left
    from public.room_players rp
   where rp.room_id = p_room_id and rp.id <> v_me.id
     and not coalesce(rp.is_bot, false) and not coalesce(rp.is_referee, false);

  if coalesce(v_me.is_host, false) and (v_room.status <> 'playing' or v_humans_left = 0) then
    delete from public.rooms where id = p_room_id;
    return jsonb_build_object('ok', true, 'closed', true);
  end if;

  if coalesce(v_me.is_host, false) then
    select id into v_next_host_id
      from public.room_players
     where room_id = p_room_id and id <> v_me.id
       and not coalesce(is_bot, false) and not coalesce(is_referee, false)
     order by joined_at, id
     limit 1;
    if v_next_host_id is not null then
      update public.room_players set is_host = true where id = v_next_host_id;
    end if;
  end if;

  delete from public.room_players where id = v_me.id;
  select count(*) into v_remaining from public.room_players where room_id = p_room_id;

  update public.rooms
     set players_count = v_remaining,
         sync_tick = coalesce(sync_tick, 0) + 1,
         last_activity = v_now,
         referee_enabled = case when coalesce(v_me.is_referee, false) then false else referee_enabled end,
         referee_player_id = case when coalesce(v_me.is_referee, false) then '' else referee_player_id end,
         referee_user_id = case when coalesce(v_me.is_referee, false) then '' else referee_user_id end
   where id = p_room_id;

  return jsonb_build_object('ok', true);
end;
$$;

-- The service-role client is only used inside verified server functions.
-- Authenticated/anon clients cannot invoke these privileged lifecycle RPCs.
revoke all on function public.tahadi_create_room_atomic(text,text,text,integer,integer,boolean,jsonb,boolean,text,boolean) from public, anon, authenticated;
revoke all on function public.tahadi_join_room_atomic(text,text,text,text) from public, anon, authenticated;
revoke all on function public.tahadi_leave_room_atomic(text,text) from public, anon, authenticated;
grant execute on function public.tahadi_create_room_atomic(text,text,text,integer,integer,boolean,jsonb,boolean,text,boolean) to service_role;
grant execute on function public.tahadi_join_room_atomic(text,text,text,text) to service_role;
grant execute on function public.tahadi_leave_room_atomic(text,text) to service_role;
