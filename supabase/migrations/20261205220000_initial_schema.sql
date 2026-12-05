-- Tahadi-T initial Supabase schema
-- Generated from the 26 Base44 entity definitions in base44/entities.
-- Keep all game-state tables private: several contain answers, hidden roles, or private hands.
-- Client realtime access must use sanitized views/broadcast payloads, not raw table replication.

create extension if not exists pgcrypto;

create table if not exists public.app_users (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  role text not null default 'user' check (role in ('admin','user')),
  display_name text,
  avatar_url text,
  email text,
  full_name text,
  auth_user_id uuid unique references auth.users(id) on delete set null
);

create table if not exists public.challenges (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  title text not null, type text not null check (type in ('odd_one_out','math','code','geometry','ordering','missing_letters','memory','riddle','emoji','who_am_i')),
  prompt text not null, difficulty text default 'medium' check (difficulty in ('easy','medium','hard','expert')),
  source text default 'manual' check (source in ('manual','ai','player')), author_name text, author_user_id text,
  review_status text default 'approved' check (review_status in ('pending','approved','rejected')), ai_notes text,
  times_used numeric, last_used_at timestamptz, duration_sec numeric, penalty_sec numeric, max_attempts numeric,
  answer_role text check (answer_role in ('any','captain','slot')), answer_slot numeric, players_min numeric, players_max numeric,
  answer_type text check (answer_type in ('text','number','player')), piece_type text check (piece_type in ('text','image')),
  reveal_seconds numeric, is_active boolean, sort_order numeric
);

create table if not exists public.challenge_solutions (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  challenge_id text not null, answer text not null, pieces jsonb, note text
);

create table if not exists public.content_seen (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  user_id text not null, mode text not null check (mode in ('classic','draw','wave','taboo','side','court','silent')),
  variant text, key text not null, seen_at timestamptz
);

create table if not exists public.daily_attempts (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  date date not null, user_id text not null, player_name text, challenge_id text not null,
  answer text, is_correct boolean not null, elapsed_sec numeric, xp_earned numeric
);

create table if not exists public.daily_challenges (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  date date not null, challenge_id text not null, title text
);

create table if not exists public.match_events (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  room_id text not null, round_index numeric, kind text not null default 'answer'
    check (kind in ('match_start','round_start','round_end','match_end','referee','referee_action','answer','power')),
  message text not null, actor_user_id text, actor_name text, team text default 'none' check (team in ('A','B','none'))
);

create table if not exists public.match_results (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  room_id text not null, room_code text, team text not null check (team in ('A','B')), team_label text,
  player_names text, players_count numeric, total_time_sec numeric not null, correct_count numeric,
  wrong_count numeric, penalty_sec numeric, rounds_total numeric, is_winner boolean, finished_at timestamptz
);

create table if not exists public.party_contents (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  mode text not null check (mode in ('draw','wave','taboo','side','court','silent')),
  variant text, payload text not null, source text default 'ai' check (source in ('ai','manual')),
  times_used numeric default 0, last_used_at timestamptz
);

create table if not exists public.party_rooms (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  code text not null, mode text not null check (mode in ('draw','wave','taboo','side','court','silent','shak')),
  content_set text check (content_set in ('egyptian','arab')), team_mode text check (team_mode in ('rooms','solo')),
  source_room_code text, status text not null check (status in ('waiting','playing','finished')),
  host_user_id text, host_name text, rounds numeric, round_index numeric, total_turns numeric, current_turn_id text,
  phase text, phase_ends_at timestamptz, team_a_name text, team_b_name text, score_a numeric default 0, score_b numeric default 0,
  sync_tick numeric, last_activity timestamptz, finished_at timestamptz, declared_rank text, turn_user_id text,
  deck text, last_play text, reveal text, winner_user_id text, winner_name text
);

create table if not exists public.party_players (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  party_id text not null, user_id text not null, name text not null, avatar_url text, team text check (team in ('A','B')),
  is_host boolean, is_bot boolean, joined_at timestamptz, last_seen timestamptz, hand text, alive boolean default true,
  trigger numeric default 0, live_at numeric
);

create table if not exists public.party_turns (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  party_id text not null, seq numeric not null, round_index numeric not null,
  mode text not null check (mode in ('draw','wave','taboo','side','court','silent')), team text, phase text,
  drawer_user_id text, drawer_name text, word text, word_options jsonb, option_meta text, banned_words jsonb,
  question text, detail text, options jsonb, started_at timestamptz, ends_at timestamptz, drawing text,
  resolved boolean, winner_team text, answered_by_user_id text, answered_by_name text, points numeric,
  steal_team text, score_a_after numeric, score_b_after numeric
);

create table if not exists public.party_guesses (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  party_id text not null, turn_id text not null, round_index numeric, user_id text not null, name text,
  team text check (team in ('A','B')), kind text default 'guess' check (kind in ('guess','pick','argument','vote')),
  value text, is_correct boolean, verdict text default 'auto' check (verdict in ('auto','manual_ok','manual_no')), points numeric
);

create table if not exists public.party_messages (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  party_id text not null, scope text not null default 'room' check (scope in ('room','team')),
  team text default 'none' check (team in ('A','B','none')), user_id text, name text, text text not null, is_bot boolean default false
);

create table if not exists public.player_matches (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  room_id text not null, room_code text, user_id text not null, player_name text, team text check (team in ('A','B')),
  team_label text, is_winner boolean, is_draw boolean, correct_count numeric, wrong_count numeric, total_time_sec numeric,
  rounds_total numeric, players_count numeric, xp_earned numeric, level_after numeric, teammates text, opponents text, played_at timestamptz
);

create table if not exists public.player_profiles (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  user_id text not null, display_name text, avatar_url text, xp numeric default 0, level numeric default 1,
  matches numeric default 0, wins numeric default 0, losses numeric default 0, draws numeric default 0,
  correct_answers numeric default 0, wrong_answers numeric default 0, win_streak numeric default 0, best_streak numeric default 0,
  achievements jsonb, last_played_at timestamptz, last_seen_at timestamptz, invites_enabled boolean default true
);

create table if not exists public.power_uses (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  room_id text not null, round_index numeric not null, team text not null check (team in ('A','B')),
  power text not null check (power in ('freeze','hint','reveal','attempt','double')), user_id text, player_name text, effect text
);

create table if not exists public.rooms (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  code text not null, status text not null check (status in ('waiting','playing','finished')), team_size numeric,
  rounds numeric, players_count numeric, current_round numeric, total_rounds numeric, challenge_ids jsonb,
  round_started_at timestamptz, round_duration_sec numeric, timer_mode text default 'timed' check (timer_mode in ('timed','open')),
  powers_enabled boolean, allowed_powers jsonb, saboteur_enabled boolean, saboteur_user_id text,
  saboteur_revealed boolean, saboteur_caught boolean, saboteur_rewarded boolean, referee_enabled boolean,
  referee_player_id text, referee_user_id text, team_a_name text, team_b_name text, team_a_squad_id text, team_b_squad_id text,
  sync_tick numeric, last_activity timestamptz, finished_at timestamptz
);

create table if not exists public.room_players (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  room_id text not null, user_id text not null, name text, avatar_url text, team text not null default 'none' check (team in ('A','B','none')),
  slot numeric, is_host boolean, is_captain boolean, is_referee boolean, is_saboteur boolean, piece_hidden_until timestamptz,
  is_bot boolean, bot_level text check (bot_level in ('easy','medium','hard','legendary')), bot_persona text,
  bot_avatar text, bot_style text, bot_answer text, bot_answer_round numeric, bot_delay_sec numeric,
  bot_planned_at timestamptz, last_seen timestamptz, joined_at timestamptz
);

create table if not exists public.room_messages (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  room_id text not null, scope text not null default 'room' check (scope in ('room','team')),
  team text default 'none' check (team in ('A','B','none')), player_id text not null, player_name text, avatar_url text,
  text text not null, round_index numeric
);

create table if not exists public.sabotages (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  room_id text not null, round_index numeric not null, actor_user_id text not null, target_player_id text,
  target_user_id text not null, kind text check (kind in ('blackout')), until timestamptz
);

create table if not exists public.saboteur_votes (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  room_id text not null, voter_user_id text not null, voter_name text, target_user_id text not null, target_name text
);

create table if not exists public.site_settings (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  key text not null, owner_user_id text, owner_email text, owner_name text, claimed_at timestamptz
);

create table if not exists public.squads (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  name text not null, code text not null, owner_user_id text not null, member_ids jsonb
);

create table if not exists public.squad_invites (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  squad_id text not null, squad_name text, from_user_id text not null, from_name text, to_user_id text not null,
  to_email text not null, to_name text, active boolean, last_sent_at timestamptz, expires_at timestamptz,
  seen_at timestamptz, accepted_at timestamptz, declined_at timestamptz
);

create table if not exists public.submissions (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  room_id text not null, round_index numeric not null, team text not null check (team in ('A','B')),
  user_id text, player_name text, challenge_id text, answer text, is_correct boolean not null, elapsed_sec numeric, penalty_sec numeric
);

-- Relational integrity. NOT VALID preserves import compatibility while enforcing new writes.
alter table public.challenge_solutions add constraint challenge_solutions_challenge_fk foreign key (challenge_id) references public.challenges(id) on delete cascade not valid;
alter table public.daily_attempts add constraint daily_attempts_challenge_fk foreign key (challenge_id) references public.challenges(id) on delete restrict not valid;
alter table public.daily_challenges add constraint daily_challenges_challenge_fk foreign key (challenge_id) references public.challenges(id) on delete restrict not valid;
alter table public.room_players add constraint room_players_room_fk foreign key (room_id) references public.rooms(id) on delete cascade not valid;
alter table public.room_messages add constraint room_messages_room_fk foreign key (room_id) references public.rooms(id) on delete cascade not valid;
alter table public.match_events add constraint match_events_room_fk foreign key (room_id) references public.rooms(id) on delete cascade not valid;
alter table public.match_results add constraint match_results_room_fk foreign key (room_id) references public.rooms(id) on delete cascade not valid;
alter table public.player_matches add constraint player_matches_room_fk foreign key (room_id) references public.rooms(id) on delete cascade not valid;
alter table public.power_uses add constraint power_uses_room_fk foreign key (room_id) references public.rooms(id) on delete cascade not valid;
alter table public.sabotages add constraint sabotages_room_fk foreign key (room_id) references public.rooms(id) on delete cascade not valid;
alter table public.saboteur_votes add constraint saboteur_votes_room_fk foreign key (room_id) references public.rooms(id) on delete cascade not valid;
alter table public.submissions add constraint submissions_room_fk foreign key (room_id) references public.rooms(id) on delete cascade not valid;
alter table public.party_players add constraint party_players_party_fk foreign key (party_id) references public.party_rooms(id) on delete cascade not valid;
alter table public.party_turns add constraint party_turns_party_fk foreign key (party_id) references public.party_rooms(id) on delete cascade not valid;
alter table public.party_guesses add constraint party_guesses_party_fk foreign key (party_id) references public.party_rooms(id) on delete cascade not valid;
alter table public.party_guesses add constraint party_guesses_turn_fk foreign key (turn_id) references public.party_turns(id) on delete cascade not valid;
alter table public.party_messages add constraint party_messages_party_fk foreign key (party_id) references public.party_rooms(id) on delete cascade not valid;
alter table public.squad_invites add constraint squad_invites_squad_fk foreign key (squad_id) references public.squads(id) on delete cascade not valid;

-- Fast lookups and uniqueness constraints used by room codes, profiles, and replay protection.
create unique index if not exists rooms_code_key on public.rooms(code);
create unique index if not exists party_rooms_code_key on public.party_rooms(code);
create unique index if not exists squads_code_key on public.squads(code);
create unique index if not exists player_profiles_user_id_key on public.player_profiles(user_id);
create unique index if not exists site_settings_key_key on public.site_settings(key);
create unique index if not exists daily_challenges_date_key on public.daily_challenges(date);
create unique index if not exists content_seen_user_mode_key on public.content_seen(user_id, mode, coalesce(variant, ''), key);
create unique index if not exists saboteur_votes_room_voter_key on public.saboteur_votes(room_id, voter_user_id);
create index if not exists room_players_room_idx on public.room_players(room_id);
create index if not exists room_players_user_idx on public.room_players(user_id);
create index if not exists room_messages_room_created_idx on public.room_messages(room_id, created_date);
create index if not exists party_players_party_idx on public.party_players(party_id);
create index if not exists party_turns_party_seq_idx on public.party_turns(party_id, seq);
create index if not exists party_guesses_turn_idx on public.party_guesses(turn_id);
create index if not exists party_messages_party_created_idx on public.party_messages(party_id, created_date);
create index if not exists player_matches_user_played_idx on public.player_matches(user_id, played_at desc);
create index if not exists daily_attempts_user_date_idx on public.daily_attempts(user_id, date desc);
create index if not exists squad_invites_to_user_active_idx on public.squad_invites(to_user_id, active);

create or replace function public.set_updated_date()
returns trigger language plpgsql as $$
begin
  new.updated_date = now();
  return new;
end;
$$;

-- Admin status is read from the server-managed app_users record, never user-editable metadata.
create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $
  select exists (
    select 1 from public.app_users u
    where u.auth_user_id = auth.uid() and u.role = 'admin'
  );
$;

do $
declare t text;
begin
  foreach t in array array[
    'app_users','challenges','challenge_solutions','content_seen','daily_attempts','daily_challenges',
    'match_events','match_results','party_contents','party_rooms','party_players','party_turns','party_guesses',
    'party_messages','player_matches','player_profiles','power_uses','rooms','room_players','room_messages',
    'sabotages','saboteur_votes','site_settings','squads','squad_invites','submissions'
  ] loop
    execute format('drop trigger if exists set_updated_date on public.%I', t);
    execute format('create trigger set_updated_date before update on public.%I for each row execute function public.set_updated_date()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin())', t);
  end loop;
end $$;

-- Admin status is read from the server-managed app_users record, never user-editable metadata.
create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.app_users u
    where u.auth_user_id = auth.uid() and u.role = 'admin'
  );
$$;

-- A new Supabase Auth account gets a matching application user row.
-- Legacy Base44 users will be linked explicitly during the account migration.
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
    'user'
  )
  on conflict (auth_user_id) do update
    set email = excluded.email,
        full_name = excluded.full_name;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_tahadi on auth.users;
create trigger on_auth_user_created_tahadi
after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- Authenticated users can read their own account row; all writes remain server/admin-only.
drop policy if exists app_users_read_self on public.app_users;
create policy app_users_read_self on public.app_users
for select to authenticated
using (auth_user_id = auth.uid());

-- Public game content only. Secret answer records and all live game-state tables remain private.
drop policy if exists challenges_read_published on public.challenges;
create policy challenges_read_published on public.challenges
for select to anon, authenticated
using (is_active is true and review_status = 'approved');

-- Realtime publication is intentionally not enabled for raw game tables yet:
-- rooms/players/turns contain saboteur identities, hidden hands, and answer data.
-- Implement sanitized server broadcasts or column-safe views before enabling subscriptions.
