-- Database-level smoke tests for the atomic room lifecycle RPCs.
-- Run only in the disposable PostgreSQL database provisioned by CI.

set role service_role;

do $test$
declare
  v_created jsonb;
  v_joined jsonb;
  v_failed jsonb;
  v_left jsonb;
  v_room_id text;
  v_room_code text;
  v_other_room_id text;
  v_other_code text;
  v_count integer;
  v_host_count integer;
  v_player_room text;
begin
  -- Create a room and fill its four player seats.
  v_created := public.tahadi_create_room_atomic('ci-host-a', 'Host A', '', 2, 5, false, '[]'::jsonb, false, 'timed', false);
  if coalesce((v_created->>'ok')::boolean, false) is not true then
    raise exception 'Room creation failed: %', v_created;
  end if;
  v_room_id := v_created->>'roomId';
  v_room_code := v_created->>'code';

  v_joined := public.tahadi_join_room_atomic('ci-player-a', v_room_code, 'Player A', '');
  if coalesce((v_joined->>'ok')::boolean, false) is not true then raise exception 'First join failed: %', v_joined; end if;
  v_joined := public.tahadi_join_room_atomic('ci-player-b', v_room_code, 'Player B', '');
  if coalesce((v_joined->>'ok')::boolean, false) is not true then raise exception 'Second join failed: %', v_joined; end if;
  v_joined := public.tahadi_join_room_atomic('ci-player-c', v_room_code, 'Player C', '');
  if coalesce((v_joined->>'ok')::boolean, false) is not true then raise exception 'Third join failed: %', v_joined; end if;

  select count(*) into v_count from public.room_players where room_id = v_room_id;
  if v_count <> 4 then raise exception 'Expected four seats, got %', v_count; end if;

  -- A failed join to a full room must not release a seat in another waiting room.
  v_created := public.tahadi_create_room_atomic('ci-host-b', 'Host B', '', 2, 5, false, '[]'::jsonb, false, 'timed', false);
  v_other_room_id := v_created->>'roomId';
  v_other_code := v_created->>'code';
  v_joined := public.tahadi_join_room_atomic('ci-player-d', v_other_code, 'Player D', '');
  if coalesce((v_joined->>'ok')::boolean, false) is not true then raise exception 'Second room join failed: %', v_joined; end if;

  v_failed := public.tahadi_join_room_atomic('ci-player-d', v_room_code, 'Player D', '');
  if coalesce((v_failed->>'ok')::boolean, true) is not false then raise exception 'Full-room join unexpectedly succeeded: %', v_failed; end if;
  select room_id into v_player_room from public.room_players where user_id = 'ci-player-d';
  if v_player_room is distinct from v_other_room_id then raise exception 'Failed join released the previous seat'; end if;

  -- A successful move between waiting rooms releases the old seat in the same transaction.
  v_joined := public.tahadi_join_room_atomic('ci-player-c', v_other_code, 'Player C', '');
  if coalesce((v_joined->>'ok')::boolean, false) is not true then raise exception 'Cross-room join failed: %', v_joined; end if;
  if exists (select 1 from public.room_players where room_id = v_room_id and user_id = 'ci-player-c') then
    raise exception 'Old waiting-room seat was not released';
  end if;

  v_left := public.tahadi_leave_room_atomic('ci-player-d', v_other_room_id);
  if coalesce((v_left->>'ok')::boolean, false) is not true then raise exception 'Player leave failed: %', v_left; end if;

  -- Leaving a live match as host transfers hosting to the earliest remaining human.
  v_created := public.tahadi_create_room_atomic('ci-host-live', 'Live Host', '', 2, 5, false, '[]'::jsonb, false, 'timed', false);
  v_room_id := v_created->>'roomId';
  v_room_code := v_created->>'code';
  v_joined := public.tahadi_join_room_atomic('ci-live-player', v_room_code, 'Live Player', '');
  update public.rooms set status = 'playing' where id = v_room_id;
  v_left := public.tahadi_leave_room_atomic('ci-host-live', v_room_id);
  if coalesce((v_left->>'ok')::boolean, false) is not true then raise exception 'Live host leave failed: %', v_left; end if;
  select count(*) into v_host_count from public.room_players where room_id = v_room_id and user_id = 'ci-live-player' and is_host is true;
  if v_host_count <> 1 then raise exception 'Host was not transferred to the remaining player'; end if;

  -- Leaving a waiting room as its host closes it and cascades its player rows.
  v_created := public.tahadi_create_room_atomic('ci-host-close', 'Closing Host', '', 2, 5, false, '[]'::jsonb, false, 'timed', false);
  v_room_id := v_created->>'roomId';
  v_left := public.tahadi_leave_room_atomic('ci-host-close', v_room_id);
  if coalesce((v_left->>'closed')::boolean, false) is not true then raise exception 'Waiting host leave did not close the room'; end if;
  if exists (select 1 from public.rooms where id = v_room_id) then raise exception 'Closed room still exists'; end if;
end;
$test$;

reset role;
